---
title: 배포했더니 작업이 사라졌다, Axum 서버를 안전하게 끄는 법
date: 2026-12-01
summary: 서버를 끄는 순간에도 이미 받은 작업은 끝까지 처리해야 합니다. 접수 마감, 연결 정리, 워커 종료를 나눠서 구현합니다.
tags: Rust
naver: 224499369725
---

![접수를 닫고 남은 작업을 처리한 뒤 종료하는 과정](posts/rust/2-1.mp4)

배포 버튼을 눌렀더니 방금 202를 받은 보고서 작업이 사라졌습니다. 서버는 종료 신호를 잘 받았고 로그도 깨끗했습니다.

원인은 수명입니다. HTTP 연결은 응답을 보내면 끝나지만, 작업은 그때도 대기열에 남아 있습니다. 연결만 정리하고 프로세스를 끄면 남은 작업이 함께 사라집니다.

# 어디까지 받아 줄지 선 긋기

서버를 끌 때는 세 가지 일이 따로 일어납니다.

1. 새 작업 접수를 막는다
2. 열려 있던 HTTP 연결을 정리한다
3. 워커가 마지막 결과를 기록한다

기준점은 `closed`를 `true`로 바꾸는 순간입니다. 접수가 먼저 잠금을 잡았다면 그 작업은 끝까지 처리합니다. 종료가 먼저였다면 새 요청은 503으로 거절합니다. 응답이 언제 도착했는지는 상관없습니다.

# 워커는 잠금을 짧게 잡는다

![잠금을 좁게 잡는 워커](posts/rust/2-2.png)

워커는 잠금을 두 번만 잡습니다. 작업을 꺼낼 때 한 번, 결과를 적을 때 한 번입니다. 실제 작업을 하는 300ms 동안에는 잠금이 없으므로 다른 요청이 조회하거나 취소할 수 있습니다.

할 일이 없으면 `Condvar`로 잠듭니다. 이때 조건은 "대기열이 비었고, 아직 접수 중"입니다. 깨어날 때마다 이 조건을 다시 확인하므로 알림을 놓치거나 이유 없이 깨어나도 문제가 없습니다.

종료가 시작돼도 대기열에 작업이 남아 있으면 계속 꺼냅니다. 접수가 닫혔고 대기열도 비었을 때 비로소 워커가 끝납니다.

# 끄는 순서

![종료 신호가 오면 무엇부터 닫을까](posts/rust/2-3.png)

Ctrl+C를 받으면 큐의 접수부터 닫고, 그다음 Axum에 연결 정리를 알립니다. `main`은 HTTP 서버가 끝난 뒤 워커가 끝날 때까지 기다립니다.

스레드의 `join`은 끝날 때까지 멈춰 서는 함수라 Tokio 안에서는 `spawn_blocking`으로 옮겼습니다. 단, 이렇게 옮긴다고 제한 시간이 생기지는 않습니다. 워커가 응답 없는 외부 서비스를 기다린다면 서버도 영영 꺼지지 않습니다.

# 전체 코드

빈 폴더에 파일 네 개를 만듭니다.

```toml Cargo.toml
[package]
name = "job-server-02"
version = "0.1.0"
edition = "2021"

[dependencies]
axum = "=0.8.9"
tokio = { version = "=1.54.1", features = ["macros", "rt-multi-thread", "net", "signal", "sync"] }
```

접수, 선점, 종료 기준이 모두 들어 있는 큐입니다.

