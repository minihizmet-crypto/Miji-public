import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Code2, Cpu, Layers3, Music2, Quote, Sparkles, Terminal, Trophy } from "lucide-react";

const serif = { fontFamily: "'Noto Serif', Georgia, serif" } as const;

const projects = [
  {
    number: "01",
    title: "Mini AI",
    tag: "Yapay zekâ platformu",
    icon: Sparkles,
    text: "Sohbet, kodlama ve üretken yapay zekâ deneyimlerini tek bir yerde birleştirmeyi amaçlayan platform. Ahmet, Mini'yi yalnızca bir sohbet ekranı değil, zamanla daha fazla işi üstlenebilen bir yardımcı olarak geliştirmek istiyor.",
  },
  {
    number: "02",
    title: "Mini Agent",
    tag: "Araç kullanan ajanlar",
    icon: Cpu,
    text: "Dosyalarla çalışma, komut çalıştırma ve çok adımlı görevleri takip etme gibi yetenekleri bir araya getirmeye odaklanan ajan projesi. Kullanılabilir özellikler, bağlanan araçlara ve çalışma ortamına göre değişiyor.",
  },
  {
    number: "03",
    title: "Joy 5.1",
    tag: "Model ve ajan çalışmaları",
    icon: Layers3,
    text: "Kodlama, uzun görevleri sürdürme, görsel anlama ve bilgisayar kullanımı gibi alanlarda denemeler yaptığı yapay zekâ çalışması. Projenin gelişimi, yapılan testler ve mevcut teknik imkânlarla birlikte ilerliyor.",
  },
  {
    number: "04",
    title: "Mini Code",
    tag: "Kodlama iş akışı",
    icon: Terminal,
    text: "Kod tabanını inceleme, dosyaları düzenleme, komutları çalıştırma ve hataları giderme süreçlerini tek bir akışta buluşturma hedefi taşıyan çalışma.",
  },
];

const values = [
  { title: "Merak", text: "Bir teknolojinin yalnızca nasıl göründüğünü değil, arkasında nasıl çalıştığını da anlamaya çalışmak." },
  { title: "Üretmek", text: "Fikirleri kod, yazı ve müzik gibi somut işlere dönüştürmek; öğrenirken denemeye devam etmek." },
  { title: "Israr", text: "Hataları yolun sonu değil, yeniden düşünüp daha iyi bir çözüm bulmak için bir fırsat olarak görmek." },
];

