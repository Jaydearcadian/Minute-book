import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { bus } from "../lib/bus.js";
import { rng } from "../lib/spring.js";
import { faceCanvas, CERAMICS } from "../lib/faces.js";

const night = { bg: new THREE.Color("#070A0F"), lamp: new THREE.Color("#E9B66B"), mon: new THREE.Color("#CFE6FF") };
const post = { bg: new THREE.Color("#3B2412"), lamp: new THREE.Color("#FFB45A"), mon: new THREE.Color("#FFE2B8") };

function radialTex() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function smokeTex(seed) {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); const R = rng(seed);
  for (let i = 0; i < 60; i++) {
    const x = 40 + R() * 176, y = 50 + R() * 156, r = 20 + R() * 60, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(150,165,190,${0.05 + R() * 0.07})`); gr.addColorStop(1, "rgba(150,165,190,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function wispTex() {
  const c = document.createElement("canvas"); c.width = 128; c.height = 160; const g = c.getContext("2d");
  g.shadowColor = "rgba(230,240,250,.9)"; g.shadowBlur = 18; g.fillStyle = "#F2F6FA";
  g.beginPath(); g.moveTo(64, 14); g.bezierCurveTo(22, 14, 12, 50, 14, 76); g.bezierCurveTo(16, 110, 36, 130, 54, 146);
  g.bezierCurveTo(64, 154, 80, 152, 86, 140); g.bezierCurveTo(74, 136, 76, 126, 84, 120); g.bezierCurveTo(108, 104, 116, 84, 114, 64);
  g.bezierCurveTo(112, 34, 96, 14, 64, 14); g.fill(); g.shadowBlur = 0;
  g.fillStyle = "#4B5563"; g.beginPath(); g.ellipse(48, 66, 7, 10, 0, 0, 7); g.ellipse(80, 66, 7, 10, 0, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// pin 1's sheet: a lathe profile that breathes and drips in the vertex shader
function Ghost({ position }) {
  const eyes = useRef(), body = useRef(), uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  const geo = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 90; i++) {
      const tt = i / 90, y = 1.95 - tt * 3.6;
      const r = y > 1.3 ? 0.6 * Math.sqrt(Math.max(0, 1 - ((y - 1.3) / 0.65) ** 2)) : 0.6 + (1.3 - y) * 0.2;
      pts.push(new THREE.Vector2(Math.max(r, 0.001), y));
    }
    return new THREE.LatheGeometry(pts, 140);
  }, []);
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#C9D5DE", roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = uniforms.uTime;
      s.fragmentShader = "varying float vH;\n" + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        diffuseColor.rgb *= mix(vec3(0.56, 0.6, 0.7), vec3(1.0), smoothstep(-1.6, 0.9, vH));`);
      s.vertexShader = "uniform float uTime;\nvarying float vH;\n" + s.vertexShader.replace("#include <begin_vertex>", `
        vH = position.y;
        vec3 transformed = vec3(position);
        float ang = atan(position.z, position.x);
        float low = smoothstep(1.2, -1.65, position.y);
        float wave = sin(position.y * 5.0 + uTime * 1.3 + ang * 3.0) * 0.035 + sin(ang * 9.0 - uTime * 0.7) * 0.02;
        transformed.xz *= 1.0 + wave * low + sin(uTime * 1.1) * 0.012;
        float drip = pow(abs(sin(ang * 6.0 + 1.7)), 14.0) + 0.6 * pow(abs(sin(ang * 11.0 + 0.4)), 20.0);
        transformed.y -= low * low * low * drip * (0.34 + 0.07 * sin(uTime * 0.9 + ang));
      `);
    };
    return m;
  }, [uniforms]);
  const squint = useRef(0);
  useFrame((state, dt) => {
    uniforms.uTime.value += dt;
    squint.current += ((bus.scene.squint || 0) - squint.current) * Math.min(1, dt * 14);
    const p = state.pointer;
    if (eyes.current) {
      eyes.current.position.x += (p.x * 0.045 - eyes.current.position.x) * Math.min(1, dt * 14);
      eyes.current.position.y += (1.42 + p.y * 0.03 - eyes.current.position.y) * Math.min(1, dt * 14);
      eyes.current.scale.y = 1 - 0.82 * squint.current;
    }
    if (body.current) body.current.rotation.z = Math.sin(uniforms.uTime.value * 0.6) * 0.012 - squint.current * 0.04;
  });
  return (
    <group position={position} ref={body}>
      <mesh geometry={geo} material={mat} castShadow />
      <mesh position={[0, 1.38, 0.5]} scale={[0.25, 0.29, 0.13]}><sphereGeometry args={[1, 32, 24]} /><meshBasicMaterial color="#07080B" /></mesh>
      <mesh position={[-0.03, 1.12, 0.58]} scale={[0.035, 0.12, 0.03]}><sphereGeometry args={[1, 12, 10]} /><meshBasicMaterial color="#07080B" /></mesh>
      <group ref={eyes} position={[0, 1.42, 0]}>
        <mesh position={[-0.085, 0, 0.635]} scale={[0.042, 0.052, 0.015]} renderOrder={2}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#F4F8FB" toneMapped={false} depthTest={false} /></mesh>
        <mesh position={[0.085, 0, 0.635]} scale={[0.042, 0.052, 0.015]} renderOrder={2}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#F4F8FB" toneMapped={false} depthTest={false} /></mesh>
      </group>
    </group>
  );
}

