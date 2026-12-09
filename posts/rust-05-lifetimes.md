---
title: 라이프타임 'a는 시간이 아니다
date: 2026-12-04
summary: 함수가 돌려준 참조를 언제까지 써도 될까요? 설정값 조회 예제로 'a가 실제로 무엇을 약속하는지 알아봅니다.
tags: Rust
naver: 224503691773
---

![Rust의 라이프타임](posts/rust/5-1.png)

함수가 참조를 돌려주면 궁금한 것은 하나입니다. **이 결과를 언제까지 써도 될까?**

입력이 하나면 답이 쉽습니다. 원본이 살아 있는 동안입니다. 입력이 둘이면 어느 쪽에서 빌려 온 결과인지 알아야 합니다. 그것을 적는 표시가 `'a`입니다.

# 'a가 하는 일

`'a`는 값을 더 오래 살려 두지 않습니다. "이 결과는 저 입력에서 빌린 것"이라고 **관계를 적는 이름표**입니다.

```rust
fn head<'a>(text: &'a str) -> &'a str
```

결과를 쓰는 동안 `text`의 원본도 살아 있어야 한다는 뜻입니다. 지난 글의 `first_word`에 `'a`가 없었던 이유는, 입력 참조가 하나뿐이면 컴파일러가 알아서 채워 주기 때문입니다.

# 열쇠는 버려도 되고, 서랍은 안 된다

![get은 무엇을 빌려 올까](posts/rust/5-2.png)

`Config::get`은 키로 설정값을 찾아 빌려줍니다. 입력이 `&self`와 `key` 두 개지만, 메서드에서는 결과가 **`self` 쪽에 연결**됩니다.

키는 서랍을 여는 열쇠일 뿐입니다. 찾은 뒤에는 열쇠가 사라져도 서랍 속 값은 그대로입니다. 반대로 결과를 쓰는 중에 서랍인 `config`를 없애려 하면 컴파일러가 막습니다.

![설정값을 찾은 뒤 임시 키가 사라지는 과정](posts/rust/5-3.mp4)

# 입력이 둘이면 직접 적어야 한다

```rust
fn ambiguous(left: &str, _right: &str) -> &str {
    left
}
```

몸체를 보면 `left`만 돌려주는 것이 분명한데도 E0106 오류가 납니다. Rust는 함수 안이 아니라 **첫 줄만 보고** 판단하기 때문입니다. 아래 예제의 두 함수로 차이를 비교해 보세요.

- `prefer_left`: `left`에만 `'a`를 붙였습니다. `right`는 먼저 사라져도 됩니다.
- `longer`: 둘 중 무엇이든 돌려줄 수 있어 양쪽에 `'a`를 붙였습니다. 결과를 쓰는 동안 둘 다 살아 있어야 합니다.

# 전체 코드

```rust src/main.rs
use std::collections::HashMap;

struct Config {
    values: HashMap<String, String>,
}

impl Config {
    fn get(&self, key: &str) -> Option<&str> {
        self.values.get(key).map(String::as_str)
    }
}

fn prefer_left<'a>(left: &'a str, _right: &str) -> &'a str {
    left
}

fn longer<'a>(left: &'a str, right: &'a str) -> &'a str {
    if left.len() >= right.len() { left } else { right }
}

fn main() {
    let config = Config {
        values: HashMap::from([("mode".into(), "debug".into())]),
    };
    let mode = {
        let key = String::from("mode");
        config.get(&key)
    };
    println!("mode = {}", mode.unwrap_or("release"));

    let kept;
    {
        let short = String::from("xy");
        kept = prefer_left("Rust", &short);
        println!("longer = {}", longer("Rust", &short));
    }
    println!("kept = {kept}");
}
```

![설정값 조회와 반환값 예제](posts/rust/5-4.png)

출력은 `mode = debug`, `longer = Rust`, `kept = Rust` 순서입니다. `short`가 사라진 뒤에도 `kept`를 쓸 수 있는 이유는 왼쪽 입력에서만 빌렸기 때문입니다.

# 일부러 틀려 보기

1. `prefer_left("Rust", &short)`를 `longer("Rust", &short)`로 바꿔 보세요. "Rust"가 더 길어도 오류가 납니다. 실제 결과가 아니라 함수의 약속을 기준으로 검사하기 때문입니다.
2. `prefer_left`의 두 번째 입력에도 `'a`를 붙여 보세요. 몸체는 그대로인데 쓰기가 더 까다로워집니다. 필요 없는 약속은 적지 않는 편이 좋습니다.
3. 결과를 `config`와 따로 보관하고 싶다면 `config.get("mode").map(str::to_owned)`로 복사하세요.

다음 글에서는 `struct`와 `enum`으로 주문 상태를 설계합니다. 취소한 주문을 다시 결제하려는 요청을 어디서 막을지 정해 봅니다.
