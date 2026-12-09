---
title: 202를 받았는데 왜 404가 뜰까? Rust로 만드는 작업 큐
date: 2026-11-30
summary: 접수 번호를 받자마자 조회했더니 "없는 작업"이라고 나옵니다. 잠금 하나와 상태 다섯 개로 이 틈을 없애 봅니다.
tags: Rust
naver: 224497892304
---

![서버는 언제 202를 보내야 할까](posts/rust/1-1.png)

보고서를 만들어 달라고 요청했더니 서버가 작업 번호 41을 줬습니다. 곧바로 `GET /jobs/41`을 호출하니 404가 돌아옵니다. 잠시 뒤에 다시 부르면 멀쩡히 완료 상태가 나옵니다.

작업이 느려서 생긴 일이 아닙니다. 서버가 대기열에 번호를 넣는 일과 상태표에 기록하는 일을 **따로** 했고, 그 사이에 조회가 끼어든 것입니다.

# 먼저 약속부터 정하기

202 Accepted는 "요청은 받았고, 아직 끝나지는 않았다"는 뜻입니다. 여기에 이 서버만의 약속을 하나 더합니다. 서버가 살아 있고 기록이 남아 있는 동안, **돌려준 번호는 바로 조회할 수 있어야 한다**는 것입니다.

- `POST /jobs`: 202와 함께 번호와 조회 주소를 돌려줍니다
- `GET /jobs/41`: 200과 현재 상태, 기록이 없으면 404
- `DELETE /jobs/41`: 대기 중이면 취소하고 200, 이미 시작했거나 끝났으면 409

```http
HTTP/1.1 202 Accepted
Location: /jobs/41
Content-Type: application/json

{"id":41,"status":"queued","status_url":"/jobs/41"}
```

작업이 아주 빨리 끝나면 첫 조회에서 이미 성공 상태가 보일 수도 있습니다. 응답의 `queued`는 접수한 순간의 모습일 뿐이라 약속을 어긴 것이 아닙니다.

# 두 자료구조를 잠금 하나로 묶기

![접수 순간에 동시에 바뀌는 두 곳](posts/rust/1-2.png)

`VecDeque`에는 처리할 순서대로 번호를, `HashMap`에는 번호별 입력과 상태를 넣습니다. 지켜야 할 규칙은 하나입니다. **상태가 Queued인 번호는 대기열에 딱 한 번 있고, 나머지는 대기열에 없다.**

자료구조마다 잠금을 따로 걸면 한쪽만 바뀐 순간이 밖에서 보입니다. `Mutex<Queue>` 하나로 감싸면 둘 다 바꾼 뒤에 잠금이 풀리므로 그 틈이 사라집니다.

대신 잠금은 짧게 잡아야 합니다. 잠금 안에서는 상태를 바꾸고 입력을 넘겨받는 일만 하고, 파일 읽기나 네트워크 대기는 밖에서 합니다.

# 취소와 실행이 동시에 들어오면

![Queued에서 취소와 선점이 경쟁한다](posts/rust/1-3.png)

사용자가 취소를 누른 순간, 워커도 그 작업을 막 가져가려던 참이었다면 누가 이길까요? 버튼을 누른 시각이 아니라 **같은 잠금 안에서 먼저 상태를 바꾼 쪽**이 이깁니다.

- 취소가 먼저: 대기열에서 빠지므로 워커가 가져갈 수 없습니다
- 워커가 먼저: 상태가 Running이 되고, 취소 요청은 409를 받습니다

한 가지 헷갈리기 쉬운 점이 있습니다. 먼저 들어온 작업을 먼저 **가져가는** 것이지 먼저 **끝나는** 것은 아닙니다. 워커가 둘이면 두 번째 작업이 먼저 끝날 수 있습니다.

# 전체 코드

외부 크레이트 없이 표준 라이브러리만 씁니다. 아래 코드를 `job_queue.rs`로 저장하세요.

