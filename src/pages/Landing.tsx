import { useEffect, useMemo, useState } from "react";
import { Bot, CalendarClock, Monitor, Smartphone, Sparkles } from "lucide-react";

const RELEASE_AT = new Date("2026-11-05T21:31:00+03:00").getTime();

function getRemaining() { return Math.max(0, RELEASE_AT - Date.now()); }

function Countdown() {
  const [remaining, setRemaining] = useState(getRemaining);
  useEffect(() => {
    const id = window.setInterval(() => setRemaining(getRemaining()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const p = useMemo(() => {
    const s = Math.floor(remaining / 1000);
    return { d: Math.floor(s/86400), h: Math.floor((s%86400)/3600), m: Math.floor((s%3600)/60), s: s%60 };
  }, [remaining]);
  const item = (n:number, label:string) => (
    <div className="w-[68px] rounded-xl border border-stone-800/80 bg-stone-900/70 px-2 py-3 sm:w-[82px]">
      <div className="text-2xl font-semibold tracking-tight text-stone-100 sm:text-3xl">{String(n).padStart(2,"0")}</div>
      <div className="mt-1 text-[9px] uppercase tracking-[.18em] text-stone-500">{label}</div>
    </div>
  );
  return <div className="mt-5 flex items-center justify-center gap-1.5 sm:gap-2">
    {item(p.d,"gün")}<span className="pb-5 text-stone-700">:</span>
    {item(p.h,"saat")}<span className="pb-5 text-stone-700">:</span>
    {item(p.m,"dk")}<span className="pb-5 text-stone-700">:</span>
    {item(p.s,"sn")}
  </div>;
}

export default function Landing() {
  const [mounted,setMounted]=useState(false);
  useEffect(()=>{ setMounted(true); document.title="Mini AI"; },[]);
  return (
    <main className="fixed inset-0 overflow-hidden bg-[#121212] text-stone-100">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-28 -top-32 h-80 w-80 rounded-full bg-cyan-500/[0.08] blur-[110px]" />
        <div className="absolute -right-24 top-1/3 h-96 w-96 rounded-full bg-blue-600/[0.07] blur-[130px]" />
        <div className="absolute bottom-[-180px] left-1/3 h-96 w-96 rounded-full bg-violet-600/[0.06] blur-[130px]" />
      </div>

      <div className={`relative z-10 flex h-full w-full flex-col items-center px-5 transition-opacity duration-700 ${mounted ? "opacity-100" : "opacity-0"}`}>
        <header className="flex w-full max-w-3xl items-center justify-center pt-7 sm:pt-10">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl border border-stone-800 bg-stone-900 shadow-lg">
              <Bot className="h-4.5 w-4.5 text-stone-200" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight">Mini</span>
          </div>
        </header>

        <section className="flex min-h-0 flex-1 w-full max-w-3xl flex-col items-center justify-center text-center pb-4 sm:pb-6">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-stone-800 bg-stone-900/70 px-3.5 py-1.5 text-[11px] text-stone-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,.6)]" />
            Mini geliştirilmeye devam ediyor
          </div>

          <h1 className="max-w-2xl text-[32px] font-semibold leading-[1.02] tracking-[-.045em] sm:text-5xl md:text-6xl">
            Yapay zekamız
            <br />
            <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400 bg-clip-text text-transparent">
              gelişmeye devam ediyor.
            </span>
          </h1>

          <p className="mt-3 max-w-xl text-xs leading-5 text-stone-400 sm:text-sm">
            Yepyeni bir arayüz ve daha güçlü bir Mini deneyimi için çalışıyoruz.
            Mobil uygulama ve masaüstü uygulaması da yolda.
          </p>

          <div className="mt-4 w-full max-w-xl rounded-2xl border border-stone-800 bg-stone-900/60 p-4 shadow-2xl backdrop-blur-xl sm:p-5">
            <div className="flex items-center justify-center gap-2 text-xs font-medium text-stone-300 sm:text-sm">
              <CalendarClock className="h-4 w-4 text-cyan-300" />
              Yeni Mini deneyimine kalan süre
            </div>
            <Countdown />
            <div className="mt-4 text-[10px] text-stone-600">
              Geri sayım gerçek zamana göre ilerler ve sayfayı kapatsan bile durmaz.
            </div>
          </div>

          <div className="mt-3 w-full max-w-xl">
            <div className="mb-2.5 flex items-center justify-center gap-2 text-[11px] font-medium text-stone-300 sm:text-xs">
              <Smartphone className="h-3.5 w-3.5 text-cyan-300" />
              Mobil arayüzümüz
            </div>
            <div
              className="pointer-events-none relative mx-auto w-full max-w-[250px] overflow-hidden rounded-[20px] sm:max-w-[280px] border border-stone-700/80 bg-stone-950 shadow-[0_20px_70px_rgba(0,0,0,.45)] select-none"
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
            >
              <img
                src="https://i.ibb.co/WNm74m75/Screenshot-2026-10-05-21-38-29-700.jpg"
                alt="Mini mobil arayüzümüz"
                className="block h-auto w-full select-none object-contain"
                draggable={false}
              />
              <div className="absolute inset-0 bg-transparent" />
            </div>
            <div className="mt-1 flex items-center justify-center gap-2 text-[9px] text-stone-600">
              <span className="flex items-center gap-1"><Sparkles className="h-3 w-3" /> Yeni arayüz</span>
              <span>•</span>
              <span className="flex items-center gap-1"><Monitor className="h-3 w-3" /> Masaüstü sürümü de geliyor</span>
            </div>
          </div>

          <p className="mt-5 max-w-lg text-[11px] leading-5 text-stone-600">
            Mini daha yeni başlıyor. Bu süre boyunca sistemimizi geliştirmeye,
            deneyimi iyileştirmeye ve yeni uygulamalarımızı hazırlamaya devam edeceğiz.
          </p>
        </section>

        <footer className="pb-3 text-[9px] text-stone-600 sm:pb-4">
          Mini AI · Yeni deneyim hazırlanıyor
        </footer>
      </div>
    </main>
  );
}