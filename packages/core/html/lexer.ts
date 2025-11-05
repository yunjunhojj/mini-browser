export type Token =
  | {
      type: "StartTag";
      name: string;
      attrs: Record<string, string>;
      selfClosing: boolean;
    }
  | { type: "EndTag"; name: string }
  | { type: "Text"; value: string };

export function lexHTML(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    if (input[i] === "<") {
      // DOCTYPE 또는 주석 처리 <!...>
      if (input[i + 1] === "!") {
        i += 2;
        // DOCTYPE 또는 주석까지 건너뛰기
        while (i < input.length && input[i] !== ">") i++;
        if (i < input.length) i++; // '>' 소비
        continue;
      }
      // 종료 태그 </div>
      if (input[i + 1] === "/") {
        i += 2;
        const name = readName();
        consume(">");
        tokens.push({ type: "EndTag", name });
      } else {
        // 시작 태그 <div attr="v">
        i++;
        const name = readName();
        const attrs: Record<string, string> = {};
        skipSpace();

        while (input[i] && input[i] !== ">" && input[i] !== "/") {
          const key = readName();
          if (!key) {
            // 빈 이름이면 더 이상 속성을 읽을 수 없음
            break;
          }
          skipSpace();
          let value = "";
          if (input[i] === "=") {
            i++;
            skipSpace();
            value = readAttrValue();
          }
          attrs[key] = value;
          skipSpace();
        }

        let selfClosing = false;
        if (input[i] === "/") {
          selfClosing = true;
          i++;
        }

        consume(">");
        tokens.push({ type: "StartTag", name, attrs, selfClosing });
      }
    } else {
      // 텍스트 노드
      const start = i;
      while (i < input.length && input[i] !== "<") i++;
      const text = input.slice(start, i);
      if (text.trim()) tokens.push({ type: "Text", value: text });
    }
  }
  return tokens;

  function skipSpace() {
    while (i < input.length && /\s/.test(input[i] ?? "")) i++;
  }
  function readName(): string {
    const start = i;
    while (i < input.length && /[a-zA-Z0-9:-]/.test(input[i] ?? "")) i++;
    return input.slice(start, i);
  }
  function readAttrValue(): string {
    const quote = input[i];
    if (quote === '"' || quote === "'") {
      i++;
      const start = i;
      while (i < input.length && input[i] !== quote) i++;
      if (i >= input.length) {
        throw new Error(`Unclosed quote in attribute value`);
      }
      const val = input.slice(start, i);
      i++;
      return val;
    }
    const start = i;
    while (i < input.length && !/\s|>/.test(input[i] ?? "")) i++;
    return input.slice(start, i);
  }
  function consume(ch: string) {
    if (input[i] !== ch) throw new Error(`Expected '${ch}', got '${input[i]}'`);
    i++;
  }
}
