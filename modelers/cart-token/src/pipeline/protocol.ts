import type { TokenParams } from "../core/params";
import type { GenerateResult } from "./generate";

export type ExportKind = "export3mf" | "exportStl" | "exportStlZip" | "exportCalibration";
export type WorkerRequest =
  | { id: number; type: "generate"; params: TokenParams }
  | { id: number; type: ExportKind; params: TokenParams; title: string };
export type WorkerResponse =
  | { id: number; ok: true; type: "generate"; result: GenerateResult }
  | { id: number; ok: true; type: ExportKind; bytes: Uint8Array }
  | { id: number; ok: false; error: string };
