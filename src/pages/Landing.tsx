import { useEffect, useState } from "react";
import { Monitor, Smartphone } from "lucide-react";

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
          <div className="mx-auto flex max-w-3xl items-center justify-between text-sm font-medium tracking-tight">
            <a href="/" className="transition hover:opacity-70">Mini</a>
            <a href="/hakkinda" className="rounded-full border border-border px-3 py-2 text-xs text-muted-foreground transition hover:border-foreground/30 hover:text-foreground sm:text-sm">
              Geliştirici hakkında ↗
            </a>
          </div>
        </header>

        <section className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto overflow-x-hidden px-5 pb-3 text-center sm:px-8">
          <div className="w-full max-w-2xl">
            <p className="text-sm text-muted-foreground sm:text-base">
              Yapay zekamız gelişmeye devam ediyor.
            </p>

            <h1 className="mt-2 text-3xl font-medium tracking-tight sm:text-5xl">
              Yepyeni Mini arayüzü çok yakında.
            </h1>

            <p className="mx-auto mt-3 max-w-lg text-xs leading-5 text-muted-foreground sm:text-sm">
              Daha sade ve güçlü yeni Mini arayüzü üzerinde çalışıyoruz. Mini PC ile
              E2B bulut masaüstünüzü şimdi başlatıp kontrol edebilirsiniz.
            </p>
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

            <a
              href="https://mini-pc-control.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-[10px] font-medium text-foreground transition hover:border-primary/40 hover:bg-primary/5 sm:text-xs"
            >
              <Monitor className="h-3.5 w-3.5 text-primary" />
              <span className="text-primary">Mini PC yayında</span>
              <span className="text-muted-foreground">· Bulut masaüstünü aç ↗</span>
            </a>
          </div>
        </section>

        <footer className="shrink-0 px-5 pb-3 text-center text-[9px] text-muted-foreground/60 sm:pb-5">
          Mini · Geliştirilmeye devam ediyor
        </footer>
      </div>
    </main>
  );
}
