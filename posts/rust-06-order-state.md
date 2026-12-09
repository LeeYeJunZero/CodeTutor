---
title: 취소한 주문이 결제되면 안 된다, struct와 enum으로 상태 지키기
date: 2026-12-04
summary: 취소한 주문의 결제 버튼이 예전 화면에 남아 있다면? 주문이 스스로 "지금은 안 됩니다"라고 거절하도록 만들어 봅니다.
tags: Rust
naver: 224504058304
---

![주문 상태 기계](posts/rust/6-1.png)

주문을 취소해도, 미리 열어 둔 다른 화면에는 결제 버튼이 남아 있을 수 있습니다. 화면에서 버튼을 숨기는 것만으로는 부족합니다. 요청이 들어오면 **주문의 지금 상태를 다시 확인**해야 합니다.

이번 글에서는 "어떤 주문이 무엇을 할 수 있는지"를 주문 자체에 넣습니다. 지난 글에서 함수 모양으로 참조의 관계를 나타냈다면, 이번에는 타입과 메서드로 업무 규칙을 나타냅니다.

# 상태와 요청 나누기

주문의 상태는 셋입니다.

- `Pending`: 결제 대기
- `Paid`: 결제 완료
- `Cancelled`: 취소 완료

요청은 결제(`pay`)와 취소(`cancel`) 둘입니다. 주문은 늘 `Pending`으로 시작합니다.

![Pending에서만 결제와 취소가 가능한 상태 그림](posts/rust/6-2.png)

상태 3개 × 요청 2개로 경우는 6가지입니다. 이 중 허용하는 것은 **`Pending`에서 결제**, **`Pending`에서 취소** 두 가지뿐이고, 나머지 넷은 거절합니다. 결제한 주문을 취소하는 일(환불)은 서비스마다 규칙이 달라서 이 예제에서는 다루지 않습니다.

이렇게 지금 상태와 요청을 보고 다음 상태를 정하는 것을 **상태 전이**라고 합니다.

# enum이 하는 일, struct가 지키는 일

상태를 `is_paid`, `is_cancelled` 같은 `bool` 두 개로 나타내면 둘 다 `true`인 이상한 주문도 만들 수 있습니다. 결제 후 환불된 건지, 데이터가 잘못된 건지 알 수 없습니다.

`enum Status`로 만들면 주문은 **언제나 셋 중 하나의 상태**만 가집니다.

하지만 enum만으로는 부족합니다. 밖에서 `order.status = Status::Paid`라고 쓸 수 있다면, 취소한 주문을 결제 없이 `Paid`로 바꿀 수 있습니다. 그래서 `Order`를 `shop` 모듈에 넣고 `status` 필드를 비공개로 둡니다. 바깥에서는 이것만 할 수 있습니다.

- `new()`로 주문 만들기
- `status()`로 상태 읽기
- `pay()`, `cancel()`로 변경 요청하기

`status()`가 돌려주는 값은 복사본이라, 받은 쪽에서 바꿔도 주문에는 영향이 없습니다.

# match와 Result로 규칙 만들기

`pay`와 `cancel`은 상태를 바꿀 수 있으므로 `&mut self`를 받습니다. `match`로 지금 상태를 확인하고, 그 결과는 둘 중 하나입니다.

- `Pending`이면 상태를 바꾸고 `Ok(())`를 돌려줍니다. `()`는 "성공했고 따로 돌려줄 값은 없다"는 뜻입니다.
- 그 밖의 상태면 **상태를 건드리지 않고** `Err`를 돌려줍니다. `CannotPay(Cancelled)`처럼 어떤 요청이 어떤 상태에서 거절됐는지 함께 담습니다.

`current @ (Status::Paid | Status::Cancelled)`는 "`Paid`나 `Cancelled`라면 그 값을 `current`라는 이름으로 잡아 둔다"는 뜻입니다. 두 상태의 처리 방식이 같아서 하나로 묶었습니다.

`_`로 "나머지 전부"라고 쓰지 않고 세 상태를 모두 적은 데는 이유가 있습니다. 나중에 `Refunded` 상태를 추가하면, 컴파일러가 처리하지 않은 경우가 있다고 알려 줍니다. 새 상태에서 결제와 취소를 허용할지 그 자리에서 다시 정할 수 있습니다.

# 전체 코드와 실행 결과

`cargo new order_state`로 프로젝트를 만들고 `src/main.rs`를 아래 코드로 바꾼 뒤 `cargo run`을 실행합니다. 외부 라이브러리는 필요 없습니다.

