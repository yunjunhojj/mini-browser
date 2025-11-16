# 9일차 강의 목표

1. Canvas 렌더링에서 실제 DOM 렌더링으로 전환
2. 네이티브 브라우저 엔진을 활용한 레이아웃/페인팅
3. 실제 DOM API와 JS 인터프리터 연결
4. 텍스트 선택, 링크 클릭 등 네이티브 기능 활성화

---

## 1️⃣ 이론: Canvas vs. Real DOM

### Canvas 렌더링 방식 (Day 1~8)

```
HTML/CSS 파싱
    ↓
스타일 계산
    ↓
레이아웃 엔진 (수동 계산)
    ↓
Canvas에 픽셀 단위로 그리기
```

**장점**: 브라우저 엔진 동작 원리를 깊게 이해  
**단점**: 
- 텍스트 선택 불가
- 링크 클릭 불가
- 개발자 도구로 요소 검사 어려움
- CSS 애니메이션/transition 동작 안 함
- 접근성(a11y) 기능 없음

### Real DOM 렌더링 방식 (Day 9)

```
HTML/CSS 파싱
    ↓
스타일 계산
    ↓
실제 DOM 요소 생성 (createElement)
    ↓
브라우저 엔진이 자동으로 레이아웃/페인팅
```

**장점**: 
- ✅ 모든 네이티브 브라우저 기능 사용 가능
- ✅ CSS 애니메이션, transition 동작
- ✅ 텍스트 선택, 복사 가능
- ✅ 개발자 도구로 요소 검사 가능
- ✅ 접근성 기능 활성화

**단점**: 
- 브라우저 내부 동작을 직접 구현하지 않음 (학습 목적으로는 단점)

---

## 2️⃣ 구현: renderDOM.ts

기존 `render.ts`는 Canvas에 그리는 방식이었다면, `renderDOM.ts`는 실제 HTML 요소를 생성합니다.

### 전체 파이프라인

```typescript
// packages/core/renderDOM.ts
import { parseHTML } from "./html/parser.js";
import { parseCSS } from "./css/lexer.js";
import { applyStyles } from "./style/resolver.js";
import { loadHTML, loadCSS } from "./utils/loadResources.js";
import type { DOMNode, ComputedStyle } from "./layout/types.js";
import { setNextNodeId, generateNodeId } from "./runtime/node_ids.js";
import { JSInterpreter } from "./js/interpreter.js";
import { EventLoop } from "./js/eventLoop.js";

export async function renderPageToDOM({
  htmlUrl,
  cssUrl,
  container,
}: {
  htmlUrl: string;
  cssUrl: string;
  container: HTMLElement;
}): Promise<void> {
  // 1. HTML/CSS 로드
  const [htmlText, cssText] = await Promise.all([
    loadHTML(htmlUrl),
    loadCSS(cssUrl),
  ]);

  // 2. 파싱
  const dom = parseHTML(htmlText);
  const cssRules = parseCSS(cssText);
  console.log("📋 Parsed CSS rules:", cssRules.length, "rules");

  // 3. DOMNode 트리로 변환 (ID 할당)
  setNextNodeId(1);
  const domNodeTree = convertToDOMNode(dom);

  // 4. 스타일 적용
  applyStyles(domNodeTree, cssRules);

  // 5. 컨테이너 초기화
  container.innerHTML = "";

  // 6. 실제 DOM 생성 및 추가
  const realDOM = createRealDOM(domNodeTree, container);
  if (realDOM) {
    container.appendChild(realDOM);
  }

  // 7. JS 인터프리터 실행
  const eventLoop = new EventLoop();
  const bindings = createSimpleDOMBindings(container, domNodeTree);
  const interpreter = new JSInterpreter(bindings, eventLoop);

  // 타이머 및 비동기 API 연결
  interpreter.updateGlobals({
    setTimeout: (fn: Function, ms = 0) => interpreter.setTimeout(fn, ms),
    clearTimeout: (id: number) => interpreter.clearTimeout(id),
    setInterval: (fn: Function, ms = 0) => interpreter.setInterval(fn, ms),
    clearInterval: (id: number) => interpreter.clearInterval(id),
    queueMicrotask: (fn: Function) => interpreter.queueMicrotask(fn),
    requestAnimationFrame: (fn: Function) =>
      interpreter.requestAnimationFrame(fn),
  });

  // 8. script 태그 추출 및 실행
  const scripts = extractScripts(domNodeTree);
  for (const code of scripts) {
    try {
      interpreter.run(code);
    } catch (error) {
      console.error("Script execution error:", error);
    }
  }

  console.log("✅ DOM rendering complete");
}
```

---

## 3️⃣ 핵심: 실제 DOM 생성 함수

### createRealDOM: DOMNode → HTMLElement

