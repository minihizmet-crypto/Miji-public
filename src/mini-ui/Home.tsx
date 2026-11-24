import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Coffee, GraduationCap, Lightbulb, PenLine, Code } from "lucide-react";
import Composer from "./Composer";
import { LOGO } from "./ui";
import { createChat, useStore } from "./store";
import { send } from "./chat";
import { generateInChat } from "./media";
import { useMini } from "./ctx";

const CHIPS = [
  { t: "Yaz", i: PenLine, p: "Bana yardım et: şunu yazmak istiyorum — " },
  { t: "Öğren", i: GraduationCap, p: "Bana şunu basitçe öğret: " },
  { t: "Kodla", i: Code, p: "Şu işi yapan bir kod yaz: " },
  { t: "Günlük hayat", i: Coffee, p: "Günlük hayatımda şu konuda tavsiye ver: " },
  { t: "Mini'nin seçimi", i: Lightbulb, p: "Bugün bana ilginç ve işe yarar bir şey öner." },
];

export default function Home() {
  const nav = useNavigate();
  const { user } = useMini();
  const { settings } = useStore();
  const [seed, setSeed] = useState("");
  const [project, setProject] = useState<string | null>(null);
  const name = settings.nickname.trim() || user.name;
  const start = (text: string, a: any[]) => {
    const c = createChat("Yeni sohbet", project);
    nav(`/yeni/sohbet/${c.id}`);
    send(c.id, text, a);
  };
  return (
    <div className="m-home">
      <div className="m-hi"><img src={LOGO} alt="" />Hoş geldin, {name}</div>
      <Composer onSend={start} onGenerate={(t) => { const c = createChat("Yeni sohbet", project); nav(`/yeni/sohbet/${c.id}`); generateInChat(c.id, t); }} initial={seed} autoFocus project={project} onProject={setProject} onVoice={() => window.dispatchEvent(new CustomEvent("mini-voice", { detail: null }))} />
      <div className="m-chips">
        {CHIPS.map((c) => <button key={c.t} onClick={() => setSeed(c.p + (seed === c.p ? " " : ""))}><c.i className="m-ic" />{c.t}</button>)}
      </div>
    </div>
  );
}
