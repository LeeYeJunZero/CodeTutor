---
title: 동시에 눌러도 번호가 안 겹치는 할 일 API, Go로 만들기
date: 2026-12-04
summary: 요청 32개가 한꺼번에 들어와도 할 일이 사라지거나 번호가 겹치지 않아야 합니다. Mutex로 저장소를 지키고 httptest로 확인합니다.
tags: Go
naver: 224495029909
---

![Go로 만드는 할 일 API](posts/go/task-api-hero.png)

지난 글의 `/health`는 늘 같은 답만 보냈습니다. 이번에는 요청을 받을 때마다 **데이터가 바뀌는** 서버를 만듭니다. 할 일을 등록하고, 목록을 보고, 끝난 일을 완료 처리합니다.

Go 1.22 이상이 필요하고, 외부 라이브러리는 쓰지 않습니다.

# 약속부터 정하기

코드를 쓰기 전에 어떤 요청에 무엇을 답할지 정합니다.

- `POST /tasks`: 할 일을 만들고 **201**로 답합니다.
- `GET /tasks`: 등록한 순서대로 목록을 주고 **200**으로 답합니다.
- `PATCH /tasks/{id}/done`: 완료 처리하고 **200**으로 답합니다. 같은 요청을 또 보내도 완료 상태 그대로입니다.

잘못된 요청에도 답이 있어야 합니다. 입력이 잘못되면 **400**, 본문이 너무 크면 **413**, 없는 번호면 **404**입니다.

# 잠금은 어디부터 어디까지?

![할 일 API의 요청 처리 흐름](posts/go/task-api-flow.png)

두 사람이 동시에 할 일을 등록하면 어떻게 될까요? 둘 다 "지금 3개 있으니 내 번호는 4번"이라고 판단하면 번호가 겹칩니다.

그래서 **번호를 정하는 순간부터 목록에 넣는 순간까지** 한 번에 잠급니다. 이 일을 하는 것이 `sync.Mutex`입니다.

목록을 볼 때는 잠근 채로 복사만 하고 바로 풉니다. 인터넷이 느린 사람에게 답을 보내는 동안 다른 사람까지 기다리게 하지 않기 위해서입니다.

# 서버 코드

아래 코드를 `main.go`로 저장하세요.