```rust src/queue.rs
use std::{
    collections::{HashMap, VecDeque},
    sync::{Condvar, Mutex},
    thread,
    time::Duration,
};

type Id = u64;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Status {
    Queued,
    Running,
    Succeeded,
    Failed,
    Cancelled,
}

impl Status {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Queued => "queued",
            Self::Running => "running",
            Self::Succeeded => "succeeded",
            Self::Failed => "failed",
            Self::Cancelled => "cancelled",
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Error {
    Invalid,
    Closed,
    Full,
    Exhausted,
    Missing,
    Conflict,
}

#[derive(Default)]
struct Store {
    closed: bool,
    last_id: Id,
    pending: VecDeque<(Id, String)>,
    records: HashMap<Id, Status>,
}

#[derive(Default)]
pub struct Queue {
    state: Mutex<Store>,
    wake: Condvar,
}

impl Queue {
    pub fn submit(&self, input: String) -> Result<Id, Error> {
        if input.trim().is_empty() || input.len() > 256 {
            return Err(Error::Invalid);
        }
        let mut state = self.state.lock().unwrap();
        if state.closed {
            return Err(Error::Closed);
        }
        if state.pending.len() >= 8 || state.records.len() >= 64 {
            return Err(Error::Full);
        }
        let id = state.last_id.checked_add(1).ok_or(Error::Exhausted)?;
        state.last_id = id;
        state.records.insert(id, Status::Queued);
        state.pending.push_back((id, input));
        drop(state);
        self.wake.notify_one();
        Ok(id)
    }

    pub fn status(&self, id: Id) -> Result<Status, Error> {
        self.state
            .lock()
            .unwrap()
            .records
            .get(&id)
            .copied()
            .ok_or(Error::Missing)
    }

    pub fn cancel(&self, id: Id) -> Result<Status, Error> {
        let mut state = self.state.lock().unwrap();
        match state.records.get(&id) {
            Some(Status::Queued) => {
                state.pending.retain(|(queued, _)| *queued != id);
                state.records.insert(id, Status::Cancelled);
                Ok(Status::Cancelled)
            }
            Some(Status::Cancelled) => Ok(Status::Cancelled),
            Some(_) => Err(Error::Conflict),
            None => Err(Error::Missing),
        }
    }

    pub fn close(&self) {
        self.state.lock().unwrap().closed = true;
        self.wake.notify_all();
    }

    fn take(&self) -> Option<(Id, String)> {
        let mut state = self
            .wake
            .wait_while(self.state.lock().unwrap(), |state| {
                state.pending.is_empty() && !state.closed
            })
            .unwrap();
        let (id, input) = state.pending.pop_front()?;
        state.records.insert(id, Status::Running);
        Some((id, input))
    }

    pub fn run_worker(&self) {
        while let Some((id, input)) = self.take() {
            // Simulate work. No queue lock is held here.
            thread::sleep(Duration::from_millis(300));
            let status = if input == "fail" {
                Status::Failed
            } else {
                Status::Succeeded
            };
            self.state.lock().unwrap().records.insert(id, status);
            eprintln!("job {id}: {}", status.as_str());
        }
    }
}
```

HTTP 주소와 종료 신호를 연결합니다.

```rust src/main.rs
mod queue;
#[cfg(test)]
mod tests;

use axum::{
    extract::{DefaultBodyLimit, Path, State},
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Router,
};
use queue::{Error, Queue, Status};
use std::{error::Error as StdError, io, sync::Arc, thread};

type Shared = Arc<Queue>;

fn error(err: Error) -> Response {
    let (status, message) = match err {
        Error::Invalid => (
            StatusCode::BAD_REQUEST,
            "expected 1–256 bytes of nonblank UTF-8",
        ),
        Error::Closed => (StatusCode::SERVICE_UNAVAILABLE, "queue is draining"),
        Error::Full => (
            StatusCode::SERVICE_UNAVAILABLE,
            "queue or record store is full",
        ),
        Error::Exhausted => (StatusCode::INTERNAL_SERVER_ERROR, "job IDs exhausted"),
        Error::Missing => (StatusCode::NOT_FOUND, "job not found"),
        Error::Conflict => (StatusCode::CONFLICT, "job already claimed or finished"),
    };
    (
        status,
        [(header::CONTENT_TYPE, "application/json")],
        format!(r#"{{"error":"{message}"}}"#),
    )
        .into_response()
}

fn status_body(id: u64, status: Status) -> String {
    format!(r#"{{"id":{id},"status":"{}"}}"#, status.as_str())
}

async fn submit(State(queue): State<Shared>, input: String) -> Response {
    match queue.submit(input) {
        Ok(id) => (
            StatusCode::ACCEPTED,
            [
                (header::CONTENT_TYPE, "application/json".to_owned()),
                (header::LOCATION, format!("/jobs/{id}")),
            ],
            status_body(id, Status::Queued),
        )
            .into_response(),
        Err(err) => error(err),
    }
}

fn status_response(id: u64, outcome: Result<Status, Error>) -> Response {
    match outcome {
        Ok(status) => (
            [(header::CONTENT_TYPE, "application/json")],
            status_body(id, status),
        )
            .into_response(),
        Err(err) => error(err),
    }
}

async fn status(State(queue): State<Shared>, Path(id): Path<u64>) -> Response {
    status_response(id, queue.status(id))
}

async fn cancel(State(queue): State<Shared>, Path(id): Path<u64>) -> Response {
    status_response(id, queue.cancel(id))
}

fn routes(queue: Shared) -> Router {
    Router::new()
        .route("/jobs", post(submit).layer(DefaultBodyLimit::max(512)))
        .route("/jobs/{id}", get(status).delete(cancel))
        .with_state(queue)
}

async fn stop_signal() -> io::Result<()> {
    #[cfg(unix)]
    {
        use tokio::signal::unix::{signal, SignalKind};
        let mut terminate = signal(SignalKind::terminate())?;
        tokio::select! {
            result = tokio::signal::ctrl_c() => result,
            _ = terminate.recv() => Ok(()),
        }
    }
    #[cfg(not(unix))]
    {
        tokio::signal::ctrl_c().await
    }
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn StdError>> {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:3202").await?;
    let queue = Shared::default();
    let worker_queue = queue.clone();
    let worker = thread::Builder::new()
        .name("job-worker".into())
        .spawn(move || worker_queue.run_worker())?;

    let shutdown_queue = queue.clone();
    eprintln!("http://{}", listener.local_addr()?);
    let http = axum::serve(listener, routes(queue.clone()))
        .with_graceful_shutdown(async move {
            if let Err(err) = stop_signal().await {
                eprintln!("signal setup failed: {err}");
            }
            shutdown_queue.close();
            eprintln!("admission closed; draining queued jobs");
        })
        .await;

    // Also close on a serving error before waiting for the worker.
    queue.close();
    tokio::task::spawn_blocking(move || {
        worker
            .join()
            .map_err(|_| io::Error::other("job worker panicked"))
    })
    .await??;
    http?;
    eprintln!("HTTP connections and worker drained");
    Ok(())
}
```

