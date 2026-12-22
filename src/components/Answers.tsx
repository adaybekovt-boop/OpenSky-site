"use client";
import { agent, undo, type Entry, type Status } from "@/agent/agent";
import { useStore } from "@/lib/store";
import { Say } from "./Say";

const ROWS: { status: Status; means: string; get: string }[] = [
  { status: "Done", means: "It looked afterwards and the result is there.", get: "volume 30" },
  { status: "Not verified", means: "The key press went out, but it could not see what came of it. Look for yourself.", get: "open github" },
  { status: "Draft ready", means: "Written, not sent.", get: "email dima that the site is live" },
  { status: "Partly done", means: "Some of it happened. The answer says how much.", get: "delete selected" },
  { status: "Dry run", means: "You asked for the plan only.", get: "shut down the mac" },
];

export function Answers() {
  const log = useStore(agent, (s) => s.log);
  const other = log.filter((e) => !ROWS.some((r) => r.status === e.status));
  return (
    <section id="answers" className="answers">
      <div className="answers-head">
        <h2 className="lead">It has five ways to answer. Yours from this visit are filed under them.</h2>
        <span className="perch perch-answers" data-perch />
      </div>
      <dl>
        {ROWS.map((r) => {
          const mine = log.filter((e) => e.status === r.status);
          return (
            <div className="row" key={r.status} data-has={mine.length > 0 || undefined}>
              <dt>{r.status}</dt>
              <dd>
                <p className="plain">{r.means}</p>
                {mine.length ? <Entries list={mine} /> : <p className="empty"><Say>{r.get}</Say>{r.status === "Partly done" && " and stop it halfway"}</p>}
              </dd>
            </div>
          );
        })}
      </dl>
      {other.length > 0 && <div className="others"><Entries list={other} status /></div>}
    </section>
  );
}

function Entries({ list, status }: { list: Entry[]; status?: boolean }) {
  return (
    <ul className="entries">
      {list.slice(0, 4).map((e) => (
        <li key={e.id}>
          <b>{e.said}</b> <span>{e.undone ? "Undone." : `${status ? `${e.status}. ` : ""}${e.line}`}</span>
          {e.undo && !e.undone && <button type="button" className="say" onClick={() => undo(e)}>undo</button>}
        </li>
      ))}
      {list.length > 4 && <li>and {list.length - 4} more</li>}
    </ul>
  );
}
