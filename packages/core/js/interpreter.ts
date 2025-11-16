// packages/core/js/interpreter.ts
import { EventLoop } from "./eventLoop.js";

export class JSInterpreter {
  globalEnv: Record<string, any> = {};
  eventLoop: EventLoop;

  constructor(globalScope: Record<string, any> = {}, eventLoop?: EventLoop) {
    this.globalEnv = { ...globalScope };
    this.eventLoop = eventLoop ?? new EventLoop();
  }

  updateGlobals(scope: Record<string, any>) {
    this.globalEnv = { ...this.globalEnv, ...scope };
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

  setTimeout(fn: Function, ms = 0) {
    const id = setTimeout(() => {
      this.eventLoop.postMacro(() => fn());
    }, ms);
    return id;
  }

  clearTimeout(id: number) {
    clearTimeout(id);
  }

  setInterval(fn: Function, ms = 0) {
    const id = setInterval(() => {
      this.eventLoop.postMacro(() => fn());
    }, ms);
    return id;
  }

  clearInterval(id: number) {
    clearInterval(id);
  }

  queueMicrotask(fn: Function) {
    this.eventLoop.postMicro(() => fn());
  }

  requestAnimationFrame(fn: Function) {
    this.eventLoop.requestAnimationFrame(() => fn());
  }
}

