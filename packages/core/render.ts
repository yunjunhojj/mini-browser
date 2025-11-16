// packages/core/render.ts
import { parseHTML, type Node } from "./html/parser.js";
import { parseCSS } from "./css/lexer.js";
import { applyStyles } from "./style/resolver.js";
import { layout } from "./layout/engine.js";
import { paint } from "./paint/painter.js";
import { loadHTML, loadCSS } from "./utils/loadResources.js";
import type { DOMNode, ComputedStyle } from "./layout/types.js";
import { JSInterpreter } from "./js/interpreter.js";
import { createDOMBindings, triggerEvent } from "./runtime/dom_bindings.js";
import type { LayoutBox } from "./layout/types.js";
import { generateNodeId, setNextNodeId } from "./runtime/node_ids.js";
import { EventLoop } from "./js/eventLoop.js";

export async function renderPage({
  htmlUrl,
  cssUrl,
  ctx,
  viewport,
  pixelRatio = 1,
}: {
  htmlUrl: string;
  cssUrl: string;
  ctx: CanvasRenderingContext2D;
  viewport: { w: number; h: number };
  pixelRatio?: number;
}): Promise<{ handleClick: (x: number, y: number) => void }> {
  const [htmlText, cssText] = await Promise.all([
    loadHTML(htmlUrl),
    loadCSS(cssUrl),
  ]);
  const dom = parseHTML(htmlText);
  const cssRules = parseCSS(cssText);
  console.log("📋 Parsed CSS rules:", cssRules.length, "rules");

  // convert parser tree to DOMNode tree with stable ids
  setNextNodeId(1);
  const domNode = convertToDOMNode(dom);

  const eventLoop = new EventLoop();
  let layoutTree: LayoutBox | null = null;
  let reflowPending = false;

  const performReflow = () => {
    applyStyles(domNode, cssRules);
    layoutTree = layout(domNode, viewport, ctx);
    paint(layoutTree, { ctx, pixelRatio });
  };

  const scheduleReflow = () => {
    if (reflowPending) return;
    reflowPending = true;
    eventLoop.requestAnimationFrame(() => {
      reflowPending = false;
      performReflow();
    });
  };

  const bindings = createDOMBindings(domNode, scheduleReflow, eventLoop);
  const interpreter = new JSInterpreter(bindings, eventLoop);
  interpreter.updateGlobals({
    setTimeout: (fn: Function, ms = 0) => interpreter.setTimeout(fn, ms),
    clearTimeout: (id: number) => interpreter.clearTimeout(id),
    setInterval: (fn: Function, ms = 0) => interpreter.setInterval(fn, ms),
    clearInterval: (id: number) => interpreter.clearInterval(id),
    queueMicrotask: (fn: Function) => interpreter.queueMicrotask(fn),
    requestAnimationFrame: (fn: Function) =>
      interpreter.requestAnimationFrame(fn),
  });

  // script 태그 추출 및 실행
  const scripts = extractScripts(domNode);
  for (const code of scripts) {
    try {
      interpreter.run(code);
    } catch (error) {
      console.error("Script execution error:", error);
    }
  }

  // 최초 렌더
  performReflow();

  // 클릭 이벤트 처리 함수 반환
  return {
    handleClick: (x: number, y: number) => {
      console.log("🖱️ Click detected at:", x, y);
      if (!layoutTree) {
        console.log("❌ No layout tree");
        return;
      }

      // 클릭 위치에서 레이아웃 박스 찾기
      const clickedBox = findBoxAtPosition(layoutTree, x, y);
      console.log("📦 Clicked box:", clickedBox);
      if (clickedBox) {
        // LayoutBox의 nodeId로 DOMNode 찾기
        let clickedNode = findNodeById(domNode, clickedBox.nodeId);
        console.log("🔍 Found node:", clickedNode);
        if (clickedNode) {
          // 텍스트 노드인 경우, 부모 요소를 찾아서 이벤트 트리거
          if (clickedNode.type === "text") {
            const parentElement = findParentElement(domNode, clickedNode);
            if (parentElement && parentElement.type === "element") {
              clickedNode = parentElement;
            }
          }
          // 요소 노드인 경우에만 이벤트 트리거
          if (clickedNode.type === "element" && clickedNode.__id) {
            // __id로 다시 찾아서 이벤트 핸들러가 등록된 같은 객체 사용
            const nodeWithHandlers = findNodeById(domNode, clickedNode.__id);
            console.log("🔍 Node with handlers:", nodeWithHandlers);
            console.log("🔍 Same object?", clickedNode === nodeWithHandlers);
            if (nodeWithHandlers && nodeWithHandlers.type === "element") {
              triggerEvent(nodeWithHandlers, "click", {
                type: "click",
                target: nodeWithHandlers,
              });
            }
          }
        }
      } else {
        console.log("❌ No box found at click position");
      }
    },
  };
}

