import { processScanFilterPixels } from "./filters";
import type { FilterAdjustments, ScanFilterMode } from "./types";

interface FilterWorkerInput {
  id: number;
  buffer: ArrayBuffer;
  width: number;
  height: number;
  mode: ScanFilterMode;
  adjustments: FilterAdjustments;
}

self.addEventListener("message", (event: MessageEvent<FilterWorkerInput>) => {
  const { id, buffer, width, height, mode, adjustments } = event.data;
  const input = new Uint8ClampedArray(buffer);
  const result = processScanFilterPixels(input, width, height, mode, adjustments);
  const transferBuffer = result.buffer.slice(0);
  (
    self as unknown as { postMessage: (msg: unknown, transfer: Transferable[]) => void }
  ).postMessage({ id, buffer: transferBuffer }, [transferBuffer]);
});
