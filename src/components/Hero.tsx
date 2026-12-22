import { DOWNLOAD } from "@/data/links";
import { Shout } from "@/type/Shout";
import { Say } from "./Say";

export function Hero() {
  return (
    <section id="top" className="hero">
      <div className="arena">
        <Shout as="h1" rows={["YOUR MAC", "HAS TWO", "CURSORS"]} tall={["YOUR MAC", "HAS", "TWO", "CURSORS"]} height={[0.66, 0.56]} />
        <span className="perch perch-hero" data-perch />
      </div>
      <div className="hero-foot">
        <p className="lead">One is yours. The hairy one does what you say.</p>
        <ul className="says">
          <li><Say>louder</Say></li>
          <li><Say>what time is it in Tokyo</Say></li>
          <li><Say>close duplicate tabs</Say></li>
          <li><Say>set a timer for 1 minute</Say></li>
        </ul>
        <p className="plain">OpenSky is a Mac app. Press ⌥ Space, type or say what you want done, and carry on with what you were doing. <a href={DOWNLOAD}>Download the beta</a></p>
      </div>
    </section>
  );
}
