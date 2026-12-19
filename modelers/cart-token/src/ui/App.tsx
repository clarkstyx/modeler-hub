import { useEffect, useMemo, useRef, useState } from "react";
import {
  ART_LABELS, COIN_PRESETS, DEFAULT_PARAMS, DEFAULT_SIDE, FONT_LABELS, LIMITS, MAX_QR_LENGTH, MAX_TEXT_LENGTH, QR_KIND_LABELS, SIDE_LIMITS, derive,
  type ArtType, type CoinPresetId, type FontId, type LogoColours, type QrKind, type QrLevel, type SideParams, type TokenParams,
} from "../core/params";
import { DESIGN_PRESETS, sampleLogo } from "../core/presets";
import { parseRecipe, toRecipe } from "../core/recipe";
import { qrPayload } from "../core/qr";
import type { RasterSource } from "../core/trace";
import { readProjectFrom3MF } from "../export/threeMF";
import { GeometryClient } from "../pipeline/client";
import type { GenerateResult } from "../pipeline/generate";
import type { ExportKind } from "../pipeline/protocol";
import type { FaceInfo } from "../geometry/buildToken";
import { downloadBytes, safeName } from "./download";
import { Choice, Colour, Num, Section } from "./controls";
import { loadRaster, parseSvgLogo, rasterToLogo } from "./loadArtwork";
import { Preview3D, type View } from "./Preview3D";

const STORAGE_KEY = "cart-token:v1";
const QR_PLACEHOLDER: Record<QrKind, string> = { website: "yourshop.ca", facebook: "YourPageName or the page link", instagram: "yourhandle", url: "https://…", text: "Any short text" };
const STATUS_WORD = { green: "Good", yellow: "OK, test first", orange: "Risky", red: "Too small" } as const;

function loadSaved(): TokenParams {
  let p: TokenParams = { ...DEFAULT_PARAMS };
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    if (s) p = parseRecipe(s);
  } catch { /* ignore */ }
  // ?preset=promo opens with that look (handy for links and screenshots).
  try {
    const q = new URLSearchParams(location.search).get("preset");
    const preset = DESIGN_PRESETS.find((d) => d.id === q);
    if (preset) p = { ...DEFAULT_PARAMS, ...preset.patch() };
  } catch { /* ignore */ }
  return p;
}

interface SideProps {
  title: string;
  side: SideParams;
  info: FaceInfo | undefined;
  nozzle: number;
  bodyColor: string;
  open: boolean;
  change: (patch: Partial<SideParams>) => void;
  fail: (message: string | null) => void;
}