마지막은 테스트입니다. 실제 TCP로 서버를 띄워 확인합니다.

```rust src/tests.rs
use super::*;
use std::sync::Barrier;

#[test]
fn close_drains_accepted_jobs_and_rejects_new_jobs() {
    let queue = Queue::default();
    let good = queue.submit("report".into()).unwrap();
    let bad = queue.submit("fail".into()).unwrap();
    let cancelled = queue.submit("skip".into()).unwrap();
    assert_eq!(queue.cancel(cancelled), Ok(Status::Cancelled));
    queue.close();
    queue.close();
    assert_eq!(queue.submit("late".into()), Err(Error::Closed));
    queue.run_worker();
    assert_eq!(queue.status(good), Ok(Status::Succeeded));
    assert_eq!(queue.status(bad), Ok(Status::Failed));
    assert_eq!(queue.status(cancelled), Ok(Status::Cancelled));
}

#[test]
fn close_releases_idle_worker() {
    let queue = Shared::default();
    let worker = queue.clone();
    let (done_tx, done_rx) = std::sync::mpsc::channel();
    let handle = thread::spawn(move || {
        worker.run_worker();
        done_tx.send(()).unwrap();
    });
    queue.close();
    done_rx
        .recv_timeout(std::time::Duration::from_secs(2))
        .unwrap();
    handle.join().unwrap();
}

#[test]
fn submit_and_close_share_one_cutoff() {
    for _ in 0..64 {
        let queue = Shared::default();
        let barrier = Arc::new(Barrier::new(2));
        let contender = queue.clone();
        let start = barrier.clone();
        let submitter = thread::spawn(move || {
            start.wait();
            contender.submit("report".into())
        });
        barrier.wait();
        queue.close();
        match submitter.join().unwrap() {
            Ok(id) => assert_eq!(queue.status(id), Ok(Status::Queued)),
            Err(Error::Closed) => assert_eq!(queue.status(1), Err(Error::Missing)),
            other => panic!("unexpected {other:?}"),
        }
        assert_eq!(queue.submit("late".into()), Err(Error::Closed));
    }
}

#[test]
fn queue_and_input_limits_are_enforced() {
    let queue = Queue::default();
    assert_eq!(queue.submit("  ".into()), Err(Error::Invalid));
    assert_eq!(queue.submit("a".repeat(257)), Err(Error::Invalid));
    for _ in 0..8 {
        queue.submit("report".into()).unwrap();
    }
    assert_eq!(queue.submit("extra".into()), Err(Error::Full));
    assert_eq!(queue.cancel(1), Ok(Status::Cancelled));
    assert_eq!(queue.cancel(1), Ok(Status::Cancelled));
    assert_eq!(queue.submit("replacement".into()), Ok(9));
}

#[tokio::test]
async fn http_routes_over_real_tcp() {
    use std::io::{Read, Write};
    use std::net::TcpStream;
    use std::time::Duration;

    let queue = Shared::default();
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    let server_queue = queue.clone();
    let (stop_tx, stop_rx) = tokio::sync::oneshot::channel::<()>();
    let server = tokio::spawn(async move {
        axum::serve(listener, routes(server_queue))
            .with_graceful_shutdown(async {
                let _ = stop_rx.await;
            })
            .await
            .unwrap();
    });

    tokio::task::spawn_blocking(move || {
        let request = |method: &str, path: &str, body: &str| {
            let mut socket = TcpStream::connect_timeout(&address, Duration::from_secs(3)).unwrap();
            socket.set_read_timeout(Some(Duration::from_secs(3))).unwrap();
            write!(socket, "{method} {path} HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{body}", body.len()).unwrap();
            let mut response = String::new();
            socket.read_to_string(&mut response).unwrap();
            response
        };
        let response = request("POST", "/jobs", "report");
        assert!(response.starts_with("HTTP/1.1 202"));
        assert!(response.to_lowercase().contains("location: /jobs/1"));
        assert!(request("GET", "/jobs/1", "").contains("\"status\":\"queued\""));
        assert!(request("DELETE", "/jobs/1", "").contains("\"status\":\"cancelled\""));
        assert!(request("GET", "/jobs/9", "").starts_with("HTTP/1.1 404"));
        assert!(request("POST", "/jobs", &"x".repeat(513)).starts_with("HTTP/1.1 413"));
        queue.close();
        assert!(request("POST", "/jobs", "late").starts_with("HTTP/1.1 503"));
    }).await.unwrap();
    stop_tx.send(()).unwrap();
    server.await.unwrap();
}
```

