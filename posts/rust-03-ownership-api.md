---
title: String, &str, &mut String 중 무엇을 받아야 할까?
date: 2026-12-02
summary: 함수가 값을 보관하는지, 읽기만 하는지, 고치는지만 정하면 매개변수 타입이 정해집니다. 소유권을 함수 설계로 익혀 봅니다.
tags: Rust
naver: 224500896711
---

![소유권과 빌림](posts/rust/3-1.png)

Rust에서 문자열을 받는 함수를 만들 때마다 망설여진다면, 타입보다 질문을 먼저 떠올리면 됩니다.

- 값을 넘겨받아 **보관**하나요? `String`
- 잠깐 **읽기만** 하나요? `&str`
- 원본을 **직접 고치나요**? `&mut String`

# 보관한다면 String

```rust
let first = String::from("Rust");
let second = first;
println!("{second}");
```

![같은 버퍼, 새 주인](posts/rust/3-2.png)

`second = first`를 실행하면 글자를 복사하지 않고 주인만 바뀝니다. 그래서 그 뒤로는 `first`를 쓸 수 없습니다. `String`을 받는 함수도 똑같습니다. 넘긴 쪽은 그 값을 더 이상 쓰지 못합니다.

문서 제목처럼 구조체가 계속 들고 있어야 하는 값이라면 `fn new(title: String) -> Self`가 잘 맞습니다. 넘긴 쪽도 계속 써야 한다면 `title.clone()`으로 복사합니다. 복사 비용이 호출하는 줄에 그대로 드러난다는 장점도 있습니다.

# 읽기만 한다면 &str

```rust
fn show_length(text: &str) {
    println!("{} bytes", text.len());
}
```

`show_length(&title)`도 되고 `show_length("Rust")`도 됩니다. 함수가 끝난 뒤에도 원래 문자열을 그대로 쓸 수 있습니다.

`len()`은 글자 수가 아니라 **바이트 수**를 돌려줍니다. 한글은 한 글자가 3바이트라 "한글"은 2가 아니라 6입니다.

# 고친다면 &mut String

```rust
fn add_suffix(text: &mut String) {
    text.push_str("ace");
}

fn main() {
    let mut title = String::from("Rust");
    show_length(&title);
    add_suffix(&mut title);
    println!("{title}");
}
```

위의 `show_length`와 한 파일에 넣으면 바로 실행됩니다. 결과는 `4 bytes`와 `Rustace`입니다.

![두 함수를 한 파일에 넣은 전체 코드와 실행 결과](posts/rust/3-3.png)

호출하는 줄에 `&mut title`이라고 적어야 하므로, 함수 안을 보지 않아도 값이 바뀔 수 있다는 것을 알 수 있습니다.

![문자열을 만들고, 읽고, 고치는 과정](posts/rust/3-4.mp4)

# 읽는 중에 고치면 생기는 오류

```rust
let mut title = String::from("Rust");
let view = &title;
title.push_str("ace");
println!("{view}");
```

이 코드는 E0502 오류가 납니다. `view`로 읽는 일이 아직 끝나지 않았는데(마지막 줄에서 출력합니다) 중간에 원본을 고치려 했기 때문입니다.

고치는 방법은 무엇을 보여 주고 싶은지에 따라 다릅니다.

- 고치기 **전** 값을 보려면 출력을 `push_str` 위로 올립니다
- 고친 **뒤** 값을 보려면 `push_str` 다음에 `&title`을 새로 빌립니다

다음 글에서는 문자열과 배열의 **일부만** 빌려주는 슬라이스를 다룹니다.