/** The controls for one face. Front and back use the same ones and do not share anything. */
function SideEditor({ title, side, info, nozzle, bodyColor, open, change, fail }: SideProps) {
  // The uploaded picture's pixels are kept here (not in the settings) so the threshold can be moved without uploading again.
  const raster = useRef<RasterSource | null>(null);
  const retrace = (threshold: number, invert: boolean) => {
    if (!raster.current || !side.logo) return change({ threshold, invert });
    try { change({ threshold, invert, logo: rasterToLogo(raster.current, threshold, invert, side.logo.name) }); fail(null); }
    catch (e) { change({ threshold, invert }); fail((e as Error).message); }
  };
  const upload = async (file: File) => {
    try {
      if (/\.svg$/i.test(file.name) || file.type === "image/svg+xml") {
        raster.current = null;
        change({ type: "logo", logo: parseSvgLogo(await file.text(), file.name), scale: 1, offsetX: 0, offsetY: 0, rotation: 0 });
      } else {
        const src = await loadRaster(file);
        raster.current = src;
        change({ type: "logo", logoColours: "single", threshold: src.suggestThreshold, invert: src.suggestInvert, logo: rasterToLogo(src, src.suggestThreshold, src.suggestInvert, file.name), scale: 1, offsetX: 0, offsetY: 0, rotation: 0 });
      }
      fail(null);
    } catch (e) { fail((e as Error).message || "This file could not be read as a picture."); }
  };
  const payload = side.type === "qr" ? qrPayload(side.qrKind, side.qrContent) : "";
  const qr = info?.qr;
  const colourLabel = side.type === "qr" ? "QR squares" : side.type === "text" ? "Letters" : side.type === "logo" ? "Logo colour" : "Icon colour";

  return (
    <Section title={title} open={open}>
      <Choice label="Artwork" value={side.type} set={(v) => change(v === "qr" && side.type !== "qr" ? { type: "qr", color: "#000000", bgColor: "#FFFFFF" } : { type: v as ArtType })} options={(Object.keys(ART_LABELS) as ArtType[]).map((t) => ({ value: t, label: ART_LABELS[t] }))} />

      {side.type === "text" && (<>
        <label className="field"><div className="row"><span>Text or initials</span><span className="val"><small>{side.text.length}/{MAX_TEXT_LENGTH}</small></span></div>
          <input className="text-input" value={side.text} maxLength={MAX_TEXT_LENGTH} onChange={(e) => change({ text: e.target.value })} placeholder="AB" /></label>
        <Choice label="Font" value={side.font} set={(v) => change({ font: v as FontId })} options={Object.keys(FONT_LABELS).map((f) => ({ value: f, label: FONT_LABELS[f] }))} />
        {info?.capHeight ? <small className="hint">Letters come out {info.capHeight.toFixed(1)} mm tall.</small> : null}
      </>)}

      {side.type === "logo" && (<>
        <input className="file" type="file" accept=".svg,.png,.jpg,.jpeg,.webp,image/*" aria-label={`${title} logo file`} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
        <div className="logo-row">
          <span>{side.logo ? side.logo.name : "No logo yet: SVG, PNG, JPG or WebP"}</span>
          {!side.logo && <button onClick={() => change({ logo: sampleLogo() })}>Use the sample</button>}
          {side.logo && <button onClick={() => { raster.current = null; change({ logo: null }); }}>Remove</button>}
        </div>
        {side.logo?.source === "svg" && side.logo.layers.length > 1 && (
          <Choice label="Colours" value={side.logoColours} set={(v) => change({ logoColours: v as LogoColours })} options={[{ value: "single", label: "One colour" }, { value: "original", label: `Keep the SVG's ${side.logo.layers.length} colours` }]} />
        )}
        {side.logo?.source === "image" && (raster.current ? (<>
          <Num label="Threshold" value={side.threshold} set={(v) => retrace(v, side.invert)} {...SIDE_LIMITS.threshold} unit="" hint="Pixels darker than this become the logo. See-through pixels never do." />
          <label className="field check"><input type="checkbox" checked={side.invert} onChange={(e) => retrace(side.threshold, e.target.checked)} /> Invert (use the light parts)</label>
        </>) : <small className="hint">Upload the picture again to change its threshold.</small>)}
        {side.logo && <Num label="Simplify details" value={side.detail} set={(v) => change({ detail: v })} {...SIDE_LIMITS.detail} hint="Smooths away specks and gaps smaller than this." />}
      </>)}

      {side.type === "qr" && (<>
        <Choice label="What it opens" value={side.qrKind} set={(v) => change({ qrKind: v as QrKind })} options={(Object.keys(QR_KIND_LABELS) as QrKind[]).map((k) => ({ value: k, label: QR_KIND_LABELS[k] }))} />
        <label className="field"><div className="row"><span>{side.qrKind === "text" ? "Text" : "Link or name"}</span><span className="val"><small>{side.qrContent.length}</small></span></div>
          <input className="text-input" value={side.qrContent} maxLength={MAX_QR_LENGTH} onChange={(e) => change({ qrContent: e.target.value })} placeholder={QR_PLACEHOLDER[side.qrKind]} aria-label={`${title} QR content`} /></label>
        <Choice label="Error correction" value={side.qrLevel} set={(v) => change({ qrLevel: v as QrLevel })} options={[{ value: "M", label: "M: survives more damage (default)" }, { value: "L", label: "L: bigger squares" }]} />
        <div className="qrbox">
          <div>The code holds exactly: <code>{payload || "(nothing yet)"}</code></div>
          {qr && <div>Squares: <b>{qr.moduleSize.toFixed(2)} mm</b> <span className={`chip ${qr.status}`}>{STATUS_WORD[qr.status]}</span></div>}
          {qr && <div>Version {qr.version} ({qr.modules} × {qr.modules}) plus a 4-square white border = {qr.side.toFixed(2)} mm</div>}
          <div className="hint">Limits for a {nozzle} mm nozzle are estimates until a printed code has been scanned.</div>
        </div>
        {qr?.status === "red" && <label className="field check"><input type="checkbox" checked={side.qrAllowSmall} onChange={(e) => change({ qrAllowSmall: e.target.checked })} /> Export anyway (it will probably not scan)</label>}
        <Colour label="Round background" value={side.bgColor} set={(v) => change({ bgColor: v })} />
        <div className="btns"><button onClick={() => change({ color: bodyColor })}>Squares in the body colour (saves a filament)</button></div>
      </>)}

      {side.type !== "blank" && (<>
        <Colour label={colourLabel} value={side.color} set={(v) => change({ color: v })} />
        <div className="subhead">Placement</div>
        <Num label="Scale" value={side.scale} set={(v) => change({ scale: v })} {...SIDE_LIMITS.scale} unit="×" hint="1 = as large as fits in the safe circle." />
        <Num label="Move left / right" value={side.offsetX} set={(v) => change({ offsetX: v })} {...SIDE_LIMITS.offsetX} />
        <Num label="Move down / up" value={side.offsetY} set={(v) => change({ offsetY: v })} {...SIDE_LIMITS.offsetY} />
        <Num label="Turn" value={side.rotation} set={(v) => change({ rotation: v })} {...SIDE_LIMITS.rotation} unit="°" />
        {info?.active && <small className="hint">Artwork is {info.width.toFixed(1)} × {info.height.toFixed(1)} mm and reaches {info.reach.toFixed(2)} mm from the centre{info.clamped ? " (moved back to stay inside)" : ""}.</small>}
        <div className="btns">
          <button onClick={() => change({ scale: 1, offsetX: 0, offsetY: 0, rotation: 0 })}>Centre and reset</button>
          <button onClick={() => { raster.current = null; change({ ...DEFAULT_SIDE }); }}>Remove artwork</button>
        </div>
      </>)}
    </Section>
  );
}

