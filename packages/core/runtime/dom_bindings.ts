// packages/core/runtime/dom_bindings.ts
import type { DOMNode } from "../layout/types.js";
import { generateNodeId } from "./node_ids.js";
import { EventLoop } from "../js/eventLoop.js";

// 이벤트 핸들러 저장소 (객체 참조 기반)
export const eventHandlers = new WeakMap<DOMNode, Map<string, Function[]>>();

// 이벤트 핸들러 저장소 (__id 기반, reflow 후에도 유지)
export const eventHandlersById = new Map<number, Map<string, Function[]>>();

// 이벤트 핸들러 실행 함수
export function triggerEvent(node: DOMNode, eventType: string, event?: any): void {
  console.log("🎪 triggerEvent called for:", eventType, "on node:", node, "with __id:", node.__id);
  
  // 먼저 객체 참조로 찾기
  let handlers = eventHandlers.get(node);
  
  // __id가 있으면 __id로도 찾기
  if (!handlers && node.__id !== undefined) {
    handlers = eventHandlersById.get(node.__id);
    console.log("📋 Found handlers by __id:", node.__id);
  }
  
  console.log("📋 Handlers map:", handlers);
  if (handlers) {
    const eventHandlersList = handlers.get(eventType);
    console.log("📜 Event handlers list:", eventHandlersList);
    if (eventHandlersList) {
      console.log(`✅ Executing ${eventHandlersList.length} handler(s)`);
      for (const handler of eventHandlersList) {
        try {
          handler(event);
        } catch (error) {
          console.error("Event handler error:", error);
        }
      }
    } else {
      console.log("❌ No handlers for event type:", eventType);
    }
  } else {
    console.log("❌ No handlers registered for this node");
  }
}

