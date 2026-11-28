import { useEffect, useMemo, useRef, useState } from "react";
import { CARD, CARD_STYLE_LABELS, DECO_LABELS, DEFAULT_PARAMS, FONT_LABELS, ICON_LABELS, LIMITS, PATTERN_LABELS, PRESETS, TEXT_TURN_LABELS, type CardParams, type CardStyle, type DecoStyle, type FontId, type IconId, type PatternId, type TextTurn } from "../core/params";
import { parseRecipe, toRecipe } from "../core/recipe";
import type { Artwork } from "../core/types";
import { readProjectFrom3MF } from "../export/threeMF";
import { GeometryClient } from "../pipeline/client";
import type { GenerateResult } from "../pipeline/generate";
import { parseSvgArtwork } from "./loadArtwork";
import { downloadBytes, safeName } from "./download";
import { Choice, Colour, Num, Section } from "./controls";
import { Preview3D } from "./Preview3D";

const STORAGE_KEY = "card-stand:v1";

function loadSaved(): CardParams {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    if (s) return parseRecipe(s);
  } catch { /* ignore */ }
  return { ...DEFAULT_PARAMS };
}

export default function App() {
  const [params, setParams] = useState<CardParams>(loadSaved);
  const [art, setArt] = useState<Artwork | null>(null);
  const [result, setResult] = useState<GenerateResult | null>(null);
  /** −1 = flat as printed; 0…3 = standing at that groove. */
  const [stop, setStop] = useState(2);
  const [showPhone, setShowPhone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState(0);
  const client = useMemo(() => new GeometryClient(), []);
  const seq = useRef(0);
  const set = <K extends keyof CardParams>(k: K, v: CardParams[K]) => setParams((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    const id = ++seq.current;
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const r = await client.generate(params, art);
        if (id !== seq.current) return;
        setResult(r.result);
        setError(null);
      } catch (e) {
        if (id === seq.current) setError((e as Error).message);
      } finally {
        if (id === seq.current) setBusy(false);
      }
    }, 250);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(toRecipe(params))); } catch { /* ignore */ }
    return () => clearTimeout(t);
  }, [params, art, client]);
  useEffect(() => () => client.dispose(), [client]);

  const title = safeName(`card-stand-${params.line1 || "plain"}`);
  const canExport = !!result?.exportable && !busy;
  const stops = result?.layout?.stops ?? [];
  const decorated = params.decoStyle !== "none";
  const oneColour = params.panelColor === params.baseColor && params.propColor === params.baseColor;

  const save = async (make: () => Promise<Uint8Array>, filename: string, mime: string) => {
    try {
      const r = await downloadBytes(await make(), filename, mime);
      setNote(r === "declined" ? "Download cancelled." : null);
    } catch (e) { setError((e as Error).message); }
  };
  const download3mf = () => save(async () => (await client.export3mf(params, title)).bytes, `${title}.3mf`, "model/3mf");
  const downloadStl = () => save(async () => (await client.exportStl(title)).bytes, `${title}.stl`, "model/stl");
  const downloadZip = () => save(async () => (await client.exportZip(params, title)).bytes, `${title}.zip`, "application/zip");
  const saveSettings = () => save(async () => new TextEncoder().encode(JSON.stringify(toRecipe(params), null, 2)), `${title}-settings.json`, "application/json");
  const openFile = async (file: File) => {
    try {
      const name = file.name.toLowerCase();
      if (name.endsWith(".svg")) {
        setArt(parseSvgArtwork(await file.text(), file.name));
        setParams((p) => ({ ...p, icon: "svg", decoStyle: p.decoStyle === "none" ? "inlay" : p.decoStyle }));
      } else {
        const json = name.endsWith(".3mf") ? readProjectFrom3MF(new Uint8Array(await file.arrayBuffer())) : await file.text();
        if (!json) throw new Error("This 3MF has no saved settings. Only files downloaded from this app reopen.");
        setParams(parseRecipe(json));
      }
      setError(null);
    } catch (e) { setError((e as Error).message); }
  };
  const fileInput = (accept: string) => <input type="file" accept={accept} onChange={(e) => { const f = e.target.files?.[0]; if (f) openFile(f); e.target.value = ""; }} />;
  const textField = (label: string, key: "line1" | "line2", placeholder: string) => (
    <label className="field"><div className="row"><span>{label}</span></div>
      <input className="text-input" value={params[key]} maxLength={40} onChange={(e) => set(key, e.target.value)} placeholder={placeholder} /></label>
  );

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><span className="dot" /><div><h1>Card Stand</h1><small>A phone stand the size of a bank card · Valencia Modelers</small></div></div>

        <Section title="1 · Pick a look">
          <div className="presets">
            {PRESETS.map((pr) => (
              <button key={pr.id} onClick={() => setParams((p) => ({ ...p, ...pr.set }))}>
                <b><span className="swatch" style={{ background: pr.set.baseColor }} />{pr.set.patternColor && pr.set.decoStyle === "inlay" && <span className="swatch" style={{ background: pr.set.patternColor }} />}{pr.label}</b><small>{pr.blurb}</small>
              </button>
            ))}
          </div>
          <small className="hint">A look sets the shape, pattern, text and colours. Change anything below afterwards.</small>
        </Section>

        <Section title="2 · What is on the card">
          <Choice label="Card shape" value={params.cardStyle} set={(v) => set("cardStyle", v as CardStyle)} options={(Object.keys(CARD_STYLE_LABELS) as CardStyle[]).map((s) => ({ value: s, label: CARD_STYLE_LABELS[s] }))} />
          <Choice label="Style" value={params.decoStyle} set={(v) => set("decoStyle", v as DecoStyle)} options={(Object.keys(DECO_LABELS) as DecoStyle[]).map((s) => ({ value: s, label: DECO_LABELS[s] }))} />
          {decorated && <>
            <Choice label="Pattern" value={params.pattern} set={(v) => set("pattern", v as PatternId)} options={(Object.keys(PATTERN_LABELS) as PatternId[]).map((s) => ({ value: s, label: PATTERN_LABELS[s] }))} />
            {textField("Big line", "line1", "YOUR NAME")}
            <Num label="Big line: letter height" value={params.line1Size} set={(v) => set("line1Size", v)} {...LIMITS.line1Size} />
            {textField("Small line", "line2", "POCKET PHONE STAND")}
            <Num label="Small line: letter height" value={params.line2Size} set={(v) => set("line2Size", v)} {...LIMITS.line2Size} />
            <Choice label="Font" value={params.font as string} set={(v) => set("font", v as FontId)} options={Object.keys(FONT_LABELS).map((f) => ({ value: f, label: FONT_LABELS[f] }))} />
            <Choice label="Text direction" value={params.textTurn} set={(v) => set("textTurn", v as TextTurn)} options={(Object.keys(TEXT_TURN_LABELS) as TextTurn[]).map((s) => ({ value: s, label: TEXT_TURN_LABELS[s] }))} />
            <Choice label="Picture" value={params.icon} set={(v) => set("icon", v as IconId)} options={(Object.keys(ICON_LABELS) as IconId[]).map((s) => ({ value: s, label: ICON_LABELS[s] }))} />
            {params.icon === "svg" && <>
              <label className="field"><span>SVG with filled shapes (up to 3 colours)</span><br />{fileInput(".svg,image/svg+xml")}</label>
              {art && <div className="btns"><span>{art.name}</span><button onClick={() => setArt(null)}>Remove</button></div>}
            </>}
            {params.icon !== "none" && <Num label="Picture size" value={params.iconSize} set={(v) => set("iconSize", v)} {...LIMITS.iconSize} />}
          </>}
        </Section>

        {decorated && <Section title="3 · Move things" open={false}>
          <small className="hint">Measured from the middle of the card. Left is the phone end. Colour is left out on the gaps and hinges.</small>
          <Num label="Big line: left / right" value={params.line1X} set={(v) => set("line1X", v)} {...LIMITS.line1X} />
          <Num label="Big line: down / up" value={params.line1Y} set={(v) => set("line1Y", v)} {...LIMITS.line1Y} />
          <Num label="Small line: left / right" value={params.line2X} set={(v) => set("line2X", v)} {...LIMITS.line2X} />
          <Num label="Small line: down / up" value={params.line2Y} set={(v) => set("line2Y", v)} {...LIMITS.line2Y} />
          {params.icon !== "none" && <>
            <Num label="Picture: left / right" value={params.iconX} set={(v) => set("iconX", v)} {...LIMITS.iconX} />
            <Num label="Picture: down / up" value={params.iconY} set={(v) => set("iconY", v)} {...LIMITS.iconY} />
          </>}
        </Section>}

        <Section title="4 · Colours">
          <Colour label="Card" value={params.baseColor} set={(v) => setParams((p) => (oneColour ? { ...p, baseColor: v, panelColor: v, propColor: v } : { ...p, baseColor: v }))} />
          <label className="field"><input type="checkbox" checked={!oneColour} onChange={(e) => setParams((p) => (e.target.checked ? { ...p, panelColor: "#F2B33D" } : { ...p, panelColor: p.baseColor, propColor: p.baseColor }))} /> Different colours for the moving parts</label>
          {!oneColour && <>
            <Colour label="Panel" value={params.panelColor} set={(v) => set("panelColor", v)} />
            <Colour label="Kickstand and lip" value={params.propColor} set={(v) => set("propColor", v)} />
          </>}
          {params.decoStyle === "inlay" && <>
            {params.pattern !== "none" && <Colour label="Pattern" value={params.patternColor} set={(v) => set("patternColor", v)} />}
            <Colour label="Text" value={params.textColor} set={(v) => set("textColor", v)} />
            {params.icon !== "none" && params.icon !== "svg" && <Colour label="Picture" value={params.iconColor} set={(v) => set("iconColor", v)} />}
          </>}
        </Section>

        <Section title="5 · The stand" open={false}>
          <Num label="Thickest phone, with its case" value={params.phone} set={(v) => set("phone", v)} {...LIMITS.phone} />
          <Num label="Front lip height" value={params.lipHeight} set={(v) => set("lipHeight", v)} {...LIMITS.lipHeight} />
          <Num label="Shallowest angle" value={params.angleLow} set={(v) => set("angleLow", v)} {...LIMITS.angleLow} unit="°" />
          <Num label="Steepest angle" value={params.angleHigh} set={(v) => set("angleHigh", v)} {...LIMITS.angleHigh} unit="°" />
          <Num label="How many angles" value={params.angleCount} set={(v) => set("angleCount", Math.round(v))} {...LIMITS.angleCount} unit="" hint="One groove under the panel for each, spaced evenly between the two." />
        </Section>

        <Section title="6 · Fit and printer" open={false}>
          <small className="hint">Change these only after a test print.</small>
          <Num label="Card thickness" value={params.thickness} set={(v) => set("thickness", v)} {...LIMITS.thickness} />
          <Num label="Gap between the parts" value={params.gap} set={(v) => set("gap", v)} {...LIMITS.gap} hint="Parts fused together: go up. Too loose: go down." />
          <Num label="Hinge clearance" value={params.pivotClear} set={(v) => set("pivotClear", v)} {...LIMITS.pivotClear} hint="Hinges stuck: go up. Wobbly: go down." />
          <Num label="Colour depth" value={params.inlayDepth} set={(v) => set("inlayDepth", v)} {...LIMITS.inlayDepth} />
          <Num label="Layer height" value={params.layerHeight} set={(v) => set("layerHeight", v)} {...LIMITS.layerHeight} />
          <Num label="Kickstand hinge position" value={params.propPivot} set={(v) => set("propPivot", v)} {...LIMITS.propPivot} />
          <Num label="Groove width" value={params.grooveWidth} set={(v) => set("grooveWidth", v)} {...LIMITS.grooveWidth} />
        </Section>

        <Section title="7 · Download">
          <div className="btns">
            <button className="primary" onClick={download3mf} disabled={!canExport}>3MF (colours set)</button>
            <button onClick={downloadStl} disabled={!canExport}>STL</button>
            <button onClick={downloadZip} disabled={!canExport}>Everything (ZIP, STL per colour)</button>
          </div>
          <div className="btns">
            <button onClick={saveSettings}>Save settings</button>
            <label className="field"><span>Open settings / saved 3MF</span><br />{fileInput(".json,.3mf")}</label>
            <button onClick={() => { setParams({ ...DEFAULT_PARAMS }); setArt(null); }}>Reset</button>
          </div>
          <small className="hint">Print flat as placed, top face up: no supports, no brim, do not scale. Afterwards push the three flaps up from underneath to free them.</small>
          <div className="note">Not print-tested yet. Print one and check the hinges move before making many.</div>
        </Section>
      </aside>

      <main className="main">
        <Preview3D parts={result?.parts ?? []} layout={result?.layout ?? null} stop={stops.length ? Math.min(stop, stops.length - 1) : -1} showPhone={showPhone} resetToken={resetToken} />
        <div className="toolbar">
          <button className={stop < 0 ? "on" : ""} onClick={() => setStop(-1)}>Flat (as printed)</button>
          {stops.map((s, i) => <button key={i} className={stop === i ? "on" : ""} onClick={() => setStop(i)}>{s.angle.toFixed(0)}°</button>)}
          {stop >= 0 && <button className={showPhone ? "on" : ""} onClick={() => setShowPhone((v) => !v)}>Phone</button>}
          <button onClick={() => setResetToken((t) => t + 1)}>Reset view</button>
        </div>
        {(busy || error || note) && <div className="status">{error ? `Error: ${error}` : busy ? "Building…" : note}</div>}
        <div className="readout">
          <b>Card stand</b>
          <table><tbody>
            <tr><td>Size</td><td className="v">{CARD.length} × {CARD.width.toFixed(0)} × {params.thickness} mm</td></tr>
            {stops.length > 0 && <tr><td>Angles</td><td className="v">{stops.map((s) => `${s.angle.toFixed(0)}°`).join(" · ")}</td></tr>}
            <tr><td>Phone</td><td className="v">up to {params.phone} mm thick</td></tr>
            {result && result.grams > 0 && <tr><td>Plastic</td><td className="v">about {result.grams.toFixed(0)} g</td></tr>}
            {result && result.colours.length > 0 && <tr><td>Filaments</td><td className="v">{result.colours.map((c) => <span key={c} className="swatch" style={{ background: c }} />)}{result.colours.length}</td></tr>}
            {result && <tr><td>Checks</td><td className="v">{result.exportable ? `✓ ${result.meshesChecked} parts watertight, none touching` : "✗ see problems"}</td></tr>}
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
