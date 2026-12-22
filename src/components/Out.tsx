"use client";
import { say } from "@/agent/agent";
import { useT } from "@/lib/lang";
import { Cap, Toy } from "./Sticker";

/** The cursor sits in a plush window until you open a real one. */
export function Out() {
  const t = useT();
  return (
    <section id="out" className="out">
      <div className="out-in">
        <Toy name="window" className="out-toy" aria={t.out.cap} onPress={() => void say(t.out.cap)} tilt={-3} />
        <span className="perch perch-out" data-perch />
        <Cap className="cap-big out-cap" tilt={2}>{t.out.cap}</Cap>
      </div>
      <h2 className="tell" data-build="stick">{t.out.tell}</h2>
    </section>
  );
}
