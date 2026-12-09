---
title: Go 첫걸음, 단어 세기에서 JSON API와 고루틴까지
date: 2026-12-04
summary: 짧은 프로그램 세 개로 Go를 시작합니다. 단어를 세고, 내 컴퓨터에 API 서버를 열고, 기다리다 지치면 멈추는 고루틴까지 만들어 봅니다.
tags: Go
naver: 224491760555
---

![Go 기초부터 동시성까지](posts/go/go-landing.png)

Go는 정적 타입을 쓰는 컴파일 언어입니다. 이 글에서는 프로그램 세 개를 차례로 만듭니다.

1. 단어 개수를 세는 터미널 프로그램
2. JSON으로 답하는 API 서버
3. 제한 시간이 지나면 멈추는 고루틴

예제마다 폴더를 따로 만들고 코드를 `main.go`로 저장하세요. 그 폴더에서 `go run main.go`를 입력하면 실행됩니다.

# 준비하기

Go 공식 사이트(`go.dev/doc/install`)에서 설치한 뒤, 터미널을 새로 열고 `go version`을 입력합니다. 버전이 나오면 준비가 끝났습니다.

프로젝트로 관리하고 싶다면 폴더에서 아래 명령을 한 번 실행하세요. `go.mod` 파일이 생기고, 그다음부터는 `go run .`으로도 실행할 수 있습니다.

```powershell
go mod init example.com/wordcount
```

# 1. 기초: 슬라이스와 map으로 단어 세기

```go main.go
package main

import "fmt"

func countWords(words []string) map[string]int {
    counts := make(map[string]int)
    for _, word := range words {
        counts[word]++
    }
    return counts
}

func main() {
    words := []string{"go", "api", "go"}
    counts := countWords(words)
    fmt.Println(counts["go"], counts["api"])
}
```

`go`가 두 번, `api`가 한 번 나오므로 `2 1`이 출력됩니다.

```powershell
# PowerShell · 단어 수 확인
go run main.go
2 1

# words에 "api"를 한 번 더 넣고 다시 실행
go run main.go
2 2
```

- `[]string`은 문자열을 담는 **슬라이스**입니다.
- `range`는 순서 번호와 값을 함께 줍니다. 번호는 쓰지 않으므로 `_`로 받아 버립니다.
- map에 없는 키를 읽으면 그 타입의 **제로값**이 나옵니다. 정수는 0이라서, 처음 나온 단어도 바로 `counts[word]++`로 셀 수 있습니다.

0이 "없다"는 뜻인지 "0개"라는 뜻인지 구분해야 할 때는 `count, ok := counts["go"]`처럼 두 값을 받습니다. 키가 있으면 `ok`가 `true`입니다. map을 순회하는 순서는 정해져 있지 않다는 점도 기억하세요.

> 연습: words에 "api"를 한 번 더 넣으면 출력이 어떻게 바뀔까요?

# 2. 입문: JSON API 만들기

![GET 요청이 Go 서버를 거쳐 JSON 응답이 되는 과정](posts/go/go-json-api-flow.png)

이번에는 서버입니다. `/health`로 요청이 오면 "정상"이라고 답합니다. 외부 라이브러리 없이 Go에 들어 있는 기능만 씁니다.

```go main.go
package main

import (
    "encoding/json"
    "log"
    "net/http"
    "time"
)

type health struct {
    Status string `json:"status"`
}

func main() {
    mux := http.NewServeMux()
    mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
        if r.Method != http.MethodGet {
            w.Header().Set("Allow", http.MethodGet)
            http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
            return
        }
        w.Header().Set("Content-Type", "application/json")
        if err := json.NewEncoder(w).Encode(health{Status: "ok"}); err != nil {
            log.Printf("write response: %v", err)
        }
    })
    server := &http.Server{
        Addr:              "127.0.0.1:8080",
        Handler:           mux,
        ReadHeaderTimeout: 5 * time.Second,
    }
    log.Fatal(server.ListenAndServe())
}
```

`struct`로 응답의 모양을 정하면 `encoding/json`이 JSON으로 바꿔 줍니다. 필드 옆의 `json:"status"`는 응답에 쓸 이름입니다. 주소가 `127.0.0.1`이라서 내 컴퓨터에서만 접속할 수 있습니다.

