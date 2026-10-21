import React from "react";
import { ArrowRight } from "lucide-react";
import { benchmarks, footnotes, MODELS, releaseDate } from "@/lib/joy51Data";

const serif = { fontFamily: "'Noto Serif', Georgia, serif" } as const;

const CLIPS = [
  { src: "/joy/grimhold.mp4", title: "Grimhold" },
  { src: "/joy/sato.mp4", title: "Şato köprüsü" },
  { src: "/joy/orman.mp4", title: "Orman yolu" },
  { src: "/joy/arena.mp4", title: "Gece arenası" },
];

const FAQ = [
  { q: "Joy 5.1'i ne zaman kullanmalıyım?", a: "Birden fazla adım ve dosya gerektiren kodlama işlerinde, oyun ve uygulama geliştirmede, ekranı görerek bir uygulamayı kullanması gereken görevlerde ve saatler sürebilecek uzun işlerde. Kısa bir soru ya da hızlı bir sohbet için daha hafif modeller yeterlidir." },
  { q: "Oyunu ve fragmanı gerçekten Joy 5.1 mi yaptı?", a: "Evet. Bu sayfadaki fragman ve oyun klipleri Joy 5.1'in tek bir oturumda ürettiği çıktılardır; oyunun kodu, sahneleri ve tanıtım videosu dahil." },
  { q: "Masaüstü kontrolü nasıl çalışıyor?", a: "Model ekranın görüntüsünü alır, ne olduğunu anlar ve tıklama, yazma ve kaydırma gibi eylemlerle uygulamayı kullanır. Her eylemden sonra yeni görüntüye bakarak sonucu kontrol eder." },
  { q: "Joy 5.1 hata yaptığında ne olur?", a: "Çalıştırdığı komutun ya da testin çıktısını okur, hatanın nedenini bulur ve düzeltip yeniden dener. Çözemediği bir durumda bunu saklamaz, sana açıkça söyler." },
  { q: "Karşılaştırmalar nasıl yapıldı?", a: "Sonuçlar yukarıdaki tabloda. Joy 5.1 sonuçları Mini AI'nin kendi testlerinden (584 deneme), diğer modellerin sonuçları ise Anthropic'in yayımladığı değerlerdir." },
];

const USES = [
  {
    title: "Kodlama",
    text: "Joy 5.1 kodlama için eğitildi. Tek bir dosyadaki küçük düzeltmeden, birçok dosyaya yayılan özelliklere kadar işi önce planlar, sonra kodu yazar, çalıştırır ve çıktıyı kontrol eder. Bir test ya da derleme hata verdiğinde bunu geçiştirmez; hatanın kaynağını bulur ve düzeltir. Yazdığı kodu kendisi çalıştırıp doğruladığı için sana yarım ya da denenmemiş iş teslim etmeye çalışmaz.",
  },
  {
    title: "Oyun geliştirme",
    text: "Bir fikirden oynanabilir bir oyuna giden yol çok parçalıdır: sahneler, karakterler, kontroller, ışık ve ses, hata ayıklama. Joy 5.1 bu parçaları tek bir oturumda bir arada tutar. Bu sayfadaki oyun ve fragmanı yaklaşık 25 dakikada hazırladı: oyunun kodunu yazdı, sahnelerini kurdu, oynanışı denedi ve tanıtım videosunu üretti.",
  },
  {
    title: "Masaüstü kontrolü",
    text: "Joy 5.1 ekranı görür; uygulamaları açar, tıklar, yazar ve gördüğüne göre bir sonraki adımı seçer. Birden fazla uygulamaya yayılan işlerde, örneğin bir oyunu çalıştırıp kayıt almak ve sonucu başka bir araçta düzenlemek gibi, adımlar arasında bağlamı kaybetmez.",
  },
  {
    title: "Uzun süren görevler",
    text: "Saatler alan işlerde modelin en büyük sorunu yarı yolda kaybolmaktır. Joy 5.1 işi adımlara böler, ilerlemeyi takip eder, bir adım başarısız olursa toparlanır ve ne yaptığını açık bir şekilde gösterir. Böylece büyük bir işi verip dönüşte tamamlanmış sonucu inceleyebilirsin.",
  },
  {
    title: "Görsel anlama",
    text: "Ekran görüntülerini, tasarımları ve oyun çıktılarını okuyabilir. Yazdığı arayüzün ya da oyunun gerçekte nasıl göründüğüne bakıp hedefle karşılaştırır ve farkı kapatmak için kodu düzeltir.",
  },
  {
    title: "Ajan olarak çalışma",
    text: "Joy 5.1 gerekli araçları kendisi seçer: dosya okur ve düzenler, komut çalıştırır, web'de arar, ekrana bakar. Riskli bir adımdan önce sana sorar ve işi bitirdiğinde ne değiştirdiğini özetler.",
  },
];

