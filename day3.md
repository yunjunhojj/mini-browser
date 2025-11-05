# 3일차 강의 목표

1. CSS 문법(선택자, 속성, 특이성)의 기본 구조 이해
2. CSS 토크나이저 & 파서 구현
3. DOM과 CSS 룰을 결합하여 ComputedStyle 계산
4. 간단한 HTML + CSS 렌더 예시까지 완성

⸻

## 이론: 브라우저의 HTML 파서 구조

**CSS 렌더링 파이프라인**

```
CSS 문자열
   ↓
[Tokenizer]   →  (Selector, Property, Value)
   ↓
[Parser]      →  RuleSet[]
   ↓
[StyleResolver] + DOM
   ↓
ComputedStyle (최종 스타일)
```

**토큰 예시**

```html
<div class="card">Hello <span>world</span></div>
```

**CSS 문법 예시**

```css
div {
  color: red;
  background: yellow;
}

#main {
  font-size: 16px;
}

.card > span {
  display: inline-block;
}
```

**→ 파싱 결과 (개념적 표현)**

```json
[
  {
    "selectors": ["div"],
    "declarations": { "color": "red", "background": "yellow" }
  },
  {
    "selectors": ["#main"],
    "declarations": { "font-size": "16px" }
  },
  {
    "selectors": [".card > span"],
    "declarations": { "display": "inline-block" }
  }
]
```

실습

1. CSS 토크나이저 & 파서 구현 -> lexer.ts, parser.ts
2. CLI로 css 파서 실행 -> npx tsx packages/apps/cli/day3.ts

---

추가 사항

1. 속성 없는 태그(<br> 등) 도 정확히 처리되게 수정
2. HTML 중 중첩이 잘못된 경우 (<div><p></div></p>) 자동 복구 로직을 추가
3. DOM 노드를 시각화하여 트리 형태로 출력하는 CLI 도구(--tree) 옵션을 만들어보기

---

1. 선택자 우선순위를 계산하는 특이성 시스템을 구현해보기
   • 예: #id > .class > tag
2. CSS 속성 병합 시, 같은 속성이 여러 룰에 있을 경우 가장 특이성이 높은 룰을 우선 적용하도록 수정.
3. <link rel="stylesheet" href="style.css">를 읽어오는 로직 추가 (fetcher 재활용).
