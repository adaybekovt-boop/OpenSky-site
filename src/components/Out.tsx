"use client";
import { say } from "@/agent/agent";
import { Cap, Toy } from "./Sticker";

/** The cursor sits in a plush window until you open a real one. */
export function Out() {
  return (
    <section id="out" className="out">
      <div className="out-in">
        <Toy name="window" className="out-toy" aria="Open a window" onPress={() => void say("open a window")} tilt={-3} />
        <span className="perch perch-out" data-perch />
        <Cap className="cap-big out-cap" tilt={2}>open a window</Cap>
      </div>
      <h2 className="tell" data-build="stick">It works in your other apps too.</h2>
    </section>
  );
}