export default function AboutAhmet() {
  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#faf9f5] text-[#141413] selection:bg-[#d97757]/20">
      <header className="mx-auto flex max-w-[1100px] items-center justify-between gap-3 px-5 py-5 sm:px-6">
        <a href="/joy" className="flex items-center gap-2 text-[17px] font-medium tracking-tight" aria-label="Joy sayfasına dön">
          <img src="/mini-logo.png" alt="" className="h-7 w-7 rounded-full" /> Mini
        </a>
        <a href="/" className="inline-flex items-center gap-2 rounded-full bg-[#141413] px-4 py-2 text-[13px] text-white transition hover:bg-[#333330]">
          Mini'yi aç <ArrowUpRight className="h-4 w-4" />
        </a>
      </header>

      <main className="mx-auto max-w-[900px] px-5 pb-24 sm:px-6">
        <section className="grid items-center gap-8 pb-14 pt-8 sm:grid-cols-[1fr_250px] sm:gap-12 sm:pb-20 sm:pt-14">
          <div>
            <a href="/joy" className="mb-7 inline-flex items-center gap-2 text-[13px] text-[#6b6a64] transition hover:text-[#141413]">
              <ArrowLeft className="h-3.5 w-3.5" /> Joy 5.1 sayfası
            </a>
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#b65f43]">Geliştirici · Yazar · Üretici</p>
            <h1 className="text-[47px] leading-[1.04] tracking-tight sm:text-[68px]" style={serif}>
              Ahmet <span className="text-[#d97757]">Avcı</span>
            </h1>
            <p className="mt-6 max-w-xl text-[18px] leading-relaxed text-[#3d3d3a] sm:text-[20px]" style={serif}>
              Bir tabletle başlayan merak; kod, kelimeler ve müzikle büyüyen bir üretim yolculuğu.
            </p>
            <p className="mt-5 max-w-xl text-[15px] leading-7 text-[#6b6a64]">
              Ahmet Avcı; yazılım, yapay zekâ ve edebiyat alanlarında kendi projelerini geliştiren genç bir üretici ve yazardır. Hikâyesi, sınırlı imkânlarla başlayıp öğrenerek, deneyerek ve tekrar deneyerek fikirlerini çalışan işlere dönüştürme çabasını anlatır.
            </p>
            <div className="mt-7 flex flex-wrap gap-2 text-[12px] text-[#55544e]">
              {["Yapay zekâ", "Yazılım", "Edebiyat", "Müzik"].map((tag) => (
                <span key={tag} className="rounded-full border border-[#dedbd1] px-3 py-1.5">{tag}</span>
              ))}
            </div>
          </div>
          <figure className="mx-auto w-full max-w-[250px] sm:max-w-none">
            <div className="overflow-hidden rounded-[26px] border border-[#e6e4dc] bg-[#eeece5] p-2 shadow-[0_18px_55px_-35px_rgba(20,20,19,0.45)]">
              <img
                src="https://i.ibb.co/CSknZHD/MG-20261020-072916.png"
                alt="Ahmet Avcı'nın portresi"
                className="aspect-[4/5] w-full rounded-[20px] object-cover object-center"
                loading="eager"
              />
            </div>
            <figcaption className="mt-3 text-center text-[11px] text-[#8a887f]">Ahmet Avcı · Geliştirici ve yazar</figcaption>
          </figure>
        </section>

        <section id="yolculuk" className="border-t border-[#e6e4dc] py-12 sm:py-14">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#b65f43]">01 / Teknik yolculuk</p>
          <h2 className="text-[28px] tracking-tight sm:text-[34px]" style={serif}>Meraktan çalışan sistemlere</h2>
          <div className="mt-5 max-w-3xl space-y-4 text-[16px] leading-8 text-[#3d3d3a]" style={serif}>
            <p>Ahmet, yazılımı kendi kendine öğrenerek ve farklı araçları deneyerek ilerliyor. Web arayüzleri, API bağlantıları, terminal ortamları ve yapay zekâ sistemleri üzerine çalışıyor. Bir projeyi yalnızca tasarlamakla kalmayıp çalıştırmayı, hatalarını incelemeyi ve yeni denemelerle geliştirmeyi önemsiyor.</p>
            <p>Bu yolculuk her zaman kolay olmadı. Kısıtlı cihaz ve bütçeyle çalışmak, hata mesajlarıyla uğraşmak ve çözümü tekrar tekrar aramak sürecin bir parçası. Ahmet için önemli olan, bir sorunla karşılaşınca öğrenmeyi bırakmamak.</p>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {values.map((value) => (
              <article key={value.title} className="rounded-2xl border border-[#e6e4dc] bg-white/60 p-5">
                <h3 className="text-[16px] font-semibold">{value.title}</h3>
                <p className="mt-2 text-[13px] leading-6 text-[#6b6a64]">{value.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="projeler" className="border-t border-[#e6e4dc] py-12 sm:py-14">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#b65f43]">02 / Üretim alanları</p>
          <h2 className="text-[28px] tracking-tight sm:text-[34px]" style={serif}>Fikirden projeye</h2>
          <p className="mt-4 max-w-2xl text-[16px] leading-7 text-[#6b6a64]" style={serif}>Ahmet'in çalışmaları, yapay zekâyı gerçek üretim araçlarıyla bir araya getirme fikri etrafında şekilleniyor.</p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            {projects.map((project) => {
              const Icon = project.icon;
              return (
                <article key={project.number} className="group rounded-2xl border border-[#e6e4dc] bg-white/70 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-[#d7b5a7] hover:bg-white sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f3e8e2] text-[#a95035]"><Icon className="h-5 w-5" /></span>
                    <span className="text-[11px] tabular-nums text-[#aaa69b]">{project.number}</span>
                  </div>
                  <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a45b43]">{project.tag}</p>
                  <h3 className="mt-1 text-[22px] tracking-tight" style={serif}>{project.title}</h3>
                  <p className="mt-3 text-[13px] leading-6 text-[#6b6a64]">{project.text}</p>
                  {project.title === "Mini AI" && (
                    <a
                      href="https://github.com/minihizmet-crypto/Miji/tree/ui/gemini-dark-20261015"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#dedbd1] bg-[#f7f5ef] px-3.5 py-2 text-[12px] font-medium text-[#34332f] transition hover:border-[#c9a99b] hover:bg-[#f1e9e2]"
                    >
                      GitHub'da projeyi incele <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </article>
              );
            })}
          </div>
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-[#e6e4dc] bg-[#f2f0e9] p-4 text-[13px] leading-6 text-[#6b6a64]">
            <Code2 className="mt-0.5 h-4 w-4 shrink-0 text-[#a45b43]" />
            <p>Projeler geliştirme sürecindedir. Özellikler, performans ve kullanılabilirlik yapılan testlere, entegrasyonlara ve çalışma ortamına göre değişebilir.</p>
          </div>
        </section>

        <section id="edebiyat" className="border-t border-[#e6e4dc] py-12 sm:py-14">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#b65f43]">03 / Edebiyat ve sanat</p>
          <h2 className="text-[28px] tracking-tight sm:text-[34px]" style={serif}>Kodun yanında kelimeler</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_0.8fr]">
            <article className="rounded-2xl border border-[#e6e4dc] bg-white/70 p-6">
              <BookOpen className="h-5 w-5 text-[#b65f43]" />
              <h3 className="mt-4 text-[21px]" style={serif}>“0'dan 1'e: Gömülen Gençlik”</h3>
              <p className="mt-3 text-[14px] leading-7 text-[#6b6a64]">Mücadele, yalnızlık, direnç ve yeniden başlama üzerine şekillenen kitap çalışması. Ahmet, yaşadıklarını ve düşüncelerini yazıya dönüştürerek okurla paylaşmayı amaçlıyor.</p>
            </article>
            <article className="rounded-2xl border border-[#e6e4dc] bg-white/70 p-6">
              <Music2 className="h-5 w-5 text-[#b65f43]" />
              <h3 className="mt-4 text-[21px]" style={serif}>Aho</h3>
              <p className="mt-3 text-[14px] leading-7 text-[#6b6a64]">Aho mahlasıyla rap ve müzik üzerine üretim yapıyor; sözleriyle duygu ve hikâyelerini kendi tarzında anlatmaya çalışıyor.</p>
            </article>
          </div>
          <p className="mt-5 text-[15px] leading-7 text-[#6b6a64]" style={serif}>Şiir ve yazı, Ahmet için teknik üretimin yanında kendini ifade etmenin bir başka yolu. Kelimelerle de kodla yaptığı gibi deniyor, değiştiriyor ve kendi sesini bulmaya çalışıyor.</p>
          <blockquote className="relative mt-8 overflow-hidden rounded-2xl bg-[#171715] px-6 py-8 text-white sm:px-9 sm:py-10">
            <Quote className="h-6 w-6 text-[#d97757]" />
            <p className="mt-4 text-[24px] leading-snug sm:text-[31px]" style={serif}>“Vurma gönüllerin tahtını, elbet bir gün oyar tahtını.”</p>
            <footer className="mt-5 text-[12px] text-white/55">Ahmet Avcı'nın kaleminden</footer>
          </blockquote>
        </section>

        <section id="vizyon" className="border-t border-[#e6e4dc] py-12 sm:py-14">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#b65f43]">04 / Gelecek vizyonu</p>
          <h2 className="text-[28px] tracking-tight sm:text-[34px]" style={serif}>Kendi teknoloji ekosistemini kurmak</h2>
          <div className="mt-5 space-y-4 text-[16px] leading-8 text-[#3d3d3a]" style={serif}>
            <p>Ahmet'in uzun vadeli hedefi; insanların ve yapay zekâ araçlarının birlikte çalışabileceği, yalnızca cevap vermekle kalmayıp üretim süreçlerine de yardım edebilen bir teknoloji ekosistemi geliştirmek.</p>
            <p><strong>Copi OS / Copir OS:</strong> C dili ve işletim sistemi mimarisi üzerine araştırıp geliştirmeyi hedeflediği uzun vadeli çalışma.</p>
            <p><strong>Çoklu model mimarisi:</strong> Farklı modellerin görevlerine göre birlikte kullanılabildiği sistemler tasarlamak.</p>
            <p><strong>Teknoloji yarışmaları:</strong> Projelerini geliştirerek TEKNOFEST gibi platformlarda sunabilmek ve Türkiye'deki teknoloji üretimine katkıda bulunmak.</p>
          </div>
        </section>

        <section className="border-t border-[#e6e4dc] py-12 sm:py-14">
          <div className="rounded-2xl border border-[#e6e4dc] bg-white/60 p-6 sm:p-8">
            <Trophy className="h-5 w-5 text-[#b65f43]" />
            <h2 className="mt-4 text-[22px]" style={serif}>Bilim ve teknoloji toplulukları</h2>
            <p className="mt-3 text-[14px] leading-7 text-[#6b6a64]">Ahmet, Gaziantep'te TÜBİTAK 4007 kapsamında düzenlenen Bilimfest Gaziantep etkinliğiyle ilgili çalışmalara ve bilim-teknoloji etkinliklerine katılımını önemsiyor.</p>
          </div>
        </section>

        <section className="border-t border-[#e6e4dc] py-12 text-center sm:py-14">
          <h2 className="text-[28px] leading-tight sm:text-[36px]" style={serif}>0'dan 1'e: başlamak ve sürdürmek.</h2>
          <p className="mx-auto mt-4 max-w-xl text-[14px] leading-7 text-[#6b6a64]">Bir fikri hayata geçirmek, ilk adımı atmak kadar zorlandığında devam edebilmektir.</p>
          <a href="/joy" className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#141413] px-5 py-3 text-[13px] text-white transition hover:bg-[#333330]">
            Joy 5.1'i keşfet <ArrowRight className="h-4 w-4" />
          </a>
        </section>

        <footer className="flex flex-col items-center justify-between gap-3 border-t border-[#e6e4dc] py-7 text-[11px] text-[#8a887f] sm:flex-row">
          <span>© {new Date().getFullYear()} Ahmet Avcı</span>
          <a href="/joy" className="transition hover:text-[#141413]">Joy 5.1 sayfasına dön</a>
        </footer>
      </main>
    </div>
  );
}