```rust job_queue.rs
use std::collections::{HashMap, VecDeque};

#[derive(Debug, PartialEq)]
enum Error {
    Empty,
    TooLong,
    Full,
    HistoryFull,
    Exhausted,
    Missing,
    Conflict,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum State {
    Queued,
    Running,
    Succeeded,
    Failed,
    Cancelled,
}

struct Queue {
    capacity: usize,
    history_limit: usize,
    last_id: u64,
    waiting: VecDeque<u64>,
    jobs: HashMap<u64, (String, State)>,
}

impl Queue {
    fn new(capacity: usize) -> Self {
        Self {
            capacity,
            history_limit: 64,
            last_id: 0,
            waiting: VecDeque::new(),
            jobs: HashMap::new(),
        }
    }

    fn submit(&mut self, text: &str) -> Result<u64, Error> {
        if text.len() > 256 {
            return Err(Error::TooLong);
        }
        if text.trim().is_empty() {
            return Err(Error::Empty);
        }
        if self.waiting.len() >= self.capacity {
            return Err(Error::Full);
        }
        if self.jobs.len() >= self.history_limit {
            return Err(Error::HistoryFull);
        }
        let id = self.last_id.checked_add(1).ok_or(Error::Exhausted)?;
        self.jobs.insert(id, (text.to_owned(), State::Queued));
        self.waiting.push_back(id);
        self.last_id = id;
        Ok(id)
    }

    fn status(&self, id: u64) -> Option<&State> {
        self.jobs.get(&id).map(|(_, state)| state)
    }

    fn cancel(&mut self, id: u64) -> Result<State, Error> {
        let (_, state) = self.jobs.get_mut(&id).ok_or(Error::Missing)?;
        match *state {
            State::Queued => {
                self.waiting.retain(|entry| *entry != id);
                *state = State::Cancelled;
                Ok(*state)
            }
            State::Cancelled => Ok(*state),
            _ => Err(Error::Conflict),
        }
    }

    fn claim(&mut self) -> Option<(u64, String)> {
        let id = *self.waiting.front()?;
        let (payload, state) = self.jobs.get_mut(&id).expect("waiting ID must exist");
        debug_assert_eq!(*state, State::Queued);
        *state = State::Running;
        self.waiting.pop_front();
        Some((id, std::mem::take(payload)))
    }

    fn finish(&mut self, id: u64, succeeded: bool) -> Result<State, Error> {
        let (_, state) = self.jobs.get_mut(&id).ok_or(Error::Missing)?;
        if *state != State::Running {
            return Err(Error::Conflict);
        }
        *state = if succeeded {
            State::Succeeded
        } else {
            State::Failed
        };
        Ok(*state)
    }

    fn evict_terminal(&mut self, id: u64) -> Result<(), Error> {
        match self.status(id).ok_or(Error::Missing)? {
            State::Queued | State::Running => Err(Error::Conflict),
            State::Succeeded | State::Failed | State::Cancelled => {
                self.jobs.remove(&id);
                Ok(())
            }
        }
    }
}
```

이어서 같은 파일 아래에 테스트를 붙입니다.

