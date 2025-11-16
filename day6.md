# 6일차 강의 목표

    1.	간단한 JS 인터프리터(표현식 + 문 + 함수 호출) 구현
    2.	<script> 태그 내 JS 코드 실행
    3.	JS에서 DOM 조작(document.createElement, appendChild) 가능하게 만들기
    4.	이벤트 루프(setTimeout, click 이벤트) 기초 구현

⸻

**1️⃣ 이론: JS 엔진과 DOM 런타임 관계**

브라우저 내부 구성도

```
HTML Parser → DOM Tree
CSS Parser  → Style Rules
JS Engine   ↔ DOM API (Bindings)
                 ↕
             Layout / Paint
```

    •	JS는 DOM에 접근해 엘리먼트를 변경하거나 이벤트를 등록할 수 있음
    •	브라우저는 변경사항이 생기면 reflow(레이아웃 재계산) → repaint(재렌더)

**2️⃣ JS 실행기(Interpreter) 최소 버전**

> 목표: JS 코드를 “직접 실행”하는 최소 기능 인터프리터

지원 문법
• 변수 선언 (let, const)
• 수식 (+, -, \*, /)
• 비교 (===, <, >)
• 함수 호출 (alert, console.log)
• if, while, for (간단)
• function 선언 및 호출

```typescript
// packages/core/js/interpreter.ts
export class JSInterpreter {
  globalEnv: Record<string, any> = {};

  constructor(globalScope: Record<string, any> = {}) {
    this.globalEnv = { ...globalScope };
  }

  run(code: string) {
    // 매우 단순한 eval 래퍼 (실제 구현 시 AST 파싱 필요)
    // 교육용이므로 안전 sandbox가 아닌 컨트롤된 eval을 사용
    const fn = new Function(...Object.keys(this.globalEnv), code);
    return fn(...Object.values(this.globalEnv));
  }
}
```

**3️⃣ DOM 바인딩 객체**

실제 구현은 `packages/core/runtime/dom_bindings.ts`에 있으며 JS 코드가 DOM을 조작할 때 사용할 수 있는 “가짜 DOM API”와 이벤트 시스템을 제공합니다.  
핵심 기능:

- `document.createElement`, `createTextNode`, `appendChild`, `querySelector`
- `addEventListener`/`triggerEvent`를 통한 이벤트 등록 및 발생
- `alert`, `console`, `setTimeout`과 같은 기본 런타임 제공
- 재렌더가 발생하더라도 이벤트를 유지하기 위한 `__id` 기반 핸들러 저장

```typescript
// packages/core/runtime/dom_bindings.ts
import type { DOMNode } from "../layout/types.js";
import { generateNodeId } from "./node_ids.js";

export const eventHandlersById = new Map<number, Map<string, Function[]>>();

export function createDOMBindings(root: DOMNode, reflow: () => void) {
  function createElementWithEvents(tag: string) {
    const element = {
      type: "element" as const,
      name: tag,
      attrs: {},
      children: [] as DOMNode[],
      computedStyle: {},
      __id: generateNodeId(),
      set text(value: string) {
        this.children = [
          {
            type: "text",
            text: String(value),
            __id: generateNodeId(),
          } as DOMNode,
        ];
      },
      addEventListener: (eventType: string, handler: Function) => {
        addEventListenerToNode(element as DOMNode, eventType, handler);
      },
    };
    return element as DOMNode;
  }

  return {
    document: {
      createElement: createElementWithEvents,
      createTextNode: (text: string): DOMNode => ({
        type: "text",
        text,
        __id: generateNodeId(),
      }),
      appendChild: (node: DOMNode) => {
        root.children = root.children || [];
        root.children.push(node);
        reflow();
      },
      querySelector: (selector: string): DOMNode | null => {
        const stack: DOMNode[] = [root];
        while (stack.length > 0) {
          const node = stack.pop()!;
          if (node.attrs) {
            // #id / .class / tag 선택자 지원
            // ... (중략) ...
          }
          if (node.children) stack.push(...node.children);
        }
        return null;
      },
    },
    console,
    alert: (msg: any) => {
      const alertNode: DOMNode = {
        type: "element",
        name: "div",
        computedStyle: {
          background: "#ffeeba",
          borderWidth: "1px",
          borderColor: "#ffc107",
          borderStyle: "solid",
          padding: "10px",
          color: "#856404",
        },
        __id: generateNodeId(),
        children: [
          {
            type: "text",
            text: `Alert: ${String(msg)}`,
            __id: generateNodeId(),
          },
        ],
      };
      root.children = root.children || [];
      root.children.push(alertNode);
      reflow();
    },
    setTimeout: (fn: Function, ms: number) => {
      return setTimeout(() => {
        try {
          fn();
        } catch (err) {
          console.error("setTimeout callback error:", err);
        }
      }, ms);
    },
  };
}
```

