import { DOWNLOAD } from "@/data/links";
import { Shout } from "@/type/Shout";

export function Hero() {
  return (
    <section id="top" className="hero">
      <div className="arena">
        <Shout as="h1" rows={["YOUR MAC HAS", "TWO CURSORS"]} tall={["YOUR MAC", "HAS TWO", "CURSORS"]} height={[0.3, 0.3]} />
        <span className="perch perch-hero" data-perch />
      </div>
      <p className="line what" data-build="stick">OpenSky is a Mac app. Say what you want and the fluffy one does it. The other one stays yours.</p>
      <a className="get get-hero" href={DOWNLOAD} data-build="stick">Download for Mac</a>
    </section>
  );
}
