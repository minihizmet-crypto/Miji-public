import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Monitor, Smartphone } from "lucide-react";

const RELEASE_AT = new Date("2026-11-05T21:31:00+03:00").getTime();

function getRemaining() {
  return Math.max(0, RELEASE_AT - Date.now());
}

function Countdown() {
  const [remaining, setRemaining] = useState(getRemaining);

  useEffect(() => {
    const id = window.setInterval(() => setRemaining(getRemaining()), 1000);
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

  return (
    <div className="mt-4 flex items-center justify-center gap-2 sm:gap-3">
      {[
        [parts.days, "gün"],
        [parts.hours, "saat"],
        [parts.minutes, "dakika"],
        [parts.seconds, "saniye"],
      ].map(([value, label], index) => (
        <div key={label} className="flex items-center gap-2 sm:gap-3">
          <div className="min-w-[58px] text-center sm:min-w-[72px]">
            <div className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
              {String(value).padStart(2, "0")}
            </div>
            <div className="mt-0.5 text-[9px] text-muted-foreground sm:text-[10px]">
              {label}
            </div>
          </div>
          {index < 3 && <span className="text-muted-foreground/40">:</span>}
        </div>
      ))}
    </div>
  );
}

export default function Landing() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    document.title = "Mini";
  }, []);

  return (
    <main className={`fixed inset-0 overflow-hidden bg-background text-foreground transition-opacity duration-500 ${mounted ? "opacity-100" : "opacity-0"}`}>
      <div className="flex h-full min-h-0 flex-col">
        <header className="shrink-0 px-5 pt-5 sm:px-8 sm:pt-7">
          <div className="mx-auto max-w-3xl text-sm font-medium tracking-tight">
            Mini
          </div>
        </header>

        <section className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-5 pb-3 text-center sm:px-8">
          <div className="w-full max-w-2xl">
            <p className="text-sm text-muted-foreground sm:text-base">
              Yapay zekamız gelişmeye devam ediyor.
            </p>

            <h1 className="mt-2 text-3xl font-medium tracking-tight sm:text-5xl">
              Yepyeni Mini arayüzü çok yakında.
            </h1>

            <p className="mx-auto mt-3 max-w-lg text-xs leading-5 text-muted-foreground sm:text-sm">
              Daha sade, daha güçlü ve Mini'nin yeni deneyimine uygun bir arayüz
              üzerinde çalışıyoruz. Mobil ve masaüstü uygulamalarımız da geliyor.
            </p>

            <div className="mx-auto mt-5 w-full max-w-md">
              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <CalendarClock className="h-3.5 w-3.5" />
                Yayına kalan süre
              </div>
              <Countdown />
            </div>

            <div className="mx-auto mt-5 w-full max-w-[260px] sm:max-w-[285px]">
              <div className="mb-2 text-xs text-muted-foreground">
                Mobil arayüzümüz
              </div>
              <div
                className="pointer-events-none overflow-hidden rounded-[20px] border border-border bg-card select-none"
                onContextMenu={(e) => e.preventDefault()}
                onDragStart={(e) => e.preventDefault()}
              >
                <img
                  src="https://i.ibb.co/WNm74m75/Screenshot-2026-10-05-21-38-29-700.jpg"
                  alt="Mini mobil arayüzümüz"
                  className="block h-auto w-full select-none object-contain"
                  draggable={false}
                />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-center gap-4 text-[10px] text-muted-foreground sm:text-xs">
              <span className="flex items-center gap-1.5">
                <Smartphone className="h-3 w-3" />
                Mobil uygulama
              </span>
              <span className="text-border">•</span>
              <span className="flex items-center gap-1.5">
                <Monitor className="h-3 w-3" />
                Masaüstü uygulaması
              </span>
            </div>

            <p className="mt-3 text-[10px] text-muted-foreground/70">
              Yaklaşık 1 ay sonra yeni Mini deneyimiyle buradayız.
            </p>
          </div>
        </section>

        <footer className="shrink-0 px-5 pb-3 text-center text-[9px] text-muted-foreground/60 sm:pb-5">
          Mini · Geliştirilmeye devam ediyor
        </footer>
      </div>
    </main>
  );
}