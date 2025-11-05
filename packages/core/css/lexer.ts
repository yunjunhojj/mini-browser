export type CSSRule = {
  selectors: string[];
  declarations: Record<string, string>;
};

export function parseCSS(source: string): CSSRule[] {
  const rules: CSSRule[] = [];
  const ruleRegex = /([^{}]+)\{([^{}]+)\}/g;
  let match: RegExpExecArray | null;

  while ((match = ruleRegex.exec(source))) {
    const selectorPart = match[1]?.trim();
    const bodyPart = match[2]?.trim();

    const selectors = selectorPart?.split(",").map((s) => s.trim());
    const declarations: Record<string, string> = {};

    bodyPart?.split(";").forEach((line) => {
      const [prop, value] = line.split(":").map((s) => s.trim());
      if (prop && value) declarations[prop] = value;
    });

    rules.push({ selectors: selectors ?? [], declarations });
  }

  return rules;
}
