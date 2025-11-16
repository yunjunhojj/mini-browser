export type CSSRule = {
  selectors: string[];
  declarations: Record<string, string>;
};

export function parseCSS(source: string): CSSRule[] {
  // Vite가 CSS를 JavaScript로 변환한 경우 처리
  // 예: `const __vite__css = "...";` 형태의 코드 제거
  let cleanSource = source;
  const viteCssMatch = source.match(/const\s+__vite__css\s*=\s*["']([^"']+)["']/);
  if (viteCssMatch) {
    cleanSource = viteCssMatch[1].replace(/\\n/g, "\n").replace(/\\"/g, '"');
  }
  
  // 주석 제거
  const withoutComments = cleanSource.replace(/\/\*[\s\S]*?\*\//g, "");
  
  const rules: CSSRule[] = [];
  const ruleRegex = /([^{}]+)\{([^{}]+)\}/g;
  let match: RegExpExecArray | null;

  while ((match = ruleRegex.exec(withoutComments))) {
    const selectorPart = match[1]?.trim();
    const bodyPart = match[2]?.trim();

    if (!selectorPart || !bodyPart) continue;

    // 선택자를 쉼표로 분리하고, 각 선택자의 앞뒤 공백/개행 제거
    // 연속된 공백/개행을 하나의 공백으로 변환 후 trim
    const selectors = selectorPart
      .split(",")
      .map((s) => s.replace(/[\n\r\t]+/g, " ").replace(/\s+/g, " ").trim())
      .filter(Boolean);
    
    const declarations: Record<string, string> = {};

    bodyPart.split(";").forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      
      const colonIndex = trimmed.indexOf(":");
      if (colonIndex === -1) return;
      
      const prop = trimmed.slice(0, colonIndex).trim();
      const value = trimmed.slice(colonIndex + 1).trim();
      
      if (prop && value) {
        declarations[prop] = value;
      }
    });

    if (selectors.length > 0 && Object.keys(declarations).length > 0) {
      rules.push({ selectors, declarations });
    }
  }

  return rules;
}