```go main.go
package main

import (
    "encoding/json"
    "errors"
    "io"
    "log"
    "net/http"
    "strconv"
    "strings"
    "sync"
    "time"
)

type Task struct {
    ID    int    `json:"id"`
    Title string `json:"title"`
    Done  bool   `json:"done"`
}

type Store struct {
    mu    sync.Mutex
    tasks []Task
}

func (s *Store) create(title string) Task {
    s.mu.Lock()
    defer s.mu.Unlock()
    task := Task{ID: len(s.tasks) + 1, Title: title}
    s.tasks = append(s.tasks, task)
    return task
}

func (s *Store) list() []Task {
    s.mu.Lock()
    defer s.mu.Unlock()
    snapshot := make([]Task, len(s.tasks))
    copy(snapshot, s.tasks)
    return snapshot
}

func (s *Store) complete(id int) (Task, bool) {
    s.mu.Lock()
    defer s.mu.Unlock()
    if id < 1 || id > len(s.tasks) {
        return Task{}, false
    }
    s.tasks[id-1].Done = true
    return s.tasks[id-1], true
}

func writeJSON(w http.ResponseWriter, status int, value any) {
    w.Header().Set("Content-Type", "application/json")
    w.WriteHeader(status)
    if err := json.NewEncoder(w).Encode(value); err != nil {
        log.Printf("write JSON: %v", err)
    }
}

func writeError(w http.ResponseWriter, status int, message string) {
    writeJSON(w, status, map[string]string{"error": message})
}

func routes(store *Store) http.Handler {
    mux := http.NewServeMux()
    mux.HandleFunc("GET /tasks", func(w http.ResponseWriter, r *http.Request) {
        writeJSON(w, http.StatusOK, store.list())
    })
    mux.HandleFunc("POST /tasks", func(w http.ResponseWriter, r *http.Request) {
        var input struct {
            Title string `json:"title"`
        }
        body := http.MaxBytesReader(w, r.Body, 4096)
        defer body.Close()
        decoder := json.NewDecoder(body)
        decoder.DisallowUnknownFields()
        err := decoder.Decode(&input)
        if err == nil {
            var extra json.RawMessage
            if err = decoder.Decode(&extra); err == io.EOF {
                err = nil
            } else if err == nil {
                err = errors.New("extra JSON value")
            }
        }
        var limit *http.MaxBytesError
        if errors.As(err, &limit) {
            writeError(w, http.StatusRequestEntityTooLarge, "body too large")
            return
        }
        title := strings.TrimSpace(input.Title)
        if err != nil || title == "" {
            writeError(w, http.StatusBadRequest, "expected a non-empty title in one JSON object")
            return
        }
        writeJSON(w, http.StatusCreated, store.create(title))
    })
    mux.HandleFunc("PATCH /tasks/{id}/done", func(w http.ResponseWriter, r *http.Request) {
        id, err := strconv.Atoi(r.PathValue("id"))
        if err != nil || id < 1 {
            writeError(w, http.StatusBadRequest, "invalid task ID")
            return
        }
        task, ok := store.complete(id)
        if !ok {
            writeError(w, http.StatusNotFound, "task not found")
            return
        }
        writeJSON(w, http.StatusOK, task)
    })
    return mux
}

func main() {
    server := &http.Server{
        Addr:              "127.0.0.1:8080",
        Handler:           routes(&Store{}),
        ReadHeaderTimeout: 5 * time.Second,
        ReadTimeout:       10 * time.Second,
        WriteTimeout:      10 * time.Second,
    }
    log.Printf("listening on http://%s", server.Addr)
    log.Fatal(server.ListenAndServe())
}
```

입력은 꼼꼼하게 확인합니다.

- 본문은 4KiB까지만 받습니다.
- 정해 두지 않은 필드가 있으면 거절합니다.
- JSON 뒤에 다른 값이 더 붙어 있어도 거절합니다.

데이터는 메모리에만 있으므로 서버를 껐다 켜면 사라집니다.

# 등록하고, 완료하고, 조회하기

첫 번째 터미널에서 서버를 켜고, 두 번째 터미널에서 요청을 보냅니다. `#` 뒤의 숫자와 JSON은 할 일이 하나도 없을 때 시작한 예상 결과입니다.

```powershell
# PowerShell 1 · 프로젝트 시작
mkdir taskapi
cd taskapi
go mod init example.com/taskapi
# main.go를 저장한 후
go run .

# PowerShell 2 · 등록 (201)
$base = 'http://127.0.0.1:8080'
$body = @{ title = 'review-pull-request' } | ConvertTo-Json
$r = Invoke-WebRequest -UseBasicParsing -Uri "$base/tasks" -Method Post -ContentType 'application/json' -Body $body
$r.StatusCode
$r.Content
# 201
# {"id":1,"title":"review-pull-request","done":false}

# 완료 (200)
$r = Invoke-WebRequest -UseBasicParsing -Uri "$base/tasks/1/done" -Method Patch
$r.StatusCode
$r.Content
# 200
# {"id":1,"title":"review-pull-request","done":true}

# 목록 (200)
$r = Invoke-WebRequest -UseBasicParsing -Uri "$base/tasks"
$r.StatusCode
$r.Content
# 200
# [{"id":1,"title":"review-pull-request","done":true}]

# 없는 ID (404)
curl.exe -i -X PATCH "$base/tasks/99/done"
# HTTP/1.1 404 Not Found
# {"error":"task not found"}
```

# 서버를 켜지 않고 테스트하기

![httptest로 할 일 API를 검사하는 과정](posts/go/task-api-test.png)

`httptest`는 요청을 처리하는 함수를 직접 부릅니다. 그래서 서버를 미리 켜 둘 필요가 없습니다. 같은 폴더에 `main_test.go`로 저장하세요.