```rust job_queue.rs (테스트)
#[test]
fn rejected_submission_changes_nothing() {
    let mut q = Queue::new(1);
    assert_eq!(q.submit(" "), Err(Error::Empty));
    let first = q.submit("report.csv").unwrap();
    assert_eq!(q.submit("second.csv"), Err(Error::Full));
    assert_eq!((q.jobs.len(), q.waiting.len(), q.last_id), (1, 1, first));
    assert_eq!(q.cancel(first), Ok(State::Cancelled));
    assert_eq!(q.cancel(first), Ok(State::Cancelled));
    assert_eq!(q.cancel(999), Err(Error::Missing));
    assert_eq!(q.submit("second.csv"), Ok(first + 1));
}

#[test]
fn status_tracks_acceptance_and_cancellation() {
    let mut q = Queue::new(1);
    assert_eq!(q.status(1), None);
    let id = q.submit("report.csv").unwrap();
    assert_eq!(q.status(id), Some(&State::Queued));
    assert_eq!(q.cancel(id), Ok(State::Cancelled));
    assert_eq!(q.status(id), Some(&State::Cancelled));
}

#[test]
fn exhausted_id_is_never_reused() {
    let mut q = Queue::new(1);
    q.last_id = u64::MAX;
    assert_eq!(q.submit("report.csv"), Err(Error::Exhausted));
    assert!(q.jobs.is_empty() && q.waiting.is_empty());
}

#[test]
fn history_cap_and_expiry() {
    let mut q = Queue::new(2);
    q.history_limit = 1;
    assert_eq!(q.submit(&"한".repeat(86)), Err(Error::TooLong));
    let id = q.submit("report").unwrap();
    assert_eq!(q.evict_terminal(id), Err(Error::Conflict));
    assert_eq!(q.claim(), Some((id, String::from("report"))));
    assert_eq!(q.cancel(id), Err(Error::Conflict));
    assert_eq!(q.finish(id, false), Ok(State::Failed));
    assert_eq!(q.finish(id, true), Err(Error::Conflict));
    assert_eq!(q.submit("next"), Err(Error::HistoryFull));
    assert_eq!(q.evict_terminal(id), Ok(()));
    assert_eq!(q.status(id), None);
    assert_eq!(q.submit("next"), Ok(id + 1));
}

#[test]
fn claim_is_fifo() {
    let mut q = Queue::new(2);
    let a = q.submit("a").unwrap();
    let b = q.submit("b").unwrap();
    assert_eq!(q.claim(), Some((a, String::from("a"))));
    assert_eq!(q.claim(), Some((b, String::from("b"))));
    assert_eq!(q.claim(), None);
    assert_eq!(q.finish(a, true), Ok(State::Succeeded));
}

#[test]
fn cancel_and_claim_are_mutually_exclusive() {
    use std::sync::{Arc, Barrier, Mutex};
    for _ in 0..128 {
        let queue = Arc::new(Mutex::new(Queue::new(1)));
        let id = queue.lock().unwrap().submit("report").unwrap();
        let gate = Arc::new(Barrier::new(2));
        let (worker_queue, worker_gate) = (queue.clone(), gate.clone());
        let worker = std::thread::spawn(move || {
            worker_gate.wait();
            worker_queue.lock().unwrap().claim()
        });
        gate.wait();
        let cancelled = queue.lock().unwrap().cancel(id);
        let claimed = worker.join().unwrap();
        let observed = queue.lock().unwrap().status(id).copied();
        match (cancelled, claimed, observed) {
            (Ok(State::Cancelled), None, Some(State::Cancelled)) => {}
            (Err(Error::Conflict), Some((claimed_id, _)), Some(State::Running)) => {
                assert_eq!(id, claimed_id);
            }
            result => panic!("invalid outcomes: {result:?}"),
        }
    }
}
```

PowerShell에서는 이렇게 실행합니다.

```powershell
rustc --edition=2021 --test -D warnings job_queue.rs -o job_queue_tests.exe
.\job_queue_tests.exe
```

Windows에서 테스트 6개가 통과했습니다. 마지막 테스트는 두 스레드를 동시에 출발시켜 취소와 선점을 128번 맞붙입니다. 매번 둘 중 하나만 성공했습니다. 가능한 모든 실행 순서를 확인한 것은 아니지만, 두 동작이 같은 잠금을 거치므로 허용되는 결과도 둘뿐입니다.

# 응답이 중간에 사라지면?

![같은 타임아웃, 서로 다른 서버 상태](posts/rust/1-4.png)

클라이언트가 타임아웃을 만났다면 실패가 아니라 "결과를 모른다"는 뜻입니다. 작업은 접수됐는데 응답만 사라졌을 수 있습니다. 이때 같은 요청을 또 보내면 보고서가 두 번 만들어집니다.

요청마다 고유한 키를 붙이면 막을 수 있습니다. 같은 사용자가 같은 키와 같은 입력을 보내면 처음 번호를 다시 돌려주고, 키는 같은데 입력이 다르면 409로 거절합니다. 키 기록과 작업 생성은 한 트랜잭션에 넣어야 한쪽만 남지 않습니다.

# 실제 서비스로 옮기기 전에

- **메모리에만 있습니다.** 프로세스가 죽으면 대기 작업이 사라집니다. 재시작 뒤에도 약속을 지키려면 저장소에 기록한 다음 202를 보내야 합니다.
- **기록도 쌓입니다.** 이 예제는 자동으로 지우지 않으므로 기록이 64건 차면 대기열이 비어도 새 작업을 거절합니다.
- **번호는 열쇠가 아닙니다.** 조회하고 취소하는 사람이 그 작업의 주인인지 따로 확인해야 합니다.

![Rust 백그라운드 작업 서버 1편 정리](posts/rust/1-5.png)

다음 글에서는 이 큐를 실제 HTTP 서버에 연결하고, 서버를 끌 때 남은 작업을 어떻게 처리할지 다룹니다.

참고: [RFC 9110 202 Accepted](https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.3), [std::sync::Mutex](https://doc.rust-lang.org/std/sync/struct.Mutex.html), [VecDeque::retain](https://doc.rust-lang.org/std/collections/struct.VecDeque.html#method.retain)
