---
title: 파일이 없는 걸까, 내용이 틀린 걸까? Result와 ?로 오류 나누기
date: 2026-12-07
summary: 설정 파일에서 포트 번호를 읽다 실패하면 원인은 둘 중 하나입니다. 어디서 실패했는지 잃지 않고 main까지 전달하는 방법을 알아봅니다.
tags: Rust
naver: 224506874078
---

![Result와 ? 연산자](posts/rust/7-1.png)

`port.txt` 파일에 `8080`처럼 포트 번호 한 줄을 적어 두고, 프로그램이 그 값을 읽는 상황입니다.

실패하는 경우는 크게 둘입니다.

- **파일이 없습니다.** 경로를 확인해야 합니다.
- **파일은 있는데 `abc`가 적혀 있습니다.** 파일 내용을 고쳐야 합니다.

둘 다 "실패"지만 고칠 곳이 다릅니다. 그래서 프로그램도 둘을 구분해서 알려 줘야 합니다.

# 실패 이유를 타입으로 만들기

파일 읽기는 경로가 틀렸거나, 권한이 없거나, 내용이 UTF-8이 아닐 때 실패합니다. 숫자 변환은 글자가 섞였거나 `u16` 범위(0~65535)를 벗어날 때 실패합니다. 이 예제는 규칙을 하나 더 둬서 **0도 거절**합니다. 1부터 65535까지만 받습니다.

이 실패들을 `ConfigError` 하나로 모읍니다.

- `Read(io::Error)`: 읽기 실패. 원래 오류를 그대로 담아 두어서, 나중에 "파일 없음"인지 다른 문제인지 가릴 수 있습니다.
- `InvalidPort(String)`: 값이 틀림. 앞뒤 공백을 뗀 입력을 담아 두어서, 무엇을 고쳐야 하는지 보여 줄 수 있습니다.

오류를 문장 하나로 뭉쳐 버리면, 받는 쪽에서 무슨 실패였는지 다시 알아내야 합니다.

# ?는 어디로 돌아갈까

![?가 Err를 만나면 호출한 쪽으로 돌아가는 흐름](posts/rust/7-2.png)

`Result<u16, ConfigError>`에서 `Ok`에는 포트 번호가, `Err`에는 실패 이유가 들어 있습니다.

`load_port`는 파일을 읽은 뒤 그 내용을 `parse_port`에 넘깁니다. 줄 끝의 `?`는 이렇게 동작합니다.

- `Ok`면 안의 값을 꺼내 **다음 줄로** 갑니다.
- `Err`면 그 자리에서 **`load_port`를 끝내고** 오류를 돌려줍니다.

`?`가 돌아가는 곳은 프로그램 밖이 아니라 `load_port`를 부른 곳입니다. 프로그램을 끝낼지는 `main`이 정합니다.

파일 읽기가 내놓는 오류는 `io::Error`인데, `load_port`가 돌려줄 오류는 `ConfigError`입니다. 그래서 `map_err(ConfigError::Read)`로 감싼 뒤 `?`를 붙입니다. `map_err`는 `Err` 안의 값만 바꾸고 `Ok`는 건드리지 않습니다. `parse_port`는 처음부터 `ConfigError`를 돌려주니 두 번째 `?`에는 변환이 필요 없습니다.

결국 파일이 없으면 `parse_port`는 아예 실행되지 않습니다. 파일에 `abc`가 있으면 첫 번째 `?`는 통과하고 두 번째 `?`에서 돌아갑니다.

![파일 없음과 잘못된 값이 서로 다른 ?에서 갈라지는 과정](posts/rust/7-gif.mp4)

# 전체 코드와 실행

`cargo new port_config`로 프로젝트를 만들고 아래 코드를 `src/main.rs`에 넣습니다.

