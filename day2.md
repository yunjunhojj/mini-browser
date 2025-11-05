# 2일차 강의 목표

1. HTML 토큰화(Tokenization) 개념과 브라우저의 파서 구조 이해
2. Tokenizer + Parser 모듈 직접 구현
3. DOM 트리를 콘솔에서 출력하여 결과 확인
4. 간단한 테스트 페이지 렌더 파이프라인 초안 완성

⸻

## 이론: 브라우저의 HTML 파서 구조

**전체 파이프라인 요약**

```
HTML 문자열
   ↓
[Lexer / Tokenizer] → 토큰 (StartTag, EndTag, Text)
   ↓
[Parser] → 트리 구조 (DOM)
   ↓
[Style 단계로 전달]
```

**토큰 예시**

```html
<div class="card">Hello <span>world</span></div>
```

**파싱 결과**

```json
[
  { "type": "StartTag", "name": "div", "attrs": { "class": "card" } },
  { "type": "Text", "value": "Hello " },
  { "type": "StartTag", "name": "span", "attrs": {} },
  { "type": "Text", "value": "world" },
  { "type": "EndTag", "name": "span" },
  { "type": "EndTag", "name": "div" }
]
```

실습

1. HTML 토크나이저 만들기 -> lexer.ts
2. DOM 트리 생성기 만들기 -> parser.ts
3. CLI로 DOM 파서 실행 -> npx tsx packages/apps/cli/day2.ts

---

추가 사항

1. 속성 없는 태그(<br> 등) 도 정확히 처리되게 수정
2. HTML 중 중첩이 잘못된 경우 (<div><p></div></p>) 자동 복구 로직을 추가
3. DOM 노드를 시각화하여 트리 형태로 출력하는 CLI 도구(--tree) 옵션을 만들어보기
