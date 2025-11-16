// packages/core/js/interpreter.ts
export class JSInterpreter {
  globalEnv: Record<string, any> = {};

  constructor(globalScope: Record<string, any> = {}) {
    this.globalEnv = { ...globalScope };
  }

  run(code: string): any {
    // 매우 단순한 eval 래퍼 (실제 구현 시 AST 파싱 필요)
    // 교육용이므로 안전 sandbox가 아닌 컨트롤된 eval을 사용
    try {
      const fn = new Function(...Object.keys(this.globalEnv), code);
      return fn(...Object.values(this.globalEnv));
    } catch (error) {
      console.error("JS execution error:", error);
      throw error;
    }
  }
}