```typescript
function createRealDOM(
  node: DOMNode,
  rootContainer: HTMLElement
): HTMLElement | Text | null {
  // 텍스트 노드 처리
  if (node.type === "text") {
    return document.createTextNode(node.text || "");
  }

  // 요소 노드 처리
  if (node.type === "element") {
    // script 태그는 이미 인터프리터가 실행했으므로 DOM에 추가하지 않음
    if (node.name === "script") {
      return null;
    }

    // 실제 HTML 요소 생성
    const element = document.createElement(node.name || "div");

    // 속성 적용
    for (const attr in node.attrs) {
      element.setAttribute(attr, node.attrs[attr]);
    }

    // 계산된 스타일 적용
    if (node.computedStyle) {
      applyStylesToElement(element, node.computedStyle);
    }

    // 자식 요소 재귀적으로 생성
    if (node.children) {
      for (const child of node.children) {
        const childElement = createRealDOM(child, rootContainer);
        if (childElement) {
          element.appendChild(childElement);
        }
      }
    }

    return element;
  }

  return null;
}
```

### applyStylesToElement: ComputedStyle → HTMLElement.style

```typescript
function applyStylesToElement(element: HTMLElement, style: ComputedStyle) {
  for (const key in style) {
    const value = style[key as keyof ComputedStyle];
    if (value !== undefined) {
      // camelCase 속성을 그대로 사용 (fontSize, marginTop 등)
      (element.style as any)[key] = value;
    }
  }
}
```

---

## 4️⃣ JS 인터프리터와 실제 DOM API 연결

기존에는 가짜 DOM API(`createDOMBindings`)를 만들었지만, 이제는 **실제 브라우저 API**를 그대로 사용합니다.

```typescript
function createSimpleDOMBindings(
  root: HTMLElement,
  domNode: DOMNode
): Record<string, any> {
  return {
    document: {
      // 실제 브라우저 API 사용
      createElement: (tag: string) => document.createElement(tag),
      createTextNode: (text: string) => document.createTextNode(text),
      appendChild: (node: any) => {
        root.appendChild(node);
      },
      querySelector: (selector: string) => root.querySelector(selector),
      querySelectorAll: (selector: string) => root.querySelectorAll(selector),
      getElementById: (id: string) => document.getElementById(id),
      addEventListener: (event: string, handler: Function) => {
        root.addEventListener(event, handler as EventListener);
      },
      removeEventListener: (event: string, handler: Function) => {
        root.removeEventListener(event, handler as EventListener);
      },
    },
    console: console, // 실제 브라우저 콘솔 사용
    alert: (msg: any) => {
      // 커스텀 alert UI (실제 alert() 대신 DOM 요소로 표시)
      const alertDiv = document.createElement("div");
      alertDiv.textContent = `Alert: ${String(msg)}`;
      alertDiv.style.cssText = `
        background: #ffeeba;
        border: 1px solid #ffc107;
        padding: 10px;
        color: #856404;
        margin: 10px 0;
      `;
      root.appendChild(alertDiv);
    },
    setTimeout: (fn: Function, ms: number) => setTimeout(fn, ms),
    setInterval: (fn: Function, ms: number) => setInterval(fn, ms),
    clearTimeout: (id: number) => clearTimeout(id),
    clearInterval: (id: number) => clearInterval(id),
  };
}
```

---

## 5️⃣ GUI 앱 진입점 변경

### main.ts (수정)

```typescript
// packages/apps/gui/main.ts
import { renderPageToDOM } from "../../core/renderDOM.js";

async function main() {
  const container = document.getElementById("screen") as HTMLDivElement;

  // Canvas 대신 실제 DOM 렌더링
  await renderPageToDOM({
    htmlUrl: "/demo.html",
    cssUrl: "/demo.css",
    container,
  });

  console.log("✅ Mini Browser - DOM 모드로 렌더링 완료");
}

main().catch((err) => {
  console.error("Render error:", err);
});
```

### index.html (수정)

```html
<!-- packages/apps/gui/index.html -->
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Mini Browser - Real DOM Mode</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" href="data:," />
    <style>
      html, body { 
        margin: 0; 
        height: 100%; 
        background: #f0f2f5; 
      }
      #screen {
        display: block;
        margin: 20px auto;
        background: white;
        max-width: 900px;
        min-height: 600px;
        padding: 20px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      }
    </style>
  </head>
  <body>
    <!-- Canvas → Div 컨테이너로 변경 -->
    <div id="screen"></div>
    <script type="module" src="/main.ts"></script>
  </body>
</html>
```

---

## 6️⃣ 데모 HTML 변경

이제 실제 DOM API를 사용하므로, **표준 JavaScript 코드**를 그대로 작성할 수 있습니다.