```rust src/main.rs
mod shop {
    #[derive(Clone, Copy, Debug, PartialEq, Eq)]
    pub enum Status {
        Pending,
        Paid,
        Cancelled,
    }

    #[derive(Debug, PartialEq, Eq)]
    pub enum TransitionError {
        CannotPay(Status),
        CannotCancel(Status),
    }

    pub struct Order {
        status: Status,
    }

    impl Order {
        pub fn new() -> Self {
            Self { status: Status::Pending }
        }

        pub fn status(&self) -> Status {
            self.status
        }

        pub fn pay(&mut self) -> Result<(), TransitionError> {
            match self.status {
                Status::Pending => {
                    self.status = Status::Paid;
                    Ok(())
                }
                current @ (Status::Paid | Status::Cancelled) => {
                    Err(TransitionError::CannotPay(current))
                }
            }
        }

        pub fn cancel(&mut self) -> Result<(), TransitionError> {
            match self.status {
                Status::Pending => {
                    self.status = Status::Cancelled;
                    Ok(())
                }
                current @ (Status::Paid | Status::Cancelled) => {
                    Err(TransitionError::CannotCancel(current))
                }
            }
        }
    }
}

use shop::{Order, Status, TransitionError};

fn main() {
    let mut paid = Order::new();
    assert_eq!(paid.pay(), Ok(()));
    println!("after pay: {:?}", paid.status());
    assert_eq!(
        paid.pay(),
        Err(TransitionError::CannotPay(Status::Paid))
    );
    assert_eq!(
        paid.cancel(),
        Err(TransitionError::CannotCancel(Status::Paid))
    );

    let mut cancelled = Order::new();
    assert_eq!(cancelled.cancel(), Ok(()));
    println!("after cancel: {:?}", cancelled.status());
    let rejected = cancelled.pay();
    assert_eq!(
        rejected,
        Err(TransitionError::CannotPay(Status::Cancelled))
    );
    assert_eq!(
        cancelled.cancel(),
        Err(TransitionError::CannotCancel(Status::Cancelled))
    );
    assert_eq!(cancelled.status(), Status::Cancelled);
    println!("pay after cancel: {rejected:?}");
    println!("final status: {:?}", cancelled.status());
}
```

`main`은 결제 성공, 취소 성공, 그리고 거절되어야 하는 네 경우를 `assert_eq!`로 확인합니다. 하나라도 틀리면 그 줄에서 멈춥니다.

```powershell
cargo run
after pay: Paid
after cancel: Cancelled
pay after cancel: Err(CannotPay(Cancelled))
final status: Cancelled
```

![코드와 실행 결과](posts/rust/6-3.png)

아래 GIF는 `Pending` 주문을 취소한 뒤 결제를 한 번 더 시도하는 장면입니다. 결과는 `Err(CannotPay(Cancelled))`이고, 마지막 상태도 그대로 `Cancelled`입니다. 거절한 뒤에도 상태가 그대로인지 확인하면, 실패를 알리기 전에 주문을 바꿔 버리는 실수를 잡을 수 있습니다.

![취소한 주문에 결제를 시도하면 거절되는 과정](posts/rust/6-gif.mp4)

# 직접 바꿔 보기

1. `pay`의 `Pending` 분기에서 `Paid` 대신 `Cancelled`를 넣어 보세요. `pay()`는 여전히 `Ok(())`를 돌려주지만, 다음 검사에서 `CannotPay(Paid)` 대신 `CannotPay(Cancelled)`가 나와 멈춥니다. 첫 `pay` 바로 뒤에 `assert_eq!(paid.status(), Status::Paid)`를 넣으면 더 빨리 잡힙니다. 돌려준 값과 실제 상태를 따로 확인해야 하는 이유입니다.
2. `main`에 `cancelled.status = Status::Paid;`를 넣어 보세요. 비공개 필드라서 컴파일 오류(E0616)가 납니다. 이걸 막는 것은 enum이 아니라 **모듈의 공개 범위**입니다.

정리하면, 잘못된 요청은 실행 중에 `Err`로 거절하고, 필드를 직접 바꾸려는 코드는 컴파일 단계에서 막습니다.

> 더 생각해 보기: 이 예제의 &mut self는 메모리 속 주문 하나만 다룹니다. 서버 두 대가 DB에서 같은 Pending 주문을 동시에 읽으면 이것만으로는 막을 수 없습니다. 갱신할 때 "상태가 아직 Pending일 때만"이라는 조건을 DB에 걸고, 실제로 바뀐 행이 있는지 확인해야 합니다.
