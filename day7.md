# 7일차 강의 목표

    1.	이벤트 루프(Event Loop) 구조 이해 및 직접 구현
    2.	비동기 렌더링 — setTimeout, setInterval, Promise, async 함수 처리
    3.	브라우저 콘솔 구현 — JS 실행 결과를 캔버스에 시각적으로 출력
    4.	렌더 사이클 최적화 — DOM 변경 시 requestAnimationFrame 기반 리렌더

**1️⃣ 이론: 브라우저 이벤트 루프 구조**

```javascript
while (true) {
  handleMacroTasks(); // setTimeout, setInterval, I/O 등
  handleMicroTasks(); // Promise, queueMicrotask 등
  updateLayoutAndPaint();
}
```

구분 | 예시 | 타이밍

---

MacroTask |setTimeout, setInterval, fetch |
다음 루프 사이클 |

MicroTask |
Promise.then, queueMicrotask |
현재 루프 끝나기 전 |
RenderStep|
requestAnimationFrame |
다음 프레임 (약 16ms 마다) |

**2️⃣ 이벤트 루프 기본 구조**

```typescript
// packages/core/js/eventLoop.ts
type Task = () => void;

export class EventLoop {
  private macroQueue: Task[] = [];
  private microQueue: Task[] = [];
  private rafCallbacks: (() => void)[] = [];
  private running = false;

  postMacro(fn: Task) {
    this.macroQueue.push(fn);
    this.run();
  }
  postMicro(fn: Task) {
    this.microQueue.push(fn);
    this.run();
  }
  requestAnimationFrame(fn: Task) {
    this.rafCallbacks.push(fn);
  }

  private async run() {
    if (this.running) return;
    this.running = true;

    while (this.macroQueue.length || this.microQueue.length) {
      // 1. 매크로 태스크 실행
      const macro = this.macroQueue.shift();
      if (macro) macro();

      // 2. 마이크로 태스크 모두 처리
      while (this.microQueue.length) {
        const micro = this.microQueue.shift();
        micro && micro();
      }

      // 3. 다음 프레임 렌더 예약
      if (this.rafCallbacks.length) {
        const cbs = [...this.rafCallbacks];
        this.rafCallbacks.length = 0;
        await new Promise((r) => setTimeout(r, 16)); // 60fps
        cbs.forEach((cb) => cb());
      }
    }

    this.running = false;
  }
}
```

**3️⃣ JS 런타임 통합 (비동기 동작 지원)**

이제 Interpreter에 EventLoop를 주입해
setTimeout, Promise, requestAnimationFrame 등이 작동하도록 확장한다.

```ts
// packages/core/js/interpreter.ts
import { EventLoop } from "./eventLoop";

export class JSInterpreter {
  globalEnv: Record<string, any> = {};
  eventLoop: EventLoop;

  constructor(globalScope: Record<string, any> = {}, eventLoop?: EventLoop) {
    this.globalEnv = { ...globalScope };
    this.eventLoop = eventLoop ?? new EventLoop();
  }

  run(code: string) {
    const fn = new Function(...Object.keys(this.globalEnv), code);
    return fn(...Object.values(this.globalEnv));
  }

  setTimeout(fn: Function, ms: number) {
    this.eventLoop.postMacro(() => setTimeout(fn, ms));
  }

  queueMicrotask(fn: Function) {
    this.eventLoop.postMicro(fn);
  }

  requestAnimationFrame(fn: Function) {
    this.eventLoop.requestAnimationFrame(fn);
  }
}
```

**4️⃣ DOM 바인딩 확장 (비동기 + 이벤트)**