```html
<!-- packages/apps/gui/demo.html -->
<html>
  <body>
    <div id="main" class="card">
      <h1>Real DOM Demo</h1>
      <button id="btn">Click Me</button>
      <script>
        console.log("Script start");

        setTimeout(() => console.log("Timeout 1 (macro task)"), 0);
        Promise.resolve().then(() => console.log("Microtask 1"));

        // DOM에 요소 추가 (실제 브라우저 API)
        const note = document.createElement("p");
        note.textContent = "JavaScript can modify the DOM!";
        note.style.color = "#555";
        note.style.marginTop = "10px";
        document.appendChild(note);

        // 버튼 클릭 이벤트 (표준 방식)
        const btn = document.querySelector("#btn");
        if (btn) {
          btn.addEventListener("click", () => {
            console.log("Button clicked!");
            alert("Button was clicked!");
          });
        }

        // 2초 후 자동 alert
        setTimeout(() => {
          alert("This is an alert created by JS!");
        }, 2000);

        console.log("Script end");
      </script>
    </div>
  </body>
</html>
```

---

## 7️⃣ 테스트

```bash
yarn dev
```

### 확인 사항

✅ **브라우저에서 실제 DOM 렌더링 확인**
- 텍스트 선택 가능
- 버튼 클릭 시 alert 표시
- 2초 후 자동 alert 표시

✅ **개발자 도구로 요소 검사**
- `#screen > html > body > div#main` 구조 확인
- 스타일이 `style` 속성으로 적용된 것 확인
- 콘솔에 JavaScript 실행 로그 출력

✅ **CSS 스타일 적용 확인**
- `demo.css`의 스타일이 실제 DOM에 적용됨
- `background`, `border`, `padding` 등 정상 동작

✅ **JavaScript 동작 확인**
```
Script start
Microtask 1
Script end
Timeout 1 (macro task)
[2초 후] Alert 박스 표시
Button clicked! (버튼 클릭 시)
```

---

## 8️⃣ Canvas vs. Real DOM 비교 정리

| 기능 | Canvas 모드 (Day 1~8) | Real DOM 모드 (Day 9) |
|------|----------------------|---------------------|
| **렌더링 방식** | 수동 레이아웃 + Canvas 그리기 | 브라우저 엔진 자동 처리 |
| **텍스트 선택** | ❌ 불가능 | ✅ 가능 |
| **링크 클릭** | ❌ 불가능 | ✅ 가능 |
| **개발자 도구** | ❌ Canvas만 보임 | ✅ 요소 검사 가능 |
| **CSS 애니메이션** | ❌ 동작 안 함 | ✅ 자동 동작 |
| **접근성(a11y)** | ❌ 없음 | ✅ 자동 지원 |
| **학습 목적** | ✅ 브라우저 내부 원리 이해 | ⚠️ 브라우저에 위임 |
| **실용성** | ⚠️ 제한적 | ✅ 실제 웹 앱과 동일 |

---

## 9️⃣ 다음 단계 (Optional)

### A. 하이브리드 모드 구현

```typescript
// main.ts에서 모드 선택
const mode = "dom"; // 또는 "canvas"

if (mode === "canvas") {
  await renderPage({ htmlUrl, cssUrl, ctx, viewport });
} else {
  await renderPageToDOM({ htmlUrl, cssUrl, container });
}
```

### B. Canvas 모드에서 텍스트 선택 구현

- Canvas 위에 투명한 `<div>`를 겹쳐서 텍스트 선택 가능하게 구현
- 클릭 이벤트를 Canvas 좌표에서 DOM 노드로 매핑 (Day 6 방식 활용)

### C. 실제 웹사이트 렌더링

```typescript
await renderPageToDOM({
  htmlUrl: "https://example.com",
  cssUrl: "https://example.com/style.css",
  container,
});
```

> CORS 문제로 외부 사이트는 직접 로드 불가능.  
> 프록시 서버 또는 Electron의 `webRequest` API를 활용해야 함.

---

## 🎯 핵심 요약

1. **Canvas 렌더링 (Day 1~8)**: 브라우저 엔진을 직접 구현하여 동작 원리 학습
2. **Real DOM 렌더링 (Day 9)**: 실제 브라우저 엔진을 활용하여 실용적인 웹 앱 구현
3. **renderDOM.ts**: `DOMNode` → `HTMLElement` 변환 로직
4. **JS 인터프리터 연결**: 실제 `document`, `console` API 사용
5. **네이티브 기능**: 텍스트 선택, 링크 클릭, CSS 애니메이션 모두 동작

이제 미니 브라우저는 **학습용 도구(Canvas 모드)**와 **실용적인 렌더러(DOM 모드)** 두 가지 모드를 모두 지원합니다! 🎉

