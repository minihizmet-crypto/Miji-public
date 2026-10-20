import { ArrowLeft, ArrowUpRight, BookOpen, Code2, Cpu, Globe2, Layers3, Music2, Quote, Sparkles, Terminal, Trophy } from "lucide-react";

const serif = { fontFamily: "'Noto Serif', Georgia, serif" } as const;

const projects = [
  {
    number: "01",
    title: "Mini AI",
    tag: "Yapay zekâ platformu",
    icon: Sparkles,
    text: "Sohbet, görsel ve video üretimi, web araması ve kodlama gibi yetenekleri tek bir deneyimde bir araya getirmeyi amaçlayan yapay zekâ platformu.",
  },
  {
    number: "02",
    title: "Mini Agent",
    tag: "Otonom ajanlar",
    icon: Cpu,
    text: "Araçlarla çalışabilen; uygun entegrasyonlar üzerinden internette gezme, dosya düzenleme ve komut çalıştırma gibi çok adımlı işleri yürütmek üzere tasarlanan ajanlar.",
  },
  {
    number: "03",
    title: "Joy 5.1",
    tag: "Model ve ajan çalışmaları",
    icon: Layers3,
    text: "Kodlama, çok disiplinli akıl yürütme, görsel anlama ve bilgisayar kontrolü alanlarına odaklanan yapay zekâ geliştirme çalışması.",
  },
  {
    number: "04",
    title: "Mini Code",
    tag: "Otonom kodlama",
    icon: Terminal,
    text: "Projelerdeki dosyaları inceleme ve düzenleme, terminal komutları çalıştırma, test etme ve hataları giderme akışlarını bir araya getirmeyi hedefleyen kodlama ajanı.",
  },
];

const values = [
  { title: "Merak", text: "Bir şeyin nasıl çalıştığını öğrenmekle yetinmeyip onu kendisi kurcalamak ve yeniden inşa etmek." },
  { title: "Üretmek", text: "Fikirleri yalnızca konuşulan hedefler olarak bırakmayıp kod, kelime ve müzikle somutlaştırmak." },
  { title: "Israr", text: "Hata ve aksaklıkları öğrenme sürecinin bir parçası görmek; gerektiğinde yeniden başlayabilmek." },
];

