// 레이아웃에서 사용할 공용 타입
export type ComputedStyle = {
  display?: "block" | "inline";
  width?: string; // 'auto' | '100px' | '50%'
  height?: string; // 'auto' | '100px'
  margin?: string;
  padding?: string;
  border?: string;
  marginTop?: string;
  marginRight?: string;
  marginBottom?: string;
  marginLeft?: string;
  paddingTop?: string;
  paddingRight?: string;
  paddingBottom?: string;
  paddingLeft?: string;
  borderWidth?: string;
  borderColor?: string;
  borderStyle?: "solid" | "none";
  background?: string;
  color?: string;
  fontSize?: string;
  textAlign?: "left" | "center" | "right";
};

export type LayoutBox = {
  nodeId: number;
  nodeType: "element" | "text";
  nodeName?: string; // 요소 이름 (script, div 등)
  textContent?: string;
  style: ComputedStyle;
  x: number;
  y: number;
  w: number;
  h: number;
  children: LayoutBox[];
};

export type Viewport = {
  w: number;
  h: number;
};

export type DOMNode = {
  // 2일차 parser.ts의 Node와 호환된다고 가정
  type: "element" | "text";
  name?: string;
  attrs?: Record<string, string>;
  children?: DOMNode[];
  text?: string;
  computedStyle?: ComputedStyle;
  __id?: number; // 가시화용 내부 id
};