```ts
// packages/core/js/domBindings.ts
import { DOMNode } from "../layout/types";
import { EventLoop } from "./eventLoop";

export function createDOMBindings(
  root: DOMNode,
  reflow: () => void,
  eventLoop: EventLoop
) {
  const handlers: Record<string, ((e?: any) => void)[]> = {};

  return {
    document: {
      createElement(tag: string) {
        return {
          type: "element",
          name: tag,
          attrs: {},
          children: [],
          computedStyle: {},
        } as DOMNode;
      },

      createTextNode(text: string) {
        return { type: "text", text } as DOMNode;
      },

      appendChild(node: DOMNode) {
        root.children = root.children || [];
        root.children.push(node);
        reflow();
      },

      querySelector(selector: string) {
        const stack = [root];
        while (stack.length) {
          const n = stack.pop()!;
          if (n.attrs) {
            if (selector.startsWith("#") && n.attrs.id === selector.slice(1))
              return n;
            if (
              selector.startsWith(".") &&
              (n.attrs.class ?? "").split(" ").includes(selector.slice(1))
            )
              return n;
            if (n.name === selector) return n;
          }
          if (n.children) stack.push(...n.children);
        }
        return null;
      },

      addEventListener(id: string, event: string, fn: (e: any) => void) {
        const key = `${id}:${event}`;
        handlers[key] = handlers[key] || [];
        handlers[key].push(fn);
      },

      dispatchEvent(id: string, event: string) {
        const key = `${id}:${event}`;
        (handlers[key] || []).forEach((fn) => eventLoop.postMacro(() => fn()));
      },
    },

    console: {
      log: (...args: any[]) => {
        const msg = args
          .map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a)))
          .join(" ");
        const logNode: DOMNode = {
          type: "element",
          name: "div",
          computedStyle: { color: "#555", fontSize: "14px" },
          children: [{ type: "text", text: `[Log] ${msg}` }],
        };
        root.children?.push(logNode);
        reflow();
      },
    },
  };
}
```

**5️⃣ render.ts (최종 연결)**

```ts
import { EventLoop } from "./js/eventLoop";
import { JSInterpreter } from "./js/interpreter";
import { createDOMBindings } from "./js/domBindings";

export async function renderPage({
  htmlUrl,
  cssUrl,
  ctx,
  viewport,
  pixelRatio = 1,
}: any) {
  const [htmlText, cssText] = await Promise.all([
    fetch(htmlUrl).then((r) => r.text()),
    fetch(cssUrl).then((r) => r.text()),
  ]);

  const dom = parseHTML(htmlText);
  const cssRules = parseCSS(cssText);
  applyStyles(dom, cssRules);

  const reflow = () => {
    const layoutTree = layout(dom, viewport, ctx);
    paint(layoutTree, { ctx, pixelRatio });
  };

  const loop = new EventLoop();
  const interpreter = new JSInterpreter({}, loop);
  const bindings = createDOMBindings(dom, reflow, loop);
  interpreter.globalEnv = {
    ...bindings,
    setTimeout: interpreter.setTimeout.bind(interpreter),
  };

  reflow();
  const scripts = extractScripts(dom);
  scripts.forEach((code) => interpreter.run(code));

  // 프레임마다 렌더링 갱신
  function rafUpdate() {
    loop.requestAnimationFrame(() => {
      reflow();
      rafUpdate();
    });
  }
  rafUpdate();
}
```

**6️⃣ 데모 HTML**

```html
<html>
  <body>
    <div id="main">
      <h1>Event Loop Demo</h1>
      <button id="btn">Click Me</button>
      <script>
        console.log("Script start");

        setTimeout(() => console.log("Timeout 1 (macro task)"), 0);
        Promise.resolve().then(() => console.log("Microtask 1"));

        const btn = document.querySelector("#btn");
        document.addEventListener("btn", "click", () => {
          console.log("Button clicked!");
        });

        setTimeout(() => {
          console.log("Dispatching click event");
          document.dispatchEvent("btn", "click");
        }, 1000);

        console.log("Script end");
      </script>
    </div>
  </body>
</html>
```

**7️⃣ 실행 결과 흐름**

캔버스 출력 순서 (console.log DOM 표시)

```
[Log] Script start
[Log] Script end
[Log] Microtask 1
[Log] Timeout 1 (macro task)
[Log] Dispatching click event
[Log] Button clicked!
```

> Microtask가 MacroTask보다 먼저 실행되는 순서를 그대로 보여준다.
> 1초 후 클릭 이벤트가 발생하며 “Button clicked!”가 렌더링됨.
