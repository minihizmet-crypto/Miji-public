import React from "react";
import { ArrowRight } from "lucide-react";
import { benchmarks, MODELS, releaseDate } from "@/lib/joy51Data";

const serif = { fontFamily: "'Noto Serif', Georgia, serif" } as const;

const CLIPS = [
  { src: "/joy/grimhold.mp4", title: "Grimhold" },
  { src: "/joy/sato.mp4", title: "Şato köprüsü" },
  { src: "/joy/orman.mp4", title: "Orman yolu" },
  { src: "/joy/arena.mp4", title: "Gece arenası" },
];

const USES = [
  {
    title: "Kodlama",
    text: "Joy 5.1, kodlama için eğitilmiş bir modeldir. Oyun ve uygulama gibi uçtan uca projeleri planlar, yazar, çalıştırıp test eder ve hataları kendisi düzeltir.",
  },
  {
    title: "Oyun geliştirme",
    text: "Bir fikirden oynanabilir bir oyuna ve tanıtım fragmanına kadar uzun süren işleri tek oturumda sürdürür.",
  },
  {
    title: "Masaüstü kontrolü",
    text: "Ekranı görür, uygulamaları açar, tıklar ve yazar. Birden fazla uygulamaya yayılan işleri adım adım ilerletir.",
  },
  {
    title: "Ajanlar",
    text: "Saatler süren işlerde plan yapar, gerekli araçları kullanır, bir adım başarısız olursa toparlanır ve ilerlemeyi bildirir.",
  },
];

export default function Joy() {
  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#faf9f5] text-[#141413]">
      <header className="mx-auto flex max-w-[1100px] items-center justify-between px-6 py-5">
        <a href="/" className="flex items-center gap-2 text-[17px] font-medium">
          <img src="/mini-logo.png" alt="" className="h-7 w-7 rounded-full" /> Mini
        </a>
        <a href="/" className="rounded-full bg-[#141413] px-4 py-2 text-[14px] text-white">Mini'yi aç</a>
      </header>

      <main className="mx-auto max-w-[900px] px-6 pb-24">
        <section className="pb-14 pt-14 text-center sm:pt-20">
          <h1 className="text-[56px] leading-none tracking-tight sm:text-[88px]" style={serif}>
            Joy <span className="text-[#d97757]">5.1</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-[19px] leading-snug text-[#3d3d3a]" style={serif}>
            Kodlama, oyun geliştirme ve bilgisayar kontrolü için eğitilmiş yeni nesil model.
          </p>
          <div className="mx-auto mt-8 flex max-w-sm flex-col gap-3">
            <a href="/" className="flex h-12 items-center justify-center rounded-lg bg-[#141413] text-[15px] text-white">Mini'de dene</a>
          </div>
        </section>

        <section className="pb-14">
          <video
            src="/joy/trailer.mp4"
            poster="/joy/trailer-poster.jpg"
            controls
            playsInline
            preload="metadata"
            className="w-full rounded-2xl bg-black shadow-sm"
          />
          <p className="mt-3 text-center text-[13px] text-[#6b6a64]">Joy 5.1'in yazdığı oyunun fragmanı</p>
        </section>

        <section className="border-t border-[#e6e4dc] py-12">
          <h2 className="text-[26px]" style={serif}>Duyuru</h2>
          <div className="mt-6">
            <p className="text-[15px]"><span className="font-semibold">Joy 5.1'i tanıtıyoruz</span>{releaseDate && <span className="ml-2 text-[#6b6a64]">{releaseDate}</span>}</p>
            <div className="mt-3 flex flex-col gap-4 text-[17px] leading-relaxed text-[#3d3d3a]" style={serif}>
              <p>Joy 5.1, kodlama için eğittiğimiz yeni modelimiz. Bir fikri alıp planlayan, kodu yazan, çalıştırıp test eden ve hataları kendisi düzelten, uzun süren işler için tasarlandı.</p>
              <p>Yukarıdaki fragman ve arkasındaki oyun, Joy 5.1 ile yaklaşık 25 dakikada hazırlandı: oyunun kodu, sahneleri, oynanışı ve tanıtım videosu tek oturumda üretildi.</p>
              <p>Joy 5.1 uzun görevlerde yarıda kalmamak, bir adım başarısız olduğunda toparlamak ve ne yaptığını sana açık biçimde göstermek üzere eğitildi. Oyun geliştirmede ve ekranı görerek uygulamaları kullanmayı gerektiren işlerde özellikle güçlüdür.</p>
            </div>
          </div>
        </section>

        <section className="border-t border-[#e6e4dc] py-12">
          <h2 className="text-[26px]" style={serif}>Joy 5.1'in yaptığı oyunlardan</h2>
          <p className="mt-3 text-[16px] leading-relaxed text-[#3d3d3a]" style={serif}>Aşağıdaki kısa klipler, Joy 5.1'in yazdığı oyunların oynanış kayıtlarıdır.</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {CLIPS.map((c) => (
              <figure key={c.src}>
                <video src={c.src} autoPlay muted loop playsInline preload="metadata" className="aspect-video w-full rounded-xl bg-black object-cover" />
                <figcaption className="mt-2 text-[13px] text-[#6b6a64]">{c.title}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="border-t border-[#e6e4dc] py-12">
          <h2 className="text-[26px]" style={serif}>Karşılaştırmalar</h2>
          {benchmarks.length === 0 ? (
            <p className="mt-6 rounded-xl border border-dashed border-[#d6d3c8] p-6 text-[15px] text-[#6b6a64]" style={serif}>
              Ölçüm sonuçları yakında burada yayınlanacak.
            </p>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse border border-[#d6d3c8] text-[14px]">
                <thead>
                  <tr>
                    <th className="border border-[#d6d3c8] p-3" />
                    {MODELS.map((m, i) => (
                      <th key={m} className={`border border-[#d6d3c8] p-3 text-left font-medium ${i === 0 ? "bg-[#ccd9c0]" : ""}`}>{m}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {benchmarks.map((row) => (
                    <tr key={row.name + row.test}>
                      <td className="border border-[#d6d3c8] p-3 align-top">
                        <p className="font-medium">{row.name}</p>
                        <p className="text-[12px] text-[#6b6a64]">{row.test}</p>
                      </td>
                      {MODELS.map((m, i) => (
                        <td key={m} className={`border border-[#d6d3c8] p-3 align-top ${i === 0 ? "bg-[#ccd9c0] font-semibold" : ""}`}>
                          {row.values[m] ?? "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="border-t border-[#e6e4dc] py-12">
          <h2 className="text-[26px]" style={serif}>Kullanım alanları</h2>
          <div className="mt-6 grid gap-8 sm:grid-cols-2">
            {USES.map((u) => (
              <div key={u.title}>
                <h3 className="text-[18px] font-medium">{u.title}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-[#3d3d3a]" style={serif}>{u.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-[#e6e4dc] pt-12 text-center">
          <a href="/" className="inline-flex items-center gap-2 text-[16px] font-medium">
            Mini'e dön <ArrowRight size={16} />
          </a>
        </section>
      </main>
    </div>
  );
}