```rust src/main.rs
use std::{fs, io, process::ExitCode};

#[derive(Debug)]
enum ConfigError {
    Read(io::Error),
    InvalidPort(String),
}

fn parse_port(text: &str) -> Result<u16, ConfigError> {
    let value = text.trim();
    match value.parse::<u16>() {
        Ok(port) if port != 0 => Ok(port),
        _ => Err(ConfigError::InvalidPort(value.to_owned())),
    }
}

fn load_port(path: &str) -> Result<u16, ConfigError> {
    let text = fs::read_to_string(path).map_err(ConfigError::Read)?;
    let port = parse_port(&text)?;
    Ok(port)
}

fn main() -> ExitCode {
    match load_port("port.txt") {
        Ok(port) => {
            println!("port = {port}");
            ExitCode::SUCCESS
        }
        Err(error) => {
            match error {
                ConfigError::Read(err)
                    if err.kind() == io::ErrorKind::NotFound =>
                {
                    eprintln!("port.txt not found");
                }
                ConfigError::Read(err) => {
                    eprintln!("cannot read port.txt: {err}");
                }
                ConfigError::InvalidPort(value) => {
                    eprintln!("invalid port: {value:?}");
                }
            }
            ExitCode::FAILURE
        }
    }
}
```

`port.txt`는 `src` 폴더가 아니라 **`cargo run`을 실행한 폴더**에서 찾습니다. `Cargo.toml`이 있는 곳에 만드세요. 세 경우를 하나씩 실행해 봅니다.

```powershell
# A. port.txt에 8080
cargo run
port = 8080

# B. port.txt 이름을 port.bak으로 바꾸고
cargo run
port.txt not found

# C. 이름을 되돌리고 내용을 abc로
cargo run
invalid port: "abc"
```

B는 파일 읽기에서 멈추고, C는 값 검사까지 갑니다. `0`, `65536`, 빈 파일도 값 검사에서 걸립니다. ` 8080 `처럼 앞뒤에 공백이나 줄바꿈이 있으면 `trim`이 떼어 내므로 성공합니다. 실제 화면에는 `cargo run`의 빌드 메시지가 함께 나올 수 있습니다.

![코드와 예상 출력](posts/rust/7-3.png)

# 오류는 누가 처리할까

함수마다 맡은 일이 다릅니다.

- **`parse_port`**: 글자를 검사만 합니다. 파일을 읽지도, 화면에 출력하지도 않습니다. 그래서 나중에 환경 변수나 명령줄 입력도 같은 함수로 검사할 수 있습니다.
- **`load_port`**: 읽기와 검사를 이어 줍니다. 원래 오류를 버리지 않고 전달합니다.
- **`main`**: 사용자에게 보여 줄 문장을 정합니다. 파일이 없으면 이름을 알려 주고, 다른 읽기 오류에는 운영체제가 준 메시지를 붙입니다.

정상 출력은 `println!`, 오류는 `eprintln!`으로 씁니다. 실패하면 `ExitCode::FAILURE`를 돌려주므로, 이 프로그램을 실행한 다른 스크립트도 성공과 실패를 구분할 수 있습니다. 나중에 같은 코드를 앱 화면에서 쓴다면 메시지를 어떻게 보여 줄지는 앱이 정하면 됩니다.

# 직접 해 보기

`load_port`의 `?` 두 줄 바로 아래에 각각 `eprintln!("read completed")`와 `eprintln!("parse completed")`를 넣고 세 경우를 다시 실행해 보세요.

- 파일이 없으면: 아무것도 안 나옵니다.
- 값이 틀리면: `read completed`만 나옵니다.
- 정상이면: 두 줄 모두 나옵니다.

`?`가 단순한 표시가 아니라 **다음 줄을 실행할지 정한다**는 것을 눈으로 확인할 수 있습니다.

> 연습: 파일이 없을 때 기본값 8080을 쓰게 바꿔 보세요. 단, 모든 읽기 오류에 기본값을 쓰면 권한 문제나 인코딩 문제도 성공처럼 보입니다. io::ErrorKind::NotFound일 때만 기본값을 쓰고, 나머지 오류는 그대로 돌려주세요.
