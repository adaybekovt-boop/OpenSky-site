"use client";
// The one WebGL canvas. It draws when the stage tells it to and never on its own.
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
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
    brain.ready = true;
    return () => {
      stage.draw = null;
      body.dispose();
    };
  }, [advance, body]);

  useFrame(() => {
    const now = performance.now();
    const p = pace.current;
    const dt = now - p.last;
    p.last = now;
    // Long frames in a row mean the GPU is behind: thin the coat, then the pixels.
    if (dt < 120) {
      p.sum += dt;
      if (++p.n === 45) {
        if (p.sum / 45 > 24) {
          if (body.maxShells > 20) body.maxShells = Math.max(20, body.maxShells * 0.72);
          else if (p.dpr > 1) setDpr((p.dpr = Math.max(1, p.dpr * 0.8)));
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
