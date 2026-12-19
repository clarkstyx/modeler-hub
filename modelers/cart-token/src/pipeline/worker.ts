/// <reference lib="webworker" />
import wasmUrl from "manifold-3d/manifold.wasm?url";
import { initKernel } from "../shared/kernel";
import { calibrationZip, generate, token3MF, tokenStl, tokenStlZip, type GenerateResult } from "./generate";
import type { WorkerRequest, WorkerResponse } from "./protocol";

// All geometry runs here so moving a slider never freezes the page.
const ready = initKernel(() => wasmUrl);
let last: GenerateResult | null = null;
const post = (msg: WorkerResponse, transfer: Transferable[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const req = e.data;
  try {
    await ready;
    if (req.type === "generate") {
      last = generate(req.params);
      post({ id: req.id, ok: true, type: "generate", result: last });
      return;
    }
    let bytes: Uint8Array;
    if (req.type === "exportCalibration") bytes = calibrationZip(req.params);
    else {
      if (!last) throw new Error("Build the token first.");
      if (!last.exportable) throw new Error("Fix the problems shown in red before exporting.");
      bytes = req.type === "export3mf" ? token3MF(last, req.params, req.title) : req.type === "exportStl" ? tokenStl(last, req.title) : tokenStlZip(last, req.title);
    }
    post({ id: req.id, ok: true, type: req.type, bytes }, [bytes.buffer]);
  } catch (err) {
    post({ id: req.id, ok: false, error: (err as Error)?.message ?? String(err) });
  }
};
