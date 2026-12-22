"use client";
// The app's own cues (Resources/Sounds). Same policy: silent for clicks and cancellations, one cue per result,
// and the "heard you" tick only if the result takes longer than 180 ms.
import { loudness } from "./world";
import { asset } from "./asset";

export type Cue = "heard" | "done" | "error" | "question" | "sticker";
let ctx: AudioContext | null = null;
const buffers = new Map<Cue, Promise<AudioBuffer | null>>();

function load(cue: Cue): Promise<AudioBuffer | null> {
  let b = buffers.get(cue);
  if (!b) {
    b = fetch(asset(`/sounds/${cue}.m4a`)).then((r) => r.arrayBuffer()).then((d) => ctx!.decodeAudioData(d)).catch(() => null);
    buffers.set(cue, b);
  }
  return b;
}

export async function play(cue: Cue, scale = 1) {
  const level = loudness() / 100;
  if (!level || typeof AudioContext === "undefined" || !navigator.userActivation?.hasBeenActive) return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  const buf = await load(cue);
  if (!buf) return;
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = level * level * 0.7 * scale;
  src.buffer = buf;
  src.connect(gain).connect(ctx.destination);
  src.start();
}

let grain: AudioBuffer | null = null;
/** One tooth of a zipper. There is no recording: a zipper sounds as fast as you pull it. */
export function tooth(pitch: number) {
  const level = loudness() / 100;
  if (!level || typeof AudioContext === "undefined" || !navigator.userActivation?.hasBeenActive) return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  if (!grain) {
    const n = Math.round(ctx.sampleRate * 0.014);
    grain = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = grain.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  }
  const src = ctx.createBufferSource();
  const band = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  band.type = "bandpass";
  band.frequency.value = 2600 * pitch;
  band.Q.value = 1.4;
  gain.gain.value = level * level * 0.55;
  src.buffer = grain;
  src.playbackRate.value = pitch;
  src.connect(band).connect(gain).connect(ctx.destination);
  src.start();
}
