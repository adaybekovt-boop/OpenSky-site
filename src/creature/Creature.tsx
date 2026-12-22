"use client";
// The one WebGL canvas. It draws when the stage tells it to and never on its own.
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { drawn } from "@/draw/store";
import { isNight, srgb } from "@/lib/sky";
import { world } from "@/lib/world";
import { Body } from "./body";
import { brain } from "./brain";
import { stage } from "./stage";

function Animal() {
  const { advance, camera, size, gl, setDpr } = useThree();
  const body = useMemo(() => new Body(), []);
  const sky = useMemo(() => new THREE.Color(), []);
  const pace = useRef({ last: 0, sum: 0, n: 0, dpr: 0 });

  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = 20;
    cam.position.set(0, 0, size.height / 2 / Math.tan((10 * Math.PI) / 180));
    cam.near = 10;
    cam.far = cam.position.z * 2;
    cam.updateProjectionMatrix();
    const dpr = Math.min(devicePixelRatio, 1.75, Math.sqrt(3.6e6 / (size.width * size.height)));
    pace.current.dpr = dpr;
    setDpr(dpr);
  }, [camera, size, setDpr]);

  useEffect(() => {
    stage.draw = (t) => advance(t);
    stage.snap = () => {
      advance(performance.now());
      const src = gl.domElement;
      const r = src.width / innerWidth;
      const side = brain.size * 1.35;
      const out = document.createElement("canvas");
      out.width = out.height = 460;
      const c = out.getContext("2d")!;
      c.fillStyle = `rgb(${srgb(world.get().hour).map((v) => Math.round(v * 255)).join()})`;
      c.fillRect(0, 0, 460, 460);
      c.drawImage(src, (brain.x - side / 2) * r, (brain.y - side / 2) * r, side * r, side * r, 0, 0, 460, 460);
      const { toy, state } = drawn.get();
      const pic = document.querySelector<HTMLImageElement>(".mine img");
      if (toy && pic && state === "held") {
        c.save();
        c.translate(300, 268);
        c.rotate(0.14);
        c.drawImage(pic, 0, 0, 170, 170);
        for (const e of toy.eyes) for (const [r, col, dx] of [[e.r, "#fff", 0], [e.r * 0.5, "#111", -e.r * 0.3]] as const) { c.fillStyle = col; c.beginPath(); c.arc((e.x + dx) * 1.7, (e.y + dx) * 1.7, r * 1.7, 0, 7); c.fill(); }
        c.restore();
      }
      return out.toDataURL("image/webp", 0.9);
    };
    brain.ready = true;
    return () => {
      stage.draw = stage.snap = null;
      body.dispose();
    };
  }, [advance, body, gl]);

  useFrame(() => {
    const now = performance.now();
    const p = pace.current;
    const dt = now - p.last;
    p.last = now;
    // Long frames in a row mean the GPU is behind: thin the coat, then the pixels.
    if (dt < 900) {
      p.sum += dt;
      if (++p.n >= 30 || (p.n > 4 && p.sum > 500)) {
        const slow = p.sum / p.n;
        if (slow > 24) {
          const cut = slow > 60 ? 0.5 : 0.72;
          if (body.maxShells > 16) body.maxShells = Math.max(16, body.maxShells * cut);
          else if (p.dpr > 0.75) setDpr((p.dpr = Math.max(0.75, p.dpr * 0.8)));
        }
        p.sum = p.n = 0;
      }
    }
    const h = world.get().hour;
    sky.setRGB(...srgb(h), THREE.SRGBColorSpace);
    body.update(size.width, size.height, gl.getPixelRatio(), sky, isNight(h));
  });
  return <primitive object={body.group} />;
}

export default function Creature() {
  return (
    <Canvas flat frameloop="never" resize={{ scroll: false }} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <Animal />
    </Canvas>
  );
}
