import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  CalendarClock,
  Check,
  Code2,
  Download,
  Monitor,
  Smartphone,
  Sparkles,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const RELEASE_AT = new Date("2026-11-05T21:31:00+03:00").getTime();

function getRemaining() {
  return Math.max(0, RELEASE_AT - Date.now());
}

function Countdown() {
  const [remaining, setRemaining] = useState(getRemaining);

  useEffect(() => {
    const tick = () => setRemaining(getRemaining());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const parts = useMemo(() => {
    const total = Math.floor(remaining / 1000);
    return {
      days: Math.floor(total / 86400),
      hours: Math.floor((total % 86400) / 3600),
      minutes: Math.floor((total % 3600) / 60),
      seconds: total % 60,
    };
  }, [remaining]);

  const unit = (value: number, label: string) => (
    <div className="min-w-[72px] rounded-2xl border border-white/10 bg-white/[0.045] px-3 py-4 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,.05)] sm:min-w-[94px]">
      <div className="text-2xl font-semibold tracking-tight sm:text-4xl">{String(value).padStart(2, "0")}</div>
      <div className="mt-1 text-[10px] uppercase tracking-[0.22em] text-white/40 sm:text-xs">{label}</div>
    </div>
  );

  return (
    <div className="mt-8 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
      {unit(parts.days, "Gün")}
      <span className="pb-6 text-white/20">:</span>
      {unit(parts.hours, "Saat")}
      <span className="pb-6 text-white/20">:</span>
      {unit(parts.minutes, "Dakika")}
      <span className="pb-6 text-white/20">:</span>
      {unit(parts.seconds, "Saniye")}
    </div>
  );
}

export default function Landing() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    document.title = "Mini AI — Yeni Nesil Mini Deneyimi";
  }, []);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#06070b] text-white selection:bg-cyan-400/30">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 -top-40 h-[520px] w-[520px] rounded-full bg-cyan-500/15 blur-[140px]" />
        <div className="absolute right-[-180px] top-[18%] h-[620px] w-[620px] rounded-full bg-blue-600/15 blur-[160px]" />
        <div className="absolute bottom-[-240px] left-[28%] h-[560px] w-[560px] rounded-full bg-violet-600/12 blur-[170px]" />
        <div
          className="absolute inset-0 opacity-[0.055]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage: "radial-gradient(ellipse at center, black 30%, transparent 78%)",
          }}
        />
      </div>

      <nav className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8 sm:py-7">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] shadow-[0_0_35px_rgba(34,211,238,.16)]">
            <Bot className="h-5 w-5 text-cyan-300" />
          </div>
          <div>
            <div className="text-base font-semibold tracking-tight">Mini AI</div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-white/35">Gelecek hazırlanıyor</div>
          </div>
        </div>
        <Link to="/app">
          <Button className="rounded-full border border-white/10 bg-white/[0.06] text-white hover:bg-white/10">
            Mini'yi Aç
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
      </nav>

      <section className="relative z-10 mx-auto max-w-5xl px-5 pb-20 pt-14 text-center sm:px-8 sm:pt-24">
        <div className={`mx-auto inline-flex items-center gap-2 rounded-full border border-cyan-300/15 bg-cyan-300/[0.06] px-4 py-2 text-xs text-cyan-100/75 backdrop-blur-xl transition-all duration-700 ${mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}>
          <span className="relative flex h-2 w-2">
            <span className="absolute h-full w-full animate-ping rounded-full bg-cyan-300/70" />
            <span className="relative h-2 w-2 rounded-full bg-cyan-300" />
          </span>
          Mini gelişmeye devam ediyor
        </div>

        <h1 className={`mx-auto mt-7 max-w-4xl text-5xl font-semibold leading-[1.02] tracking-[-0.045em] sm:text-7xl md:text-8xl transition-all duration-1000 ${mounted ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"}`}>
          Daha güçlü.
          <br />
          <span className="bg-gradient-to-r from-cyan-200 via-blue-400 to-violet-400 bg-clip-text text-transparent">
            Daha akıllı. Daha Mini.
          </span>
        </h1>

        <p className="mx-auto mt-7 max-w-2xl text-base leading-7 text-white/55 sm:text-lg">
          Yapay zekamız gelişmeye devam ediyor. Yepyeni arayüzümüz, daha güçlü
          deneyimimiz ve Mini'nin yeni nesil uygulamaları için hazırlanıyoruz.
        </p>

        <div className="mx-auto mt-10 max-w-3xl rounded-[28px] border border-white/10 bg-white/[0.035] p-5 shadow-2xl backdrop-blur-2xl sm:p-8">
          <div className="flex items-center justify-center gap-2 text-sm font-medium text-white/75">
            <CalendarClock className="h-4 w-4 text-cyan-300" />
            Yeni Mini deneyimine kalan süre
          </div>
          <Countdown />
          <p className="mt-5 text-xs text-white/35">
            Sayaç sunucuya veya sayfaya bağlı değil; gerçek zamana göre ilerler. Sayfayı kapatsan bile süre ilerlemeye devam eder.
          </p>
        </div>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link to="/app">
            <Button size="lg" className="h-13 rounded-full bg-white px-7 text-black shadow-[0_0_55px_rgba(255,255,255,.16)] hover:bg-white/90">
              Mevcut Mini'yi Kullan
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-6xl px-5 pb-24 sm:px-8">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { icon: Sparkles, title: "Yepyeni arayüz", text: "Mini'nin mevcut kimliğini koruyan, daha temiz ve modern bir deneyim." },
            { icon: Smartphone, title: "Mobil uygulama", text: "Mini'yi telefonda gerçek bir uygulama deneyimiyle kullanabileceğin sürüm." },
            { icon: Monitor, title: "Masaüstü uygulaması", text: "Windows ve diğer masaüstü platformları için hazırlanacak yeni Mini." },
          ].map((item) => (
            <div key={item.title} className="group relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.035] p-6 backdrop-blur-xl transition hover:-translate-y-1 hover:bg-white/[0.055]">
              <div className="mb-5 grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.05]">
                <item.icon className="h-5 w-5 text-cyan-300" />
              </div>
              <h2 className="text-xl font-semibold">{item.title}</h2>
              <p className="mt-2 text-sm leading-6 text-white/45">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-5xl px-5 pb-28 sm:px-8">
        <div className="relative overflow-hidden rounded-[32px] border border-white/10 bg-gradient-to-br from-cyan-400/[0.08] via-white/[0.035] to-violet-500/[0.08] p-7 sm:p-12">
          <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />
          <div className="absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl" />
          <div className="relative">
            <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-cyan-200/65">
              <Zap className="h-4 w-4" />
              Mini 2.0 hazırlıkları
            </div>
            <h2 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-5xl">
              Bu sadece bir bekleme ekranı değil.
            </h2>
            <p className="mt-5 max-w-2xl text-base leading-7 text-white/50">
              Mini'nin arkasındaki sistem gelişmeye devam ediyor. Yeni arayüz,
              mobil uygulama ve masaüstü uygulaması aynı deneyimin parçaları olacak.
              Hedefimiz daha hızlı, daha güçlü ve daha bütünleşik bir Mini.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {[
                "Yepyeni Mini arayüzü",
                "Mobil uygulama",
                "Masaüstü uygulaması",
                "Daha gelişmiş yapay zeka deneyimi",
              ].map((text) => (
                <div key={text} className="flex items-center gap-3 rounded-2xl border border-white/8 bg-black/10 px-4 py-3 text-sm text-white/65">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-cyan-300/10">
                    <Check className="h-3.5 w-3.5 text-cyan-300" />
                  </span>
                  {text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/5 px-5 py-8 text-center text-xs text-white/30">
        <div className="flex items-center justify-center gap-2">
          <Code2 className="h-3.5 w-3.5" />
          Mini AI · Geliştirilmeye devam ediyor
        </div>
        <div className="mt-2">Yeni deneyim için geri sayım devam ediyor.</div>
      </footer>
    </main>
  );
}