```go main_test.go
package main

import (
    "encoding/json"
    "net/http"
    "net/http/httptest"
    "strings"
    "sync"
    "testing"
)

func request(h http.Handler, method, path, body string) *httptest.ResponseRecorder {
    w := httptest.NewRecorder()
    h.ServeHTTP(w, httptest.NewRequest(method, path, strings.NewReader(body)))
    return w
}

func TestConcurrentCreates(t *testing.T) {
    h := routes(&Store{})
    const total = 32
    statuses := make(chan int, total)
    var wg sync.WaitGroup
    for i := 0; i < total; i++ {
        wg.Add(1)
        go func() {
            defer wg.Done()
            statuses <- request(h, "POST", "/tasks", `{"title":"review"}`).Code
        }()
    }
    wg.Wait()
    close(statuses)
    for status := range statuses {
        if status != http.StatusCreated {
            t.Fatalf("POST: got %d, want 201", status)
        }
    }
    w := request(h, "GET", "/tasks", "")
    var tasks []Task
    if w.Code != http.StatusOK {
        t.Fatalf("GET: got %d, want 200", w.Code)
    }
    if err := json.Unmarshal(w.Body.Bytes(), &tasks); err != nil {
        t.Fatal(err)
    }
    if len(tasks) != total {
        t.Fatalf("got %d tasks, want %d", len(tasks), total)
    }
    for i, task := range tasks {
        if task.ID != i+1 {
            t.Fatalf("index %d: got ID %d", i, task.ID)
        }
    }
}

func TestValidationAndCompletion(t *testing.T) {
    h := routes(&Store{})
    cases := []struct {
        method, path, body string
        want int
    }{
        {"POST", "/tasks", "{", 400},
        {"POST", "/tasks", `{"title":"   "}`, 400},
        {"POST", "/tasks", `{"title":"x","extra":1}`, 400},
        {"POST", "/tasks", `{"title":"x"} {}`, 400},
        {"POST", "/tasks", `{"title":"` + strings.Repeat("x", 5000) + `"}`, 413},
        {"PATCH", "/tasks/99/done", "", 404},
        {"POST", "/tasks", `{"title":"review"}`, 201},
        {"PATCH", "/tasks/1/done", "", 200},
        {"PATCH", "/tasks/1/done", "", 200},
    }
    for _, tc := range cases {
        w := request(h, tc.method, tc.path, tc.body)
        if w.Code != tc.want {
            t.Fatalf("%s %s: got %d, want %d", tc.method, tc.path, w.Code, tc.want)
        }
        if tc.method == "PATCH" && tc.want == 200 {
            var task Task
            if err := json.Unmarshal(w.Body.Bytes(), &task); err != nil {
                t.Fatal(err)
            }
            if task.ID != 1 || !task.Done {
                t.Fatalf("unexpected task: %+v", task)
            }
        }
    }
}
```

테스트는 두 개입니다.

1. **동시에 등록하기**: 요청 32개를 한꺼번에 보낸 뒤, 할 일이 정확히 32개인지, 번호가 1번부터 차례대로인지 확인합니다.
2. **잘못된 요청 보내기**: 깨진 JSON, 빈 제목, 너무 큰 본문, 없는 번호를 보내 약속한 답이 오는지 봅니다. 완료 처리를 두 번 해도 괜찮은지도 확인합니다.

```powershell
# 전체 테스트
go test -v ./...

# 지원되는 환경에서 데이터 레이스 검사
go test -race -count=10 ./...
```

`-race`는 여러 고루틴이 같은 데이터를 잠금 없이 건드리는지 찾아 줍니다.

> 연습: 완료한 일만 보여 주는 GET /tasks?done=true를 추가해 보세요. 목록을 먼저 복사하고, 고르는 일은 잠금 밖에서 합니다. done에 이상한 값이 오면 어떻게 답할지도 정해 보세요.

![Go 할 일 API 실습](posts/go/task-api-cover.png)
