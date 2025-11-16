// packages/core/js/eventLoop.ts

export type Task = () => void;

function delay(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(() => resolve(), ms);
  });
}

export class EventLoop {
  private macroQueue: Task[] = [];
  private microQueue: Task[] = [];
  private rafCallbacks: Task[] = [];
  private running = false;

  postMacro(fn: Task) {
    this.macroQueue.push(fn);
    void this.run();
  }

  postMicro(fn: Task) {
    this.microQueue.push(fn);
    void this.run();
  }

  requestAnimationFrame(fn: Task) {
    this.rafCallbacks.push(fn);
    void this.run();
  }

  private async run() {
    if (this.running) return;
    this.running = true;

    try {
      while (
        this.macroQueue.length ||
        this.microQueue.length ||
        this.rafCallbacks.length
      ) {
        // 1. 매크로 태스크 하나 실행
        const macro = this.macroQueue.shift();
        if (macro) {
          try {
            macro();
          } catch (error) {
            console.error("Macro task error:", error);
          }
        }

        // 2. 모든 마이크로 태스크 처리
        while (this.microQueue.length) {
          const micro = this.microQueue.shift();
          if (!micro) continue;
          try {
            micro();
          } catch (error) {
            console.error("Micro task error:", error);
          }
        }

        // 3. 예약된 렌더 스텝 실행
        if (this.rafCallbacks.length) {
          const callbacks = [...this.rafCallbacks];
          this.rafCallbacks.length = 0;
          await delay(16); // 60fps 가정
          for (const cb of callbacks) {
            try {
              cb();
            } catch (error) {
              console.error("requestAnimationFrame callback error:", error);
            }
          }
        }
      }
    } finally {
      this.running = false;
    }
  }
}

