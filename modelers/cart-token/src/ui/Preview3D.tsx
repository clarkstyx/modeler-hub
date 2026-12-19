import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Part } from "../core/types";

export type View = "front" | "back" | "side" | "perspective";
export interface Overlay {
  thickness: number;
  length: number;
  coinDiameter: number;
  safeDiameter: number;
  ringY: number;
}
interface Props {
  parts: Part[];
  view: View;
  /** Changes whenever a view button is pressed, so pressing the same view again re-centres. */
  viewToken: number;
  overlay: Overlay | null;
  showGuide: boolean;
  showMeasure: boolean;
}

function label(text: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "600 52px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#15171b";
  ctx.strokeText(text, 256, 48);
  ctx.fillStyle = "#ffd27a";
  ctx.fillText(text, 256, 48);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false, transparent: true }));
  sprite.scale.set(16, 3, 1);
  sprite.renderOrder = 10;
  return sprite;
}
function line(points: [number, number, number][], color: number, dashed = false): THREE.Line {
  const g = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p)));
  const m = dashed ? new THREE.LineDashedMaterial({ color, dashSize: 0.9, gapSize: 0.6, depthTest: false }) : new THREE.LineBasicMaterial({ color, depthTest: false });
  const l = new THREE.Line(g, m);
  if (dashed) l.computeLineDistances();
  l.renderOrder = 9;
  return l;
}

/**
 * Live preview drawn from the exact meshes that are exported. The token faces
 * the viewer (front up = +z), so "Back" simply looks at it from behind, the
 * way it looks when the real token is flipped over. Guides and measurements
 * are drawn here only and are never part of an export.
 */
export function Preview3D({ parts, view, viewToken, overlay, showGuide, showMeasure }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const ref = useRef<{ camera: THREE.PerspectiveCamera; controls: OrbitControls; group: THREE.Group; extras: THREE.Group } | null>(null);

  useEffect(() => {
    const el = host.current!;
    // preserveDrawingBuffer so a screenshot of the canvas (the hub's card picture, the order button) shows the model.
    // Smoothing comes from drawing at twice the size instead of the browser's own antialiasing: that
    // one lets the edge-on walls of QR squares on the far face flicker through as thin lines.
    const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.max(2, Math.min(3, window.devicePixelRatio)));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#1b1d22");
    const camera = new THREE.PerspectiveCamera(22, 1, 1, 4000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.minDistance = 60;
    controls.maxDistance = 600;
    // Lit so a face seen straight on shows its filament colour as picked (ambient + lamp ≈ 1).
    scene.add(new THREE.AmbientLight(0xffffff, 1.75));
    // The lamp rides on the camera so both faces are lit the same.
    const lamp = new THREE.DirectionalLight(0xffffff, 1.9);
    lamp.position.set(-0.4, 0.7, 1);
    camera.add(lamp);
    scene.add(camera);
    const group = new THREE.Group();
    const extras = new THREE.Group();
    scene.add(group, extras);
    ref.current = { camera, controls, group, extras };
    const resize = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();
    let raf = 0;
    const loop = () => { controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
    loop();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); renderer.dispose(); el.removeChild(renderer.domElement); };
  }, []);

  useEffect(() => {
    const s = ref.current;
    if (!s) return;
    for (const child of s.group.children) { const m = child as THREE.Mesh; m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    s.group.clear();
    for (const part of parts) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(Float32Array.from(part.mesh.positions), 3));
      g.setIndex(new THREE.Uint32BufferAttribute(part.mesh.indices, 1));
      g.computeVertexNormals();
      s.group.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: new THREE.Color(part.hex), flatShading: true })));
    }
  }, [parts]);

  useEffect(() => {
    const s = ref.current;
    if (!s) return;
    s.extras.clear();
    if (!overlay) return;
    const T = overlay.thickness;
    if (showGuide) {
      const r = overlay.safeDiameter / 2;
      const circle = (z: number) => {
        const pts: [number, number, number][] = [];
        for (let i = 0; i <= 96; i++) pts.push([r * Math.cos((i / 96) * 2 * Math.PI), r * Math.sin((i / 96) * 2 * Math.PI), z]);
        return line(pts, 0x39d0ff, true);
      };
      s.extras.add(circle(T + 0.03), circle(-0.03));
    }
    if (showMeasure) {
      const R = overlay.coinDiameter / 2, z = T + 0.03, top = overlay.length - R, x = R + 4, y = -R - 4;
      s.extras.add(line([[x, -R, z], [x, top, z]], 0xffd27a), line([[x - 1.2, -R, z], [x + 1.2, -R, z]], 0xffd27a), line([[x - 1.2, top, z], [x + 1.2, top, z]], 0xffd27a));
      s.extras.add(line([[-R, y, z], [R, y, z]], 0xffd27a), line([[-R, y - 1.2, z], [-R, y + 1.2, z]], 0xffd27a), line([[R, y - 1.2, z], [R, y + 1.2, z]], 0xffd27a));
      const a = label(`${overlay.length.toFixed(2)} mm`);
      a.position.set(x + 8.5, (top - R) / 2, z);
      const b = label(`⌀ ${overlay.coinDiameter.toFixed(2)} mm`);
      b.position.set(R + 9, y, z);
      const c = label(`${T.toFixed(2)} mm thick`);
      c.position.set(-R - 6, top - 4, z);
      s.extras.add(a, b, c);
    }
  }, [overlay?.thickness, overlay?.length, overlay?.coinDiameter, overlay?.safeDiameter, showGuide, showMeasure]);

  // Point the camera: straight at the front, straight at the back, edge-on, or at an angle.
  useEffect(() => {
    const s = ref.current;
    if (!s || !overlay) return;
    const R = overlay.coinDiameter / 2;
    const c = new THREE.Vector3(0, (overlay.length - 2 * R) / 2, overlay.thickness / 2);
    const dist = Math.max(overlay.length, overlay.coinDiameter) * 4.1;
    const dir = view === "front" ? [0, 0, 1] : view === "back" ? [0, 0, -1] : view === "side" ? [1, 0, 0.0001] : [-0.55, -0.5, 0.67];
    s.controls.target.copy(c);
    s.camera.position.copy(c).add(new THREE.Vector3(...dir).normalize().multiplyScalar(dist));
    // A tight depth range, so the thin token's two faces never bleed through each other.
    s.camera.near = dist * 0.2;
    s.camera.far = dist * 6;
    s.camera.updateProjectionMatrix();
    s.controls.update();
  }, [view, viewToken, overlay === null, overlay?.length, overlay?.coinDiameter]);

  return <div ref={host} className="preview" />;
}