export default function App() {
  const [params, setParams] = useState<TokenParams>(loadSaved);
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [view, setView] = useState<View>("front");
  const [viewToken, setViewToken] = useState(0);
  const [showGuide, setShowGuide] = useState(true);
  const [showMeasure, setShowMeasure] = useState(false);
  const client = useMemo(() => new GeometryClient(), []);
  const seq = useRef(0);
  const set = <K extends keyof TokenParams>(k: K, v: TokenParams[K]) => setParams((p) => ({ ...p, [k]: v }));
  const setSide = (which: "front" | "back") => (patch: Partial<SideParams>) => setParams((p) => ({ ...p, [which]: { ...p[which], ...patch } }));
  /** Changing the coin's size by hand leaves the preset, so the list never claims a size it is not. */
  const setCoin = (k: "coinDiameter" | "thickness", v: number) => setParams((p) => ({ ...p, [k]: v, coinPreset: "custom" }));
  const pickCoin = (id: CoinPresetId) => setParams((p) => (id === "custom" ? { ...p, coinPreset: id } : { ...p, coinPreset: id, coinDiameter: COIN_PRESETS[id].coinDiameter, thickness: COIN_PRESETS[id].thickness }));

  useEffect(() => {
    const id = ++seq.current;
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const r = await client.generate(params);
        if (id !== seq.current) return;
        setResult(r.result);
        setError(null);
      } catch (e) {
        if (id === seq.current) setError((e as Error).message);
      } finally {
        if (id === seq.current) setBusy(false);
      }
    }, 150);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(toRecipe(params))); } catch { /* a very detailed logo may not fit; the design still works */ }
    // The hub's craft-show order button reads this to save the exact design with the order.
    (window as unknown as { __valenciaState?: () => unknown }).__valenciaState = () => toRecipe(params);
    return () => clearTimeout(t);
  }, [params, client]);
  useEffect(() => () => client.dispose(), [client]);

  const d = derive(params);
  const title = safeName(`cart-token-${params.front.type === "text" ? params.front.text : params.front.type}`);
  const canExport = !!result?.exportable && !busy;
  const save = async (kind: ExportKind, filename: string, mime: string) => {
    try {
      const r = await downloadBytes((await client.export(kind, params, title)).bytes, filename, mime);
      setNote(r === "declined" ? "Download cancelled." : null);
      setError(null);
    } catch (e) { setError((e as Error).message); }
  };
  const saveSettings = async () => { await downloadBytes(new TextEncoder().encode(JSON.stringify(toRecipe(params), null, 2)), `${title}-settings.json`, "application/json"); };
  const openFile = async (file: File) => {
    try {
      const json = file.name.toLowerCase().endsWith(".3mf") ? readProjectFrom3MF(new Uint8Array(await file.arrayBuffer())) : await file.text();
      if (!json) throw new Error("This 3MF has no saved settings. Only files downloaded from this app reopen.");
      setParams(parseRecipe(json));
      setError(null);
    } catch (e) { setError((e as Error).message); }
  };
  const info = result?.info;
  const colourList = result ? [...new Set(result.parts.map((p) => p.hex))] : [];
  const show = (v: View) => { setView(v); setViewToken((t) => t + 1); };
  const overlay = info && info.length > 0 ? { thickness: info.thickness, length: info.length, coinDiameter: info.width, safeDiameter: info.safeDiameter, ringY: info.ringY } : null;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><span className="dot" /><div><h1>Cart Token</h1><small>Shopping cart coin keychain · Let's Make Studio</small></div></div>

        <Section title="Start from a look">
          <div className="presets">
            {DESIGN_PRESETS.map((pr) => (
              <button key={pr.id} data-preset={pr.id} onClick={() => { setParams((p) => ({ ...p, ...pr.patch() })); show(pr.id === "promo" ? "front" : view); }}>
                <b>{pr.label}</b><small>{pr.blurb}</small>
              </button>
            ))}
          </div>
          <small className="hint">Looks change colours and artwork only. The coin stays the same size.</small>
        </Section>

        <Section title="A · Token settings">
          <Choice label="Coin" value={params.coinPreset} set={(v) => pickCoin(v as CoinPresetId)} options={[...(Object.keys(COIN_PRESETS) as (keyof typeof COIN_PRESETS)[]).map((k) => ({ value: k as CoinPresetId, label: COIN_PRESETS[k].label })), { value: "custom" as CoinPresetId, label: "Custom size" }]} />
          <Num label="Coin diameter" value={params.coinDiameter} set={(v) => setCoin("coinDiameter", v)} {...LIMITS.coinDiameter} />
          <Num label="Thickness" value={params.thickness} set={(v) => setCoin("thickness", v)} {...LIMITS.thickness} />
          <Num label="Overall length" value={params.overallLength} set={(v) => set("overallLength", v)} {...LIMITS.overallLength} />
          <Num label="Neck width" value={params.neckWidth} set={(v) => set("neckWidth", v)} {...LIMITS.neckWidth} />
          <Num label="Keyring circle" value={params.ringDiameter} set={(v) => set("ringDiameter", v)} {...LIMITS.ringDiameter} />
          <Num label="Keyring hole" value={params.holeDiameter} set={(v) => set("holeDiameter", v)} {...LIMITS.holeDiameter} hint={`Up to ${d.maxHole.toFixed(1)} mm with this circle (2.4 mm wall).`} />
          <Num label="Edge chamfer" value={params.chamfer} set={(v) => set("chamfer", v)} {...LIMITS.chamfer} />
          <Colour label="Body colour" value={params.bodyColor} set={(v) => set("bodyColor", v)} />
          <small className="hint">Sized from the coin's published dimensions. Cart locks differ between stores, so print the calibration set and try it before relying on a size.</small>
        </Section>

        <SideEditor title="B · Front design" side={params.front} info={info?.front} nozzle={params.nozzle} bodyColor={params.bodyColor} open change={setSide("front")} fail={setError} />
        <SideEditor title="C · Back design" side={params.back} info={info?.back} nozzle={params.nozzle} bodyColor={params.bodyColor} open={params.back.type !== "blank"} change={setSide("back")} fail={setError} />

        <Section title="D · Print settings" open={false}>
          <Num label="Nozzle" value={params.nozzle} set={(v) => set("nozzle", v)} {...LIMITS.nozzle} />
          <Num label="Layer height" value={params.layerHeight} set={(v) => set("layerHeight", v)} {...LIMITS.layerHeight} />
          <Num label="Artwork margin" value={params.artworkMargin} set={(v) => set("artworkMargin", v)} {...LIMITS.artworkMargin} hint={`Safe circle ${d.safeDiameter.toFixed(2)} mm; largest square ${d.maxSquare.toFixed(2)} mm.`} />
          <Num label="Inlay depth" value={params.inlayDepth} set={(v) => set("inlayDepth", v)} {...LIMITS.inlayDepth} hint={d.sides ? `Solid core left in the middle: ${d.core.toFixed(2)} mm.` : "Used once a side has artwork."} />
          <div className="subhead">Filaments ({colourList.length} of 4)</div>
          <div className="logo-row">{colourList.map((c, i) => <span key={c}><span className="swatch" style={{ background: c }} />{i + 1}: {c}</span>)}</div>
          <small className="hint">Print flat as placed, no supports. Colours only change in the top and bottom inlay layers. A smooth plate gives the cleanest QR code on the back face. Change a colour where it is used (body, front or back).</small>
        </Section>

        <Section title="E · Export">
          <div className="btns">
            <button className="primary" onClick={() => save("export3mf", `${title}.3mf`, "model/3mf")} disabled={!canExport}>3MF (colours split)</button>
            <button onClick={() => save("exportStl", `${title}.stl`, "model/stl")} disabled={!canExport}>STL (one colour)</button>
            <button onClick={() => save("exportStlZip", `${title}-colour-stls.zip`, "application/zip")} disabled={!canExport}>STL per colour (ZIP)</button>
          </div>
          <div className="btns">
            <button onClick={() => save("exportCalibration", "cart-token-calibration.zip", "application/zip")} disabled={busy}>Calibration set (3 blanks)</button>
          </div>
          <div className="btns">
            <button onClick={saveSettings}>Save settings</button>
            <label className="field"><span>Open settings / saved 3MF</span><br /><input type="file" accept=".json,.3mf" onChange={(e) => { const f = e.target.files?.[0]; if (f) openFile(f); e.target.value = ""; }} /></label>
            <button onClick={() => setParams({ ...DEFAULT_PARAMS })}>Reset everything</button>
          </div>
          <small className="hint">In Bambu Studio / OrcaSlicer answer Yes to "load as a single object with multiple parts", then give each colour a filament. The STL is the plain token without artwork.</small>
        </Section>
      </aside>

      <main className="main">
        <Preview3D parts={result?.parts ?? []} view={view} viewToken={viewToken} overlay={overlay} showGuide={showGuide && d.sides > 0} showMeasure={showMeasure} />
        <div className="toolbar">
          {(["front", "back", "side", "perspective"] as View[]).map((v) => <button key={v} className={view === v ? "on" : ""} onClick={() => show(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}
          <span className="sep" />
          <button className={showGuide ? "on" : ""} onClick={() => setShowGuide((g) => !g)}>Safe area</button>
          <button className={showMeasure ? "on" : ""} onClick={() => setShowMeasure((m) => !m)}>Measurements</button>
        </div>
        {(busy || error || note) && <div className="status">{error ? `Error: ${error}` : busy ? "Building…" : note}</div>}
        <div className="readout">
          <b>Token</b>
          <table><tbody>
            {info && info.length > 0 && <tr><td>Size</td><td className="v">{info.length.toFixed(2)} × {info.width.toFixed(2)} × {info.thickness.toFixed(2)} mm</td></tr>}
            {info && info.length > 0 && <tr><td>Neck curve</td><td className="v">{info.neckRadius.toFixed(1)} mm radius</td></tr>}
            {info && info.length > 0 && <tr><td>Hole wall</td><td className="v">{info.ringWall.toFixed(2)} mm</td></tr>}
            {info && info.inlay > 0 && <tr><td>Inlay / core</td><td className="v">{info.inlay.toFixed(2)} / {info.core.toFixed(2)} mm</td></tr>}
            {info && info.length > 0 && <tr><td>Colours</td><td className={`v ${info.colours > 4 ? "bad" : ""}`}>{info.colours}</td></tr>}
            {info && info.volume > 0 && <tr><td>Plastic</td><td className="v">about {(info.volume * 0.00124).toFixed(1)} g PLA</td></tr>}
            {result && <tr><td>Checks</td><td className="v">{result.exportable ? `✓ ${result.meshesChecked} watertight, no overlap` : "✗ see problems"}</td></tr>}
          </tbody></table>
        </div>
        {result && result.issues.length > 0 && (
          <div className="issues">
            {result.issues.slice(0, 8).map((i, k) => <div key={k} className={`issue ${i.severity}`}>{i.severity === "error" ? "✗ " : i.severity === "warning" ? "⚠ " : "ℹ "}{i.message}</div>)}
          </div>
        )}
      </main>
    </div>
  );
}
