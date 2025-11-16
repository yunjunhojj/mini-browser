let NEXT_NODE_ID = 1;

export function setNextNodeId(value: number) {
  NEXT_NODE_ID = value;
}

export function generateNodeId(): number {
  return NEXT_NODE_ID++;
}

