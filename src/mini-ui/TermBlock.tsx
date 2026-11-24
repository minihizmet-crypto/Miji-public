import { ChevronRight, SquareTerminal } from "lucide-react";
import type { ToolRun } from "./store";

export function TermBlock({ run }: { run: ToolRun }) {
  const label = run.running ? "Komut çalışıyor…" : "Bir komut çalıştırdı";
  const bad = !run.running && (run.exit !== 0 || !!run.err);
  return (
    <details className="m-src m-term" open={run.running || undefined}>
      <summary><ChevronRight className="m-ic" style={{ width: 12, height: 12 }} /><SquareTerminal className="m-ic" style={{ width: 13, height: 13 }} />{label}{run.where === "tarayici" ? " · tarayıcıda" : ""}</summary>
      <div className="m-termbox">
        <div className="m-termlab">{run.lang}</div>
        <pre className="m-termcode"><code>{run.code}</code></pre>
        {!run.running && <>
          <div className="m-termlab">Çıktı{typeof run.exit === "number" ? ` · çıkış kodu ${run.exit}` : ""}</div>
          <pre className={`m-termout ${bad ? "bad" : ""}`}>{[run.out, run.err].filter(Boolean).join("\n") || "(çıktı yok)"}</pre>
        </>}
      </div>
    </details>
  );
}