export default function AboutAhmet() {
  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#faf9f5] text-[#141413] selection:bg-[#d97757]/20">
      <header className="mx-auto flex max-w-[1100px] items-center justify-between px-5 py-5 sm:px-8">
        <a href="/" className="flex items-center gap-2 text-[17px] font-medium tracking-tight" aria-label="Mini ana sayfa">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#141413] text-[11px] font-semibold text-white">M</span>
          Mini
        </a>
        <a href="/app" className="inline-flex items-center gap-2 rounded-full bg-[#141413] px-4 py-2 text-[13px] text-white transition hover:bg-[#333330]">
          Mini'yi aç <ArrowUpRight className="h-4 w-4" />
        </a>
      </header>

      <main className="mx-auto max-w-[900px] px-5 pb-24 sm:px-6">
        <section className="grid items-center gap-9 pb-14 pt-8 sm:grid-cols-[1fr_250px] sm:gap-12 sm:pb-20 sm:pt-14">
          <div>
            <a href="/" className="mb-7 inline-flex items-center gap-2 text-[13px] text-[#6b6a64] transition hover:text-[#141413]">
              <ArrowLeft className="h-3.5 w-3.5" /> Mini ana sayfa
            </a>
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#b65f43]">Geliştirici · Yazar · Üretici</p>
            <h1 className="text-[47px] leading-[1.04] tracking-tight sm:text-[68px]" style={serif}>
              Ahmet <span className="text-[#d97757]">Avcı</span>
            </h1>
            <p className="mt-6 max-w-xl text-[18px] leading-relaxed text-[#3d3d3a] sm:text-[20px]" style={serif}>
              Bir tabletle başlayan merak; kod, kelimeler ve müzikle büyüyen bir üretim yolculuğu.
            </p>
            <p className="mt-5 max-w-xl text-[15px] leading-7 text-[#6b6a64]">
              Ahmet Avcı, teknoloji, yazılım ve edebiyat alanlarında üretim yapan genç bir girişimci, yapay zekâ geliştiricisi ve yazardır. Onun hikâyesi; sınırlı imkânlarla başlayıp fikirlerini çalışan projelere ve yazılı eserlere dönüştürme çabasını anlatır.
            </p>
            <div className="mt-7 flex flex-wrap gap-2 text-[12px] text-[#55544e]">
              <span className="rounded-full border border-[#dedbd1] px-3 py-1.5">Yapay zekâ</span>
              <span className="rounded-full border border-[#dedbd1] px-3 py-1.5">Yazılım</span>
              <span className="rounded-full border border-[#dedbd1] px-3 py-1.5">Edebiyat</span>
              <span className="rounded-full border border-[#dedbd1] px-3 py-1.5">Müzik</span>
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
            <p>Ahmet, yazılım dünyasına duyduğu merakla kendi kendine öğrenerek ilerliyor. C, Python ve TypeScript gibi dillerle; React tabanlı arayüzler ve farklı sistem bileşenleri üzerinde çalışıyor. Öğrenme sürecini yalnızca teoriyle sınırlamayıp terminalde denemeler yaparak, hataları inceleyerek ve projelerini tekrar tekrar geliştirerek sürdürüyor.</p>
            <p>Onun için yazılım, karmaşık bir fikri anlaşılır parçalara ayırma ve bu parçaları çalışan bir sisteme dönüştürme sanatı. Her hata, yeni bir şey öğrenmek ve daha iyi bir çözüm aramak için fırsat.</p>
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
          <p className="mt-4 max-w-2xl text-[16px] leading-7 text-[#6b6a64]" style={serif}>Ahmet'in çalışmaları, yapay zekâ ile yazılım araçlarını tek bir iş akışında bir araya getirme fikri etrafında şekilleniyor.</p>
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
                </article>
              );
            })}
          </div>
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-[#e6e4dc] bg-[#f2f0e9] p-4 text-[13px] leading-6 text-[#6b6a64]">
            <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-[#a45b43]" />
            <p>Bu projeler geliştirme sürecindeki çalışmaları da kapsar. Özelliklerin kapsamı ve performansı kullanılan entegrasyonlara, modellere ve çalışma ortamına göre değişebilir.</p>
          </div>
        </section>

        <section id="edebiyat" className="border-t border-[#e6e4dc] py-12 sm:py-14">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#b65f43]">03 / Edebiyat ve sanat</p>
          <h2 className="text-[28px] tracking-tight sm:text-[34px]" style={serif}>Kodun yanında kelimeler</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_0.8fr]">
            <article className="rounded-2xl border border-[#e6e4dc] bg-white/70 p-6">
              <BookOpen className="h-5 w-5 text-[#b65f43]" />
              <h3 className="mt-4 text-[21px]" style={serif}>“0'dan 1'e: Gömülen Gençlik”</h3>
              <p className="mt-3 text-[14px] leading-7 text-[#6b6a64]">Mücadele, pes etmeme ve bir gencin kendi dünyasını kurma çabasını anlatan kitap çalışması. Ahmet, yaşadıklarını ve düşüncelerini yazıya dönüştürerek okurla paylaşmayı hedefliyor.</p>
            </article>
            <article className="rounded-2xl border border-[#e6e4dc] bg-white/70 p-6">
              <Music2 className="h-5 w-5 text-[#b65f43]" />
              <h3 className="mt-4 text-[21px]" style={serif}>Aho</h3>
              <p className="mt-3 text-[14px] leading-7 text-[#6b6a64]">“Aho” mahlasıyla rap ve müzik alanında da üretim yapıyor; kendi sözleriyle duygu, düşünce ve hikâyelerini müziğe taşıyor.</p>
            </article>
          </div>
          <p className="mt-5 text-[15px] leading-7 text-[#6b6a64]" style={serif}>Şiirlerinde klasik edebiyatın imgelerini çağdaş bir dille bir araya getirmeye çalışıyor. Öğretmenler Günü gibi temalı yarışmalara katılımı da edebiyata duyduğu ilgiyi besleyen deneyimler arasında.</p>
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
            <p>Ahmet'in uzun vadeli hedefi yalnızca bir uygulama geliştirmek değil; insanların ve yapay zekâ ajanlarının birlikte çalışabileceği bir teknoloji ekosistemi oluşturmak.</p>
            <p><strong>Copi OS ve Copir OS:</strong> C diliyle, çekirdek seviyesinden başlayarak kendi işletim sistemi mimarisini araştırmak ve geliştirmek.</p>
            <p><strong>Çoklu model mimarisi:</strong> Farklı yapay zekâ modellerinin aynı sistem içinde birlikte çalıştığı, görev paylaşabildiği ve birbirleriyle iletişim kurabildiği bir yapı kurmak.</p>
            <p><strong>Ulusal ve uluslararası hedefler:</strong> Projelerini TEKNOFEST gibi platformlarda geliştirmek ve Türkiye'nin teknoloji üretimine katkıda bulunmak.</p>
          </div>
        </section>

        <section className="border-t border-[#e6e4dc] py-12 sm:py-14">
          <div className="rounded-2xl border border-[#e6e4dc] bg-white/60 p-6 sm:p-8">
            <Trophy className="h-5 w-5 text-[#b65f43]" />
            <h2 className="mt-4 text-[22px]" style={serif}>Bilim ve teknoloji toplulukları</h2>
            <p className="mt-3 text-[14px] leading-7 text-[#6b6a64]">Ahmet, Gaziantep'te düzenlenen ve TÜBİTAK 4007 kapsamında desteklenen “Bilimfest Gaziantep” projesinde yer alarak bilimsel atölye ve teknoloji etkinliklerine katıldığını belirtiyor.</p>
          </div>
        </section>

        <section className="border-t border-[#e6e4dc] py-12 text-center sm:py-14">
          <Code2 className="mx-auto h-6 w-6 text-[#b65f43]" />
          <h2 className="mt-5 text-[28px] leading-tight sm:text-[36px]" style={serif}>Hayalleri için uykusuz kalanlar başaracak.</h2>
          <p className="mx-auto mt-4 max-w-xl text-[14px] leading-7 text-[#6b6a64]">“0'dan 1'e gitmek”, yalnızca bir projeye başlamak değil; henüz kimsenin göremediği bir fikri sabırla gerçeğe dönüştürmektir.</p>
          <a href="/app" className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#141413] px-5 py-3 text-[13px] text-white transition hover:bg-[#333330]">
            Mini'yi keşfet <ArrowUpRight className="h-4 w-4" />
          </a>
        </section>

        <footer className="flex flex-col items-center justify-between gap-3 border-t border-[#e6e4dc] py-7 text-[11px] text-[#8a887f] sm:flex-row">
          <span>© {new Date().getFullYear()} Ahmet Avcı</span>
          <a href="/" className="transition hover:text-[#141413]">Mini ana sayfa</a>
        </footer>
      </main>
    </div>
  );
}
