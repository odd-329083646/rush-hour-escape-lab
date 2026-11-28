import { getNextBestMove, type Car, type HintResult } from "@/engine/game";

let activeHintWorker: Worker | null = null;

/** Expensive BFS runs on a separate worker, never during a pointer event. */
function analyze<T>(request: {
  kind: "generate" | "hint";
  cars?: Car[];
  minPar?: number;
}): Promise<T> {
  return new Promise((resolve, reject) => {
    if (typeof Worker === "undefined") {
      reject(new Error("Worker unavailable"));
      return;
    }
    if (request.kind === "hint" && activeHintWorker) activeHintWorker.terminate();
    const worker = new Worker(new URL("../engine/puzzle.worker.ts", import.meta.url), {
      type: "module",
    });
    if (request.kind === "hint") activeHintWorker = worker;
    const timeout = setTimeout(() => {
      worker.terminate();
      reject(new Error("Analysis timed out"));
    }, 60000);
    const close = () => {
      clearTimeout(timeout);
      worker.terminate();
      if (activeHintWorker === worker) activeHintWorker = null;
    };
    worker.onmessage = (event: MessageEvent<{ result: T; error?: string }>) => {
      close();
      if (event.data.error) reject(new Error(event.data.error));
      else resolve(event.data.result);
    };
    worker.onerror = () => {
      close();
      reject(new Error("Analysis unavailable"));
    };
    worker.postMessage({ ...request, id: 1 });
  });
}
export const generatePuzzle = (minPar = 7) =>
  analyze<{ par: number; cars: Car[] }>({ kind: "generate", minPar });
export const findNextMove = async (cars: Car[]) => {
  try {
    return await analyze<HintResult | null>({ kind: "hint", cars });
  } catch {
    return getNextBestMove(cars);
  }
};