const faceCache = {};
function faceTex(kind) {
  if (!faceCache[kind]) { const t = new THREE.CanvasTexture(faceCanvas(kind)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; faceCache[kind] = t; }
  return faceCache[kind];
}

function Mug({ position, rotation, kind, ceramic, scale, row, dropFrom }) {
  const g = useRef(), [hot, setHot] = useState(false);
  const fall = useRef(dropFrom ? { y: dropFrom, v: 0 } : null);
  useFrame((_, dt) => {
    if (!g.current) return;
    const f = fall.current;
    if (f) {
      f.v -= 14 * dt; f.y += f.v * dt;
      if (f.y <= position[1]) { f.y = position[1]; f.v = -f.v * 0.38; if (Math.abs(f.v) < 0.3) fall.current = null; }
      g.current.position.y = f.y;
    }
    const s = scale * (hot ? 1.1 : 1);
    g.current.scale.setScalar(g.current.scale.x + (s - g.current.scale.x) * Math.min(1, dt * 12));
    g.current.rotation.z += ((hot ? -0.12 : rotation[2]) - g.current.rotation.z) * Math.min(1, dt * 10);
  });
  const enter = (e) => { e.stopPropagation(); setHot(true); bus.scene.tip && bus.scene.tip(row, e.nativeEvent); document.body.style.cursor = "help"; };
  const leave = () => { setHot(false); bus.scene.tip && bus.scene.tip(null); document.body.style.cursor = ""; };
  return (
    <group ref={g} position={dropFrom ? [position[0], dropFrom, position[2]] : position} rotation={rotation} scale={scale} onPointerOver={enter} onPointerOut={leave}
      onPointerMove={(e) => bus.scene.tip && bus.scene.tip(row, e.nativeEvent)}>
      <mesh castShadow receiveShadow><cylinderGeometry args={[0.16, 0.15, 0.34, 28]} /><meshStandardMaterial color={ceramic} roughness={0.5} /></mesh>
      <mesh position={[0, 0.171, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.138, 24]} /><meshStandardMaterial color="#2B190F" roughness={0.2} /></mesh>
      <mesh position={[0.165, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><torusGeometry args={[0.075, 0.022, 10, 18, Math.PI]} /><meshStandardMaterial color={ceramic} roughness={0.5} /></mesh>
      <mesh position={[0, -0.01, 0.152]}><planeGeometry args={[0.24, 0.24]} /><meshBasicMaterial map={faceTex(kind)} transparent depthWrite={false} /></mesh>
    </group>
  );
}

function spots(n, seed) {
  const R = rng(seed), out = [];
  let tries = 0;
  while (out.length < n && tries++ < 4000) {
    const x = -3.4 + R() * 7.0, z = -0.9 + R() * (x < -0.3 ? 2.9 : 2.2);
    if (x < -0.3 && z < 0.55) continue;  // behind the copy: keep the fine print readable
    if (z < 0.4 && x > 0.45 && x < 2.15) continue;   // the ghost
    if (z > -0.05 && z < 0.85 && x > -0.15 && x < 1.05) continue;  // the monitor
    if (z > 0.6 && z < 1.3 && x > -0.25 && x < 1.3) continue; // where the slip lands
    if (out.some(([a, , b]) => Math.hypot(a - x, b - z) < 0.32)) continue;
    out.push([x, 0.14, z]);
  }
  return out.sort((a, b) => a[2] - b[2]);
}

function Mugs({ rows }) {
  const list = useMemo(() => {
    const sp = spots(rows.length, 6), R = rng(9);
    return rows.map((row, i) => ({ row, kind: row.kind, ceramic: CERAMICS[Math.floor(R() * CERAMICS.length)],
      position: sp[i] || [0, -5, 0], rotation: [0, -0.5 + R() * 1.0, (R() - 0.5) * 0.06], scale: 0.72 + R() * 0.1 }));
  }, [rows]);
  const [extra, setExtra] = useState([]);
  useEffect(() => {
    bus.scene.dropMug = (row) => setExtra((xs) => [...xs, { row, kind: row.kind, ceramic: "#ECE8DF", position: [0.15 + (xs.length % 4) * 0.3, 0.14, 1.0 - (xs.length % 2) * 0.2], rotation: [0, -0.3, 0], scale: 0.86, dropFrom: 2.4 }]);
    return () => { bus.scene.dropMug = null; };
  }, []);
  return <group>{list.concat(extra).map((m, i) => <Mug key={i} {...m} />)}</group>;
}

function Wisps() {
  const tex = useMemo(wispTex, []), refs = useRef([]);
  const list = useMemo(() => { const R = rng(11); return Array.from({ length: 9 }, () => ({ x: -0.2 + R() * 3.9, y: 0.7 + R() * 2.2, z: -2.4 + R() * 1.3, s: 0.2 + R() * 0.3, ph: R() * 6 })); }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((sp, i) => { if (!sp) return; const w = list[i]; sp.position.y = w.y + Math.sin(t * 0.6 + w.ph) * 0.12; sp.position.x = w.x + Math.sin(t * 0.25 + w.ph) * 0.16; sp.material.rotation = Math.sin(t * 0.5 + w.ph) * 0.15; });
  });
  return <group>{list.map((w, i) => <sprite key={i} ref={(el) => (refs.current[i] = el)} position={[w.x, w.y, w.z]} scale={[w.s * 0.8, w.s, 1]}><spriteMaterial map={tex} transparent opacity={0.42} depthWrite={false} /></sprite>)}</group>;
}

function Smoke() {
  const texs = useMemo(() => [smokeTex(3), smokeTex(17), smokeTex(29)], []), refs = useRef([]);
  const list = useMemo(() => [[-2.4, 2.6, -3.2, 7], [1.8, 3.0, -3.6, 8], [0, 2.1, -2.6, 6], [-3.6, 1.4, -2.2, 5], [3.4, 1.8, -2.4, 6]], []);
  useFrame(({ clock }) => { const t = clock.elapsedTime; refs.current.forEach((m, i) => { if (m) { m.position.x = list[i][0] + Math.sin(t * 0.05 + i) * 0.5; m.material.rotation = t * 0.01 * (i % 2 ? 1 : -1); } }); });
  return <group>{list.map(([x, y, z, s], i) => <sprite key={i} ref={(el) => (refs.current[i] = el)} position={[x, y, z]} scale={[s, s * 0.7, 1]}><spriteMaterial map={texs[i % 3]} transparent opacity={0.9} depthWrite={false} /></sprite>)}</group>;
}

function Rig() {
  const { camera, scene, size } = useThree();
  const lamp = useRef(), mon = useRef(), haze = useRef(), hazeTex = useMemo(radialTex, []);
  const v = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => { scene.background = night.bg.clone(); scene.fog = new THREE.Fog(night.bg.clone(), 7, 16); }, [scene]);
  useFrame((state, dt) => {
    const k = Math.min(1, dt * 2.2), p = state.pointer, tgt = bus.mood === "post" ? post : night, narrow = size.width < 760;
    const baseX = narrow ? 0.7 : -0.1, baseZ = narrow ? 8.0 : 6.4;
    camera.position.x += (baseX + p.x * 0.5 - camera.position.x) * Math.min(1, dt * 3);
    camera.position.y += (1.6 + p.y * 0.2 - camera.position.y) * Math.min(1, dt * 3);
    camera.position.z += (baseZ - camera.position.z) * Math.min(1, dt * 3);
    camera.lookAt(narrow ? 0.75 : 0.2, narrow ? 1.15 : 0.95, 0);
    scene.background.lerp(tgt.bg, k); scene.fog.color.lerp(tgt.bg, k);
    if (lamp.current) { lamp.current.color.lerp(tgt.lamp, k); lamp.current.intensity += ((bus.mood === "post" ? 34 : 18) - lamp.current.intensity) * k; }
    if (mon.current) mon.current.color.lerp(tgt.mon, k);
    if (haze.current) haze.current.material.color.lerp(tgt.lamp, k);
    // where the slip lands, in CSS px, for the HTML overlay
    const el = bus.scene.overlay;
    if (el) { v.set(0.5, 0.06, 0.95).project(camera); el.style.setProperty("--ax", ((v.x + 1) / 2 * size.width).toFixed(1) + "px"); el.style.setProperty("--ay", ((1 - v.y) / 2 * size.height).toFixed(1) + "px"); }
  });
  return (
    <group>
      <ambientLight intensity={0.42} color="#9FB0C8" />
      <hemisphereLight args={["#B8C8DC", "#141A24", 0.55]} />
      <directionalLight position={[-2, 3, 5]} intensity={0.32} color="#C9D6E6" />
      <pointLight ref={lamp} position={[1.3, 1.6, -1.6]} intensity={18} distance={9} decay={1.6} color="#E9B66B" castShadow />
      <pointLight position={[0.9, 0.95, 0.7]} intensity={2.2} distance={4.2} decay={1.5} color="#F0C487" />
      <pointLight ref={mon} position={[0.5, 0.62, 0.42]} intensity={3.2} distance={2.6} decay={1.3} color="#CFE6FF" />
      <sprite ref={haze} position={[1.15, 1.15, -1.9]} scale={[6.5, 5, 1]}><spriteMaterial map={hazeTex} color="#E9B66B" transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      <sprite position={[0.9, 0.62, -0.05]} scale={[2.0, 1.5, 1]}><spriteMaterial map={hazeTex} color="#CFE6FF" transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  );
}

function Desk() {
  return (
    <group>
      <mesh position={[0, -0.11, 0.6]} receiveShadow><boxGeometry args={[10, 0.16, 4.4]} /><meshStandardMaterial color="#1A212C" roughness={0.85} /></mesh>
      <group position={[0.3, 0.44, 0.5]} rotation={[0, 2.05, 0]} scale={0.62}>
        <mesh castShadow><boxGeometry args={[1.55, 1.0, 0.09]} /><meshStandardMaterial color="#2A3444" roughness={0.42} /></mesh>
        <mesh position={[0, 0.02, -0.12]}><boxGeometry args={[0.9, 0.62, 0.16]} /><meshStandardMaterial color="#242D3B" roughness={0.5} /></mesh>
        {[-0.24, -0.12, 0, 0.12, 0.24].map((x) => <mesh key={x} position={[x, 0.16, -0.205]}><boxGeometry args={[0.05, 0.22, 0.01]} /><meshStandardMaterial color="#05070A" /></mesh>)}
        <mesh position={[0, 0, 0.047]}><planeGeometry args={[1.45, 0.9]} /><meshBasicMaterial color="#CFE6FF" toneMapped={false} /></mesh>
        <mesh position={[0, -0.6, -0.04]}><boxGeometry args={[0.14, 0.34, 0.08]} /><meshStandardMaterial color="#0C1017" /></mesh>
        <mesh position={[0, -0.75, -0.04]}><cylinderGeometry args={[0.32, 0.34, 0.03, 32]} /><meshStandardMaterial color="#0C1017" /></mesh>
      </group>
      <mesh position={[-0.6, -0.025, 0.95]} rotation={[-Math.PI / 2, 0, 0.18]}><planeGeometry args={[0.6, 0.42]} /><meshStandardMaterial color="#E6EDF2" roughness={0.9} /></mesh>
      <mesh position={[-0.53, -0.02, 1.0]} rotation={[-Math.PI / 2, 0, 0.05]}><planeGeometry args={[0.58, 0.4]} /><meshStandardMaterial color="#F3F6F8" roughness={0.9} /></mesh>
    </group>
  );
}

export default function Scene({ rows, onReady, active = true }) {
  return (
    <Canvas shadows="percentage" flat dpr={[1, 1.75]} camera={{ position: [0, 1.15, 6.0], fov: 34 }} gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={() => onReady && onReady("three.js r" + THREE.REVISION)} frameloop={bus.reduce ? "demand" : active ? "always" : "never"}>
      <Rig />
      <Smoke />
      <Desk />
      <Ghost position={[1.25, -0.32, -0.5]} />
      <Mugs rows={rows} />
      <Wisps />
    </Canvas>
  );
}
