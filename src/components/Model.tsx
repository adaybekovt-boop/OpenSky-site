"use client";
import { useState } from "react";
import { Shout } from "@/type/Shout";

const OUT = ["the text of your command", "the last few things you both said", "the names of your apps", "the active window, as text or a picture, when you ask about the screen"];
const IN = ["your voice, recognised on the Mac and not saved", "your keys, kept in Keychain", "passwords and card numbers, which it never types", "windows of password managers, which it never reads"];

export function Model() {
  const [local, setLocal] = useState(true);
  return (
    <section id="model" className="model" data-local={local}>
      <div className="mac">
        <Shout rows={["STAYS HOME"]} tall={["STAYS", "HOME"]} height={[0.24, 0.24]} />
        <span className="perch perch-model" data-perch />
        <ul className="things">
          {IN.map((t) => <li key={t}>{t}</li>)}
          {local && OUT.map((t) => <li key={t}>{t}</li>)}
        </ul>
        <div className="switch-row">
          <button type="button" role="switch" aria-checked={local} className="switch" onClick={() => setLocal(!local)}>
            <span className="track"><span className="knob" /></span>
            Only on this Mac
          </button>
          <p className="plain">Commands from the phrasebook never need a model. For anything else you can add your own key for OpenAI, Anthropic, Google Gemini, Groq, xAI or NVIDIA, point it at your own server, or run Ollama or LM Studio on the same Mac.</p>
        </div>
      </div>
      <div className="out">
        <h3>{local ? "The model gets nothing" : "The model gets"}</h3>
        {!local && <ul className="things">{OUT.map((t) => <li key={t}>{t}</li>)}</ul>}
      </div>
    </section>
  );
}