> ⚠️ `querySelector`·`addEventListener` 구현부는 길어 일부만 발췌했습니다. 실제 파일에는 이벤트 저장을 위한 `eventHandlers`/`eventHandlersById`, `triggerEvent` 로직이 모두 포함되어 있습니다.

**4️⃣ 통합: <script> 실행**

```typescript
// packages/core/render.ts (요약)
import { parseHTML } from "./html/parser.js";
import { parseCSS } from "./css/lexer.js";
import { applyStyles } from "./style/resolver.js";
import { layout } from "./layout/engine.js";
import { paint } from "./paint/painter.js";
import { JSInterpreter } from "./js/interpreter.js";
import { createDOMBindings } from "./runtime/dom_bindings.js";
import { generateNodeId, setNextNodeId } from "./runtime/node_ids.js";

export async function renderPage({
  htmlUrl,
  cssUrl,
  ctx,
  viewport,
  pixelRatio = 1,
}) {
  const [htmlText, cssText] = await Promise.all([
    loadHTML(htmlUrl),
    loadCSS(cssUrl),
  ]);
  const parsed = parseHTML(htmlText);

  // Parser 트리를 DOMNode 트리로 변환하면서 __id 부여
  setNextNodeId(1);
  const dom = convertToDOMNode(parsed);
  const cssRules = parseCSS(cssText);
  applyStyles(dom, cssRules);

  let layoutTree: LayoutBox | null = null;
  const reflow = () => {
    applyStyles(dom, cssRules);
    layoutTree = layout(dom, viewport, ctx);
    paint(layoutTree, { ctx, pixelRatio });
  };

  // <script> 실행
  const scripts = extractScripts(parsed);
  const interpreter = new JSInterpreter(createDOMBindings(dom, reflow));
  scripts.forEach((code) => interpreter.run(code));

  reflow();

  // (이후 handleClick 등 이벤트 처리 로직이 이어짐)
}
```

`convertToDOMNode`는 Parser의 `Node`에 없던 `computedStyle`, `__id` 등을 덧붙여 레이아웃 엔진과 런타임이 공유할 수 있는 구조를 만들어 줍니다. 이 덕분에 JS가 새 노드를 추가하면 같은 객체가 그대로 레이아웃/페인트 단계로 흐르게 됩니다.

**5️⃣ 데모 파일**

```html
<!-- apps/gui/demo.html -->
<html>
  <body>
    <div id="main" class="card">
      <h1>Hello JS!</h1>
      <button id="btn">Click Me</button>
      <script>
        const main = document.querySelector("#main");
        const note = document.createElement("p");
        note.text = "JavaScript can modify the DOM!";
        document.appendChild(note);

        const btn = document.querySelector("#btn");
        btn?.addEventListener("click", () => {
          alert("Button clicked!");
        });

        // Simulated button click action
        setTimeout(() => {
          alert("This is an alert created by JS!");
        }, 2000);
      </script>
    </div>
  </body>
</html>
```

**6️⃣ 실행 결과**

- `pnpm --filter apps/gui dev`로 Vite 개발 서버 실행
- 페이지 로딩 직후 JS가 `<p>`를 생성해 DOM에 추가 → 캔버스에 바로 렌더링
- 버튼 클릭 시 JS에서 등록한 `click` 핸들러가 호출되어 Alert 박스가 추가로 그림
- 2초 뒤 `setTimeout`으로 생성된 노란 Alert 박스가 자동 렌더링

즉, **JS → DOM 조작 → reflow/repaint → Canvas** 흐름이 완전히 연결되었음을 확인할 수 있습니다.