// 클릭 위치에서 레이아웃 박스 찾기
function findBoxAtPosition(
  box: LayoutBox,
  x: number,
  y: number
): LayoutBox | null {
  // 자식부터 확인 (더 위에 있는 요소 우선)
  for (let i = box.children.length - 1; i >= 0; i--) {
    const child = box.children[i];
    if (child) {
      const found = findBoxAtPosition(child, x, y);
      if (found) return found;
    }
  }

  // 현재 박스가 클릭 위치를 포함하는지 확인
  if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
    return box;
  }

  return null;
}

// nodeId로 DOMNode 찾기
function findNodeById(node: DOMNode, nodeId: number): DOMNode | null {
  if (node.__id === nodeId) {
    return node;
  }
  if (node.children) {
    for (const child of node.children) {
      const found = findNodeById(child, nodeId);
      if (found) return found;
    }
  }
  return null;
}

// 텍스트 노드의 부모 요소 찾기
function findParentElement(root: DOMNode, targetNode: DOMNode): DOMNode | null {
  function findParent(
    node: DOMNode,
    parent: DOMNode | null = null
  ): DOMNode | null {
    if (node === targetNode) {
      return parent;
    }
    if (node.children) {
      for (const child of node.children) {
        const found = findParent(child, node);
        if (found) return found;
      }
    }
    return null;
  }
  return findParent(root);
}

function convertToDOMNode(
  node: Node & { computedStyle?: Record<string, string>; __id?: number }
): DOMNode {
  const computedStyle = node.computedStyle
    ? convertComputedStyle(node.computedStyle)
    : undefined;

  if (node.__id === undefined) {
    node.__id = generateNodeId();
  }

  const result: DOMNode = {
    type: node.type,
    ...(node.name && { name: node.name }),
    ...(node.attrs && { attrs: node.attrs }),
    ...(node.children && {
      children: node.children.map((c) =>
        convertToDOMNode(
          c as Node & {
            computedStyle?: Record<string, string>;
            __id?: number;
          }
        )
      ),
    }),
    ...(node.text && { text: node.text }),
    ...(computedStyle && { computedStyle }),
    __id: node.__id,
  };
  return result;
}

// Record<string, string>을 ComputedStyle로 변환
function convertComputedStyle(style: Record<string, string>): ComputedStyle {
  // 모든 속성을 ComputedStyle 타입으로 변환
  // 타입 캐스팅은 타입 체크를 우회하지만, 런타임에서는 모든 속성이 유지됨
  const result: any = {};
  for (const [key, value] of Object.entries(style)) {
    result[key] = value;
  }
  return result as ComputedStyle;
}

// HTML에서 <script> 태그의 내용을 추출
function extractScripts(dom: DOMNode): string[] {
  const codes: string[] = [];
  const stack: DOMNode[] = [dom];

  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.type === "element" && node.name === "script" && node.children) {
      // script 태그 내부의 텍스트 노드들을 합침
      const scriptText = node.children
        .filter((child) => child.type === "text" && child.text)
        .map((child) => child.text)
        .join("\n");
      if (scriptText.trim()) {
        codes.push(scriptText);
      }
    }
    if (node.children) {
      stack.push(...node.children);
    }
  }

  return codes;
}
