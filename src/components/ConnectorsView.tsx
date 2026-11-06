// "Özelleştir" ekranı: Keşfet / Bağlayıcılar / Beceriler (Gemini'deki bağlayıcılar ekranı gibi).
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Check, HardDrive, House, Image as ImageIcon, Mail, MapPin, Music, Play, Plus, Search, ShieldCheck, Smartphone, Store, Users, X, Youtube } from "lucide-react";
import { toast } from "sonner";
import { askLocation, disconnectGoogle, getGoogle, getMaps, setMaps, setYoutube, startGoogleAuth, youtubeOn } from "@/lib/connectors";

type Item = { id: string; title: string; desc: string; icon: any; real?: boolean };
const REAL: Item[] = [
  { id: "google", title: "Google Workspace", desc: "Yalnızca sahibi için · Gmail ve Drive'ını salt okunur bağla", icon: Mail, real: true },
  { id: "maps", title: "Haritalar", desc: "OpenStreetMap: yer arama, yol tarifi, harita kartı · konum paylaşımı isteğe bağlı", icon: MapPin, real: true },
  { id: "youtube", title: "YouTube", desc: "Herkese açık videolar ve kanallar: arama, izlenme sayıları, ayrıntılar", icon: Youtube, real: true },
];
const SOON: Item[] = [
  { id: "photos", title: "Google Fotoğraflar", desc: "Fotoğraflarını kullanarak kişiselleştir", icon: ImageIcon },
  { id: "search", title: "Arama hizmetleri", desc: "Arama, Haritalar, Alışveriş, Haberler", icon: Search },
  { id: "home", title: "Google Home", desc: "Işıklar ve anahtarlar gibi akıllı ev cihazlarını yönet", icon: House },
  { id: "ytm", title: "YouTube Music", desc: "En sevdiğin şarkıları, sanatçıları dinle", icon: Music },
  { id: "play", title: "Google Play", desc: "Uygulama ve oyun keşfet", icon: Play },
  { id: "biz", title: "Google İşletme Profili", desc: "İşletme profilini Mini ile yönet", icon: Store },
  { id: "contacts", title: "Kişiler", desc: "Kişilerine göre kişiselleştirilmiş yanıtlar", icon: Users },
  { id: "spotify", title: "Spotify", desc: "En sevdiğin şarkıları çal", icon: Smartphone },
];