export function createDOMBindings(
  root: DOMNode,
  reflow: () => void,
  eventLoop: EventLoop,
  getLayoutBox?: (node: DOMNode) => any
): Record<string, any> {
  let reflowScheduled = false;

  const scheduleReflow = () => {
    if (reflowScheduled) return;
    reflowScheduled = true;
    eventLoop.requestAnimationFrame(() => {
      reflowScheduled = false;
      reflow();
    });
  };

  const ensureRootChildren = () => {
    if (!root.children) {
      root.children = [];
    }
  };

  const findNodeByAttrId = (id: string): DOMNode | null => {
    const stack: DOMNode[] = [root];
    while (stack.length) {
      const node = stack.pop()!;
      if (node.attrs?.id === id) {
        return node;
      }
      if (node.children) {
        stack.push(...node.children);
      }
    }
    return null;
  };

  const pushConsoleEntry = (prefix: string, color: string, args: any[]) => {
    const message = args
      .map((arg) =>
        typeof arg === "object" ? JSON.stringify(arg, null, 2) : String(arg)
      )
      .join(" ");
    const logNode: DOMNode = {
      type: "element",
      name: "div",
      computedStyle: {
        color,
        fontSize: "14px",
        fontFamily: "monospace",
        marginBottom: "4px",
      },
      __id: generateNodeId(),
      children: [
        {
          type: "text",
          text: `${prefix} ${message}`,
          __id: generateNodeId(),
        } as DOMNode,
      ],
    };
    ensureRootChildren();
    root.children!.push(logNode);
    scheduleReflow();
  };
  // 이벤트 핸들러를 가진 요소에 이벤트 추가하는 헬퍼
  function addEventListenerToNode(
    node: DOMNode,
    eventType: string,
    handler: Function
  ): void {
    console.log(`➕ Adding event listener "${eventType}" to node:`, node.name, node.attrs, "with __id:", node.__id);
    
    // 객체 참조로 저장
    if (!eventHandlers.has(node)) {
      eventHandlers.set(node, new Map());
    }
    const handlersByRef = eventHandlers.get(node)!;
    if (!handlersByRef.has(eventType)) {
      handlersByRef.set(eventType, []);
    }
    handlersByRef.get(eventType)!.push(handler);
    
    // __id가 있으면 __id로도 저장 (reflow 후에도 유지)
    if (node.__id !== undefined) {
      if (!eventHandlersById.has(node.__id)) {
        eventHandlersById.set(node.__id, new Map());
      }
      const handlersById = eventHandlersById.get(node.__id)!;
      if (!handlersById.has(eventType)) {
        handlersById.set(eventType, []);
      }
      handlersById.get(eventType)!.push(handler);
      console.log(`✅ Event listener added by __id:`, node.__id);
    }
    
    console.log(`✅ Event listener added. Total handlers for "${eventType}":`, handlersByRef.get(eventType)!.length);
  }

  // 요소에 이벤트 리스너 추가하는 함수 생성
  function createElementWithEvents(tag: string) {
    const element = {
      type: "element" as const,
      name: tag,
      attrs: {},
      children: [] as DOMNode[],
      computedStyle: {},
      __id: generateNodeId(),
      // text 속성 설정 시 자동으로 텍스트 노드로 변환
      set text(value: string) {
        this.children = [
          {
            type: "text",
            text: String(value),
            __id: generateNodeId(),
          } as DOMNode,
        ];
      },
      get text() {
        return this.children?.find((c) => c.type === "text")?.text ?? "";
      },
      set textContent(value: string) {
        this.children = [
          {
            type: "text",
            text: String(value),
            __id: generateNodeId(),
          } as DOMNode,
        ];
      },
      get textContent() {
        return this.children?.find((c) => c.type === "text")?.text ?? "";
      },
      addEventListener: (eventType: string, handler: Function) => {
        addEventListenerToNode(element as DOMNode, eventType, handler);
      },
    };
    return element as DOMNode & {
      text?: string;
      textContent?: string;
      addEventListener?: (eventType: string, handler: Function) => void;
    };
  }

  return {
    document: {
      createElement: (tag: string) => {
          return createElementWithEvents(tag);
      },

      createTextNode: (text: string): DOMNode => {
        return {
          type: "text",
          text: String(text),
            __id: generateNodeId(),
        } as DOMNode;
      },

      appendChild: (node: DOMNode): void => {
        ensureRootChildren();
        root.children!.push(node);
        scheduleReflow();
      },

      querySelector: (selector: string): DOMNode | null => {
        const stack: DOMNode[] = [root];
        while (stack.length > 0) {
          const n = stack.pop()!;
          if (n.attrs) {
            if (selector.startsWith("#") && n.attrs.id === selector.slice(1)) {
              // addEventListener 메서드 추가
              // 실제 DOM 트리의 노드 n에 직접 메서드 추가
              const nodeWithEvents = n as DOMNode & {
                addEventListener?: (eventType: string, handler: Function) => void;
              };
              if (!nodeWithEvents.addEventListener) {
                nodeWithEvents.addEventListener = (eventType: string, handler: Function) => {
                  console.log("🔗 addEventListener called on node:", n, "with __id:", n.__id);
                  addEventListenerToNode(n, eventType, handler);
                };
              }
              console.log("🔍 querySelector returning node:", n, "with __id:", n.__id);
              return nodeWithEvents as DOMNode;
            }
            if (
              selector.startsWith(".") &&
              (n.attrs.class ?? "")
                .split(/\s+/)
                .includes(selector.slice(1))
            ) {
              const nodeWithEvents = n as DOMNode & {
                addEventListener?: (eventType: string, handler: Function) => void;
              };
              if (!nodeWithEvents.addEventListener) {
                nodeWithEvents.addEventListener = (eventType: string, handler: Function) => {
                  addEventListenerToNode(n, eventType, handler);
                };
              }
              return nodeWithEvents as DOMNode;
            }
            if (n.name === selector) {
              const nodeWithEvents = n as DOMNode & {
                addEventListener?: (eventType: string, handler: Function) => void;
              };
              if (!nodeWithEvents.addEventListener) {
                nodeWithEvents.addEventListener = (eventType: string, handler: Function) => {
                  addEventListenerToNode(n, eventType, handler);
                };
              }
              return nodeWithEvents as DOMNode;
            }
          }
          if (n.children) {
            stack.push(...n.children);
          }
        }
        return null;
      },

      addEventListener: (
        elementId: string,
        eventType: string,
        handler: Function
      ) => {
        const target = findNodeByAttrId(elementId);
        if (!target) {
          console.warn(`[DOMBindings] No element with id "${elementId}"`);
          return;
        }
        addEventListenerToNode(target, eventType, handler);
      },

      dispatchEvent: (elementId: string, eventType: string, detail?: any) => {
        const target = findNodeByAttrId(elementId);
        if (!target) {
          console.warn(`[DOMBindings] No element with id "${elementId}"`);
          return;
        }
        eventLoop.postMacro(() => {
          triggerEvent(target, eventType, {
            type: eventType,
            target,
            detail,
          });
        });
      },
    },

    console: {
      log: (...args: any[]) => {
        console.log(...args);
        pushConsoleEntry("[Log]", "#444", args);
      },
      warn: (...args: any[]) => {
        console.warn(...args);
        pushConsoleEntry("[Warn]", "#b58900", args);
      },
      error: (...args: any[]) => {
        console.error(...args);
        pushConsoleEntry("[Error]", "#dc322f", args);
      },
    },

    alert: (msg: any): void => {
      const node: DOMNode = {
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
          } as DOMNode,
        ],
      };
      if (!root.children) {
        root.children = [];
      }
      root.children.push(node);
      scheduleReflow();
    },

  };
}