서버를 켜 둔 채 터미널을 하나 더 열어 요청을 보냅니다. 브라우저에서 `http://127.0.0.1:8080/health`를 열어도 됩니다.

```powershell
# PowerShell 1 · 서버 켜기
go run main.go

# PowerShell 2 · GET 요청 (응답 일부)
curl.exe -i http://127.0.0.1:8080/health
HTTP/1.1 200 OK
Content-Type: application/json
{"status":"ok"}

# 같은 주소에 POST 요청 (응답 일부)
curl.exe -i -X POST http://127.0.0.1:8080/health
HTTP/1.1 405 Method Not Allowed
Allow: GET
```

GET에는 200과 JSON이, POST에는 405가 돌아옵니다. 405는 "주소는 맞지만 그 방식으로는 요청할 수 없다"는 뜻입니다.

응답을 쓰는 `w`는 `http.ResponseWriter` 인터페이스입니다. 그래서 테스트할 때는 `httptest.NewRecorder()`를 대신 넣어, 실제 포트를 열지 않고도 응답을 검사할 수 있습니다.

> 연습: GET은 200, POST는 405가 나오는지 net/http/httptest로 검사해 보세요.

# 3. 심화: 멈출 줄 아는 고루틴

고루틴은 다른 코드와 동시에 진행되는 작업입니다. 만들기는 쉽지만 **언제 끝나는지** 정하지 않으면 문제가 됩니다. 결과를 받을 쪽이 먼저 떠나면, 고루틴은 결과를 건네려고 계속 기다립니다.

- **고루틴**: 일을 합니다.
- **채널**: 결과를 전달합니다.
- **context**: 취소와 시간 초과를 알립니다.

```go main.go
package main

import (
    "context"
    "fmt"
    "time"
)

func square(ctx context.Context, n int, delay time.Duration) <-chan int {
    result := make(chan int)
    go func() {
        defer close(result)
        timer := time.NewTimer(delay)
        defer timer.Stop()

        select {
        case <-ctx.Done():
            return
        case <-timer.C:
        }

        select {
        case <-ctx.Done():
        case result <- n * n:
        }
    }()
    return result
}

func main() {
    ctx, cancel := context.WithTimeout(context.Background(), 100*time.Millisecond)
    defer cancel()

    result := square(ctx, 7, 500*time.Millisecond)
    select {
    case n, ok := <-result:
        if ok {
            fmt.Println(n)
        } else {
            fmt.Println(ctx.Err())
        }
    case <-ctx.Done():
        fmt.Println(ctx.Err())
    }
}
```

작업은 500ms가 걸리는데 기다리는 시간은 100ms입니다. 그래서 시간 초과가 먼저 옵니다. 기한을 2초로 늘리면 7의 제곱인 49가 나옵니다.

```powershell
# 기본 기한 100ms · 작업은 500ms 뒤 완료
go run main.go
context deadline exceeded

# WithTimeout의 두 번째 인수를 2*time.Second로 변경
go run main.go
49
```

`square` 안에 `select`가 두 번 나오는 이유가 있습니다. 첫 번째는 **일하는 동안**, 두 번째는 **결과를 건네는 동안** 취소를 확인합니다. 어느 쪽에서 취소돼도 고루틴이 남지 않습니다.

채널은 보내는 쪽이 닫습니다. 닫힌 채널에서 값을 받으면 제로값과 `false`가 오기 때문에 `ok`를 확인해야 합니다.

실제 작업이 HTTP 요청이라면 타이머 대신 `http.NewRequestWithContext`에 같은 context를 넘기세요. 취소가 요청까지 전달됩니다.

# 더 해 보기

- 작업이 많아지면 동시에 일하는 고루틴 수를 제한합니다.
- 여러 고루틴이 map 하나를 고쳐야 한다면, 한 고루틴만 다루게 하거나 뮤텍스로 보호합니다.
- `go test ./...`로 테스트하고, 지원되는 환경에서는 `go test -race ./...`로 데이터 레이스도 검사합니다. 테스트가 실제로 실행한 코드만 검사한다는 점에 주의하세요.

![Go 개발 블로그](posts/go/go-thumbnail.png)
