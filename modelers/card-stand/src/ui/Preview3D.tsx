import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Layout } from "../core/layout";
import type { Part } from "../core/types";
import { bodyOf, type BodyId } from "../geometry/buildCard";

interface Props {
  parts: Part[];
  layout: Layout | null;
  /** −1 = flat as printed, 0…3 = standing at that angle. */
  stop: number;
  showPhone: boolean;
  resetToken: number;
}

/** Phone drawn for scale when the stand is open (landscape, a typical 6.5-inch phone). */
const PHONE = { long: 158, short: 76, thick: 9 };

/** Live preview drawn from the exact meshes that are exported; the open views only turn each part about its hinge. */
export function Preview3D({ parts, layout, stop, showPhone, resetToken }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const ref = useRef<{ camera: THREE.PerspectiveCamera; controls: OrbitControls; group: THREE.Group } | null>(null);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#1b1d22");
    const camera = new THREE.PerspectiveCamera(35, 1, 1, 4000);
    camera.up.set(0, 0, 1);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x404040, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.3);
    key.position.set(-80, -160, 260);
    scene.add(key);
    const grid = new THREE.GridHelper(300, 30, 0x3a3f4a, 0x2a2e36);
    grid.rotation.x = Math.PI / 2;
    grid.position.set(40, 27, -0.02);
    scene.add(grid);
    const group = new THREE.Group();
    scene.add(group);
    ref.current = { camera, controls, group };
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
    s.group.clear();
    if (!layout || !parts.length) return;
    const open = layout.stops[stop];
    const hinge: Record<BodyId, { x: number; z: number; deg: number }> = {
      BASE: { x: 0, z: 0, deg: 0 },
      LIP: { x: layout.lip.x, z: layout.lip.z, deg: open ? layout.lip.stopDeg : 0 },
      PANEL: { x: layout.panel.x, z: layout.panel.z, deg: open ? open.angle : 0 },
      PROP: { x: layout.prop.x, z: layout.prop.z, deg: open ? open.prop : 0 },
    };
    const pivots = {} as Record<BodyId, THREE.Group>;
    for (const id of Object.keys(hinge) as BodyId[]) {
      const h = hinge[id];
      const g = new THREE.Group();
      g.position.set(h.x, 0, h.z);
      g.rotation.y = (-h.deg * Math.PI) / 180;
      s.group.add(g);
      pivots[id] = g;
    }
    for (const part of parts) {
      const id = bodyOf(part.name), h = hinge[id];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(Float32Array.from(part.mesh.positions), 3));
      geo.setIndex(new THREE.Uint32BufferAttribute(part.mesh.indices, 1));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(part.hex), roughness: 0.6, flatShading: true }));
      mesh.position.set(-h.x, 0, -h.z);
      pivots[id].add(mesh);
    }
    if (open && showPhone) {
      const t = (open.angle * Math.PI) / 180, half = layout.T / 2;
      // Back of the phone on the panel's front face, bottom edge on the shelf.
      const fx = layout.panel.x - half * Math.sin(t), fz = layout.panel.z + half * Math.cos(t);
      const along = (layout.T - fz) / Math.sin(t);
      const g = new THREE.Group();
      g.position.set(fx + along * Math.cos(t), layout.W / 2, layout.T);
      g.rotation.y = -t;
      const phone = new THREE.Mesh(
        new THREE.BoxGeometry(PHONE.short, PHONE.long, PHONE.thick),
        new THREE.MeshStandardMaterial({ color: 0x9aa3b2, transparent: true, opacity: 0.35, roughness: 0.4, depthWrite: false }),
      );
      phone.position.set(PHONE.short / 2, 0, PHONE.thick / 2);
      g.add(phone);
      s.group.add(g);
    }
  }, [parts, layout, stop, showPhone]);

  useEffect(() => {
    const s = ref.current;
    if (!s || !layout) return;
    const open = stop >= 0;
    const phone = open && showPhone;
    const c = new THREE.Vector3(layout.L / 2 - (open ? 8 : 0), layout.W / 2, phone ? 34 : open ? 20 : 0);
    const r = phone ? 250 : 150;
    s.controls.target.copy(c);
    // Open: seen from the front, a little to one side, so the lip, the panel and the kickstand all show.
    if (open) s.camera.position.set(c.x - r * 0.62, c.y - r * 0.95, c.z + r * 0.5);
    else s.camera.position.set(c.x, c.y - 85, c.z + 142);
    s.camera.far = r * 40;
    s.camera.updateProjectionMatrix();
    s.controls.update();
  }, [resetToken, stop >= 0, showPhone, !!layout]);

  return <div ref={host} className="preview" />;
}
