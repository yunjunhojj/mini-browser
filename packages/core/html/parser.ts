import { lexHTML } from "./lexer.js";

export type Node = {
  type: "element" | "text";
  name?: string;
  attrs?: Record<string, string>;
  children?: Node[];
  text?: string;
  __id?: number;
};

export function parseHTML(source: string): Node {
  const tokens = lexHTML(source);
  const root: Node = { type: "element", name: "document", children: [] };
  const stack: Node[] = [root];

  for (const t of tokens) {
    if (t.type === "StartTag") {
      const el: Node = {
        type: "element",
        name: t.name,
        attrs: t.attrs,
        children: [],
      };
      top()?.children?.push(el);
      if (!t.selfClosing && !isVoidTag(t.name)) stack.push(el);
    } else if (t.type === "EndTag") {
      while (stack.length > 1 && top()?.name !== t.name) stack.pop();
      if (top()?.name === t.name) stack.pop();
    } else if (t.type === "Text") {
      top()?.children?.push({ type: "text", text: t.value });
    }
  }

  return root;

  function top() {
    return stack[stack.length - 1];
  }
  function isVoidTag(name: string) {
    return ["br", "img", "hr", "meta", "input", "link"].includes(name);
  }
}