# 직접 실행하기

터미널을 두 개 열고 아래 순서로 따라 해 보세요. 작업 번호를 1이라고 가정하지 않고 `Location` 헤더에서 조회 주소를 읽습니다.

```powershell PowerShell
# 첫 번째 PowerShell
cargo test
cargo run

# 두 번째 PowerShell
$base = 'http://127.0.0.1:3202'
$r = Invoke-WebRequest -UseBasicParsing -Uri "$base/jobs" -Method Post -ContentType 'text/plain' -Body 'daily-report'
$r.StatusCode
$r.Content
$location = [string]($r.Headers['Location'] | Select-Object -First 1)
curl.exe -i "$base$location"
Start-Sleep -Milliseconds 500
curl.exe -i "$base$location"
curl.exe -i "$base/jobs/9999"
# 첫 번째 PowerShell에서 Ctrl+C
```

Windows에서 테스트 5개가 통과했습니다. 접수와 종료를 64번 동시에 부딪혀 봤고, 결과는 항상 둘 중 하나였습니다. 번호가 발급되고 조회되거나, 거절되고 아무 기록도 남지 않거나입니다.

# 배포 전에 확인할 세 가지

![등록과 종료가 동시에 들어올 때](posts/rust/2-4.png)

- **작업이 멈추면?** 네트워크와 파일 작업마다 제한 시간을 두고, 종료 기한을 넘긴 작업은 다음 프로세스가 이어받게 해야 합니다.
- **큐가 가득 차면?** 이 예제는 대기 8건, 기록 64건까지입니다. 취소해도 기록은 남으므로 오래된 기록을 지우는 규칙이 필요합니다.
- **전원이 나가면?** 메모리 큐는 버티지 못합니다. 저장소에 먼저 기록하고, 같은 작업이 두 번 실행돼도 결과가 한 번만 반영되게 만들어야 합니다.

서비스를 운영한다면 대기 중인 작업 수, 가장 오래 기다린 시간, 종료에 걸린 시간을 남겨 두세요. 503도 "가득 참"과 "종료 중"을 구분해 기록해야 원인을 찾기 쉽습니다.

참고: [Axum Serve](https://docs.rs/axum/0.8.9/axum/serve/struct.Serve.html), [Condvar](https://doc.rust-lang.org/std/sync/struct.Condvar.html), [spawn_blocking](https://docs.rs/tokio/1.54.1/tokio/task/fn.spawn_blocking.html)
