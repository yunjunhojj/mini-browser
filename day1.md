# 1일차 강의 목표

1. 브라우저의 렌더링 파이프라인을 이해한다.
2. HTTP 요청으로 HTML 문서를 가져오는 과정을 코드로 직접 구현한다.
3. 프로젝트 기본 구조(core, cli, gui)를 세팅한다.
4. HTML 문자열을 받아와 파일로 저장하는 간단한 CLI를 완성한다.

⸻

## 이론: 브라우저의 전체 구조

**렌더링 파이프라인 개요**

```
[사용자 입력(URL)]
   ↓
[네트워크 계층]   ← HTTP/HTTPS 요청, 응답
   ↓
[HTML 파서]       ← 토큰화 → DOM 트리 생성
   ↓
[CSS 파서 + 스타일 계산]
   ↓
[레이아웃 계산]   ← 각 노드의 위치/크기 결정
   ↓
[페인팅/컴포지팅]
   ↓
[사용자 인터랙션 처리 (JS 엔진, 이벤트루프)]
```

> 핵심 포인트: 실제 브라우저는 수천 개의 모듈로 이루어져 있지만, 우리는 이 흐름을 ‘직선형 파이프라인’으로 단순화해서 하나씩 구현할 예정이에요.

```bash
mkdir minibrowser
cd minibrowser
npm init -y
npm i typescript ts-node @types/node
npx tsc --init
```

```
minibrowser/
  ├─ packages/
  │   ├─ core/
  │   │   └─ net/
  │   │       └─ fetcher.ts
  │   └─ cli/
  │       └─ index.ts
  ├─ fixtures/
  │   └─ sample.html
  └─ tsconfig.json
```

실습 : 네트워크 단계 구현

1. fetcher.ts 구현
2. 테스트를 위한 cli/index.ts
3. npx tsx packages/apps/cli/index.ts https://example.com 로 실행
   -> 결과: ✅ HTML saved to /minibrowser/fixtures/sample.html

---

더 고민해보기

1. fetcher.ts를 개선해서 리다이렉트(3xx) 응답도 처리
2. 응답 헤더 중 Content-Type이 text/html이 아닐 경우 에러를 던지도록 수정
3. CLI 실행 시 --output 옵션으로 저장 경로를 커스터마이징할 수 있게 추가