export function ConnectorsView({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<"discover" | "connectors" | "skills">("discover");
  const [g, setG] = useState(getGoogle());
  const [yt, setYt] = useState(youtubeOn());
  const [mp, setMp] = useState(!getMaps()?.off);
  const [sheet, setSheet] = useState(false);
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false);
  const on = (id: string) => (id === "google" ? !!g : id === "youtube" ? yt : id === "maps" ? mp : false);
  const match = (i: Item) => !q.trim() || (i.title + " " + i.desc).toLowerCase().includes(q.trim().toLowerCase());

  const toggleYt = () => { const n = !yt; setYoutube(n); setYt(n); toast.success(n ? "YouTube bağlayıcısı açıldı" : "YouTube bağlayıcısı kapatıldı"); };
  const toggleMaps = async () => {
    if (mp) { setMaps({ off: true }); setMp(false); return toast.success("Haritalar kapatıldı"); }
    const pos = await askLocation();
    setMaps(pos || {});
    setMp(true);
    toast.success(pos ? "Haritalar açık (konumun ~1 km hassasiyetle kullanılır)" : "Haritalar açık (konum izni yok; yer adıyla arayabilirsin)");
  };
  const press = (i: Item) => {
    if (!i.real) return toast("Yakında");
    if (i.id === "youtube") return toggleYt();
    if (i.id === "maps") return toggleMaps();
    setSheet(true);
  };

  const Row = ({ i }: { i: Item }) => {
    const Ic = i.icon;
    const active = on(i.id);
    return (
      <div className="flex items-center gap-4 py-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-stone-100 text-stone-700 dark:bg-[#2a2b2e] dark:text-[#d8d4cb]"><Ic size={22} /></span>
        <button className="min-w-0 flex-1 text-left" onClick={() => press(i)}>
          <span className="block truncate text-[17px] text-stone-900 dark:text-[#ececec]">{i.title}</span>
          <span className="block truncate text-[14px] text-stone-500 dark:text-[#9aa0a6]">{i.id === "google" && g?.email ? g.email : i.desc}</span>
        </button>
        {i.real ? (
          <button onClick={() => press(i)} aria-label={active ? "Bağlı" : "Bağla"} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${active ? "bg-blue-600 text-white" : "text-stone-800 hover:bg-stone-100 dark:text-[#ececec] dark:hover:bg-[#2a2b2e]"}`}>
            {active ? <Check size={20} /> : <Plus size={24} />}
          </button>
        ) : (
          <span className="shrink-0 rounded-full bg-stone-100 px-3 py-1 text-[12px] text-stone-500 dark:bg-[#2a2b2e] dark:text-[#9aa0a6]">Yakında</span>
        )}
      </div>
    );
  };
  const list = (items: Item[]) => items.filter(match).map((i) => <Row key={i.id} i={i} />);
  const connected = REAL.filter((i) => on(i.id));
  const inactive = [...REAL.filter((i) => !on(i.id)), ...SOON];

  return createPortal(
    <div className="fixed inset-0 z-[124] flex flex-col overflow-hidden bg-[#FAFAF9] text-stone-900 dark:bg-[#131314] dark:text-[#ececec]" style={{ animation: "mini-fade .2s ease-out" }}>
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between px-4 pb-2 pt-4">
        <button onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-stone-200/60 dark:hover:bg-[#2a2b2e]" aria-label="Geri"><ArrowLeft size={24} /></button>
        {searching ? (
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Bağlayıcılarda ara" className="mx-3 h-10 flex-1 rounded-full bg-stone-200/60 px-4 outline-none dark:bg-[#2a2b2e]" />
        ) : <span />}
        <button onClick={() => { setSearching(!searching); if (searching) setQ(""); }} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-stone-200/60 dark:hover:bg-[#2a2b2e]" aria-label="Ara">{searching ? <X size={22} /> : <Search size={22} />}</button>
      </div>
      <div className="mx-auto flex w-full max-w-2xl gap-2 px-4 pb-4">
        {([["discover", "Keşfet"], ["connectors", "Bağlayıcılar"], ["skills", "Beceriler"]] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`h-11 rounded-full px-5 text-[16px] ${tab === id ? "bg-stone-200/80 text-stone-900 dark:bg-[#2c2d30] dark:text-[#ececec]" : "text-stone-500 dark:text-[#9aa0a6]"}`}>{label}</button>
        ))}
      </div>
      <div className="mx-auto min-h-0 w-full max-w-2xl flex-1 overflow-y-auto px-4 pb-10">
        {tab === "discover" && (
          <>
            <h1 className="mt-4 text-[30px] font-normal leading-tight">Sohbetlerini özelleştir</h1>
            <p className="mb-6 mt-1 text-[17px] text-stone-500 dark:text-[#9aa0a6]">Mini'yi çalışma şeklinize göre özelleştirin</p>
            <div className="mb-1 text-[17px] text-stone-500 dark:text-[#9aa0a6]">Günlük araçlar</div>
            {list(REAL)}
            <div className="mb-1 mt-8 text-[17px] text-stone-500 dark:text-[#9aa0a6]">Yakında gelecekler</div>
            {list(SOON.slice(0, 4))}
          </>
        )}
        {tab === "connectors" && (
          <>
            {connected.length > 0 && <div className="mb-1 mt-2 text-[15px] text-stone-500 dark:text-[#9aa0a6]">Etkin</div>}
            {list(connected)}
            <div className="mb-1 mt-4 text-[15px] text-stone-500 dark:text-[#9aa0a6]">Etkin değil</div>
            {list(inactive)}
          </>
        )}
        {tab === "skills" && <div className="mt-20 text-center text-stone-500 dark:text-[#9aa0a6]">Beceriler yakında</div>}
      </div>

      {sheet && (
        <div className="absolute inset-0 z-10 flex items-end justify-center" style={{ animation: "mini-fade .15s ease-out" }}>
          <div className="absolute inset-0 bg-black/40" onClick={() => setSheet(false)} />
          <div className="relative w-full max-w-2xl rounded-t-[32px] bg-white px-6 pb-8 pt-3 dark:bg-[#1f1f1e]" style={{ animation: "mini-sheet-up .25s cubic-bezier(.2,.8,.2,1)" }}>
            <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-stone-300 dark:bg-[#4a4a48]" />
            <div className="mb-1 flex items-center gap-3 text-[20px] font-medium"><ShieldCheck size={24} className="text-blue-600" />Google Workspace</div>
            {g ? (
              <>
                <p className="my-3 text-[16px] text-stone-600 dark:text-[#c4c7c5]">Bağlı hesap: <b>{g.email || "Google hesabı"}</b>. Mini, ajan görevlerinde Gmail ve Drive'da arama yapıp okuyabilir.</p>
                <button onClick={async () => { await disconnectGoogle(); setG(null); setSheet(false); toast.success("Google bağlantısı kesildi ve yetki iptal edildi"); }} className="mt-2 h-12 w-full rounded-full border border-red-300 text-[16px] text-red-600">Bağlantıyı kes</button>
              </>
            ) : (
              <>
                <ul className="my-3 flex list-disc flex-col gap-1.5 pl-5 text-[16px] text-stone-600 dark:text-[#c4c7c5]">
                  <li>Gmail'de e-posta arama ve okuma</li>
                  <li>Drive'da dosya arama ve okuma</li>
                  <li><b>Salt okunur:</b> e-posta göndermez, silmez, dosya değiştirmez</li>
                  <li>İstediğin an buradan kesebilirsin</li>
                </ul>
                <button onClick={startGoogleAuth} className="mt-2 h-12 w-full rounded-full bg-stone-900 text-[16px] font-medium text-white dark:bg-white dark:text-stone-900">Google ile bağlan</button>
                <button onClick={() => setSheet(false)} className="mt-2 h-12 w-full rounded-full text-[16px] text-stone-600 dark:text-[#c4c7c5]">Vazgeç</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