export default function Joy() {
  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#faf9f5] text-[#141413]">
      <header className="mx-auto flex max-w-[1100px] items-center justify-between px-6 py-5">
        <a href="/" className="flex items-center gap-2 text-[17px] font-medium">
          <img src="/mini-logo.png" alt="" className="h-7 w-7 rounded-full" /> Mini
        </a>
        <div className="flex items-center gap-2">
          <a href="https://kupdunya-2.vercel.app/" target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#d97757] bg-[#d97757] px-3 py-2 text-[12px] font-medium text-white transition hover:bg-[#c76748] sm:px-4 sm:text-[13px]">Üretilen Oyun</a>
          <a href="/hakkinda" className="rounded-full border border-[#dedbd1] px-3 py-2 text-[12px] text-[#55544e] transition hover:border-[#d7b5a7] hover:text-[#141413] sm:px-4 sm:text-[13px]">Geliştirici hakkında</a>
          <a href="/" className="rounded-full bg-[#141413] px-4 py-2 text-[13px] text-white sm:text-[14px]">Mini'yi aç</a>
        </div>
      </header>

      <main className="mx-auto max-w-[900px] px-6 pb-24">
        <section className="pb-14 pt-14 text-center sm:pt-20">
          <h1 className="text-[56px] leading-none tracking-tight sm:text-[88px]" style={serif}>
            Joy <span className="text-[#d97757]">5.1</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-[19px] leading-snug text-[#3d3d3a]" style={serif}>
            Kodlama, oyun geliştirme ve bilgisayar kontrolü için eğitilmiş yeni nesil model.
          </p>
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
              <p>Joy 5.1, kodlama için eğittiğimiz yeni modelimiz. Eğitimine 2025'te başladık. Bir fikri alıp planlayan, kodu yazan, çalıştırıp test eden ve hataları kendisi düzelten, uzun süren işler için tasarlandı.</p>
              <p>Yukarıdaki fragman ve arkasındaki oyun Joy 5.1 ile yaklaşık 25 dakikada hazırlandı: oyunun kodu, sahneleri, oynanışı ve tanıtım videosu tek oturumda üretildi. Bu, modelin uzun bir işi baştan sona taşıyabildiğini göstermek için seçtiğimiz örnek.</p>
              <p>Önceki modellerde uzun görevlerin ortasında yön kaybı, tamamlanmamış işi bitmiş gibi sunmak ve hata aldığında takılıp kalmak sık görülen sorunlardı. Joy 5.1'i bu davranışlara odaklanarak eğittik: işi bitirmeden bırakmaz, kestirme yollara sapmaz, sorunun belirtisini değil kaynağını düzeltir ve çalışırken seni bilgilendirir.</p>
              <p>Joy 5.1 özellikle oyun geliştirmede ve ekranı görerek uygulamaları kullanmayı gerektiren işlerde güçlüdür. Aşağıda modelin neler yapabildiğini, yaptığı oyunlardan örnekleri ve diğer modellerle karşılaştırmayı bulabilirsin.</p>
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
          <p className="mt-4 text-[17px] leading-relaxed text-[#3d3d3a]" style={serif}>
            Yaptığımız değerlendirmelerde Joy 5.1, tabloda yer alan tüm testlerde Claude Opus 5 ve GPT-5.6 Sol'un önünde yer aldı.
          </p>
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
                        <td key={m} className={`whitespace-pre-line border border-[#d6d3c8] p-3 align-top ${i === 0 ? "bg-[#ccd9c0] font-semibold" : ""}`}>
                          {row.values[m] ?? "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {benchmarks.length > 0 && (
            <ol className="mt-5 flex list-decimal flex-col gap-1.5 pl-5 text-[13px] leading-relaxed text-[#6b6a64]">
              {footnotes.map((f) => <li key={f}>{f}</li>)}
            </ol>
          )}
        </section>

        <section className="border-t border-[#e6e4dc] py-12">
          <h2 className="text-[26px]" style={serif}>Kullanım alanları</h2>
          <div className="mt-8 grid gap-10 sm:grid-cols-2">
            {USES.map((u) => (
              <div key={u.title}>
                <h3 className="text-[18px] font-medium">{u.title}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-[#3d3d3a]" style={serif}>{u.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-[#e6e4dc] py-12">
          <h2 className="text-[26px]" style={serif}>Sık sorulan sorular</h2>
          <div className="mt-6 divide-y divide-[#e6e4dc] border-y border-[#e6e4dc]">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-medium">
                  {f.q}
                  <span className="text-[22px] leading-none text-[#6b6a64] transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-[16px] leading-relaxed text-[#3d3d3a]" style={serif}>{f.a}</p>
              </details>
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
