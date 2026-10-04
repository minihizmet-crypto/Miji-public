import { renderHtml } from "../api/_deckhtml.js";
import { buildPptx } from "../api/_pptxdeck.js";
import { writeFileSync } from "node:fs";

const deck = { title: "Yapay Zeka 2025", theme: "tekno",
  cover: { url: "https://images.pexels.com/photos/8439099/pexels-photo-8439099.jpeg" },
  slides: [
    { layout: "cover", title: "Yapay Zeka 2025", tagline: "Yeni bir dönem" },
    { layout: "agenda", title: "Gündem", bullets: ["Giriş", "Piyasa trendleri", "Gelecek yönelimler"] },
    { layout: "content", title: "Nedir?", bullets: ["Makine öğrenmesi", "Derin öğrenme", "Üretken yapay zeka"], note: "sunucu notu" },
    { layout: "numbers", title: "Öne çıkanlar", stats: [{ n: "93%", label: "işletme benimseme" }, { n: "10+", label: "yeni alan" }, { n: "2x", label: "verimlilik" }, { n: "$1T", label: "pazar" }] },
    { layout: "quote", title: "", quote: "En büyük risk, yapay zekayı kucaklamamak değil, onu anlamadan reddetmektir.", tagline: "— Teknoloji lideri" },
    { layout: "section", title: "Gelecek", tagline: "Önümüzdeki on yıl" },
    { layout: "image", title: "Akıllı şehirler", bullets: ["Bağlantılı altyapı", "Veri odaklı kararlar"], img: { url: "https://images.pexels.com/photos/1/1.jpeg", credit: "Fotoğrafçı" } },
    { layout: "closing", title: "Teşekkürler", bullets: ["Sorular? Birlikte üretelim"] },
  ] };

const html = renderHtml(deck, { coverImage: deck.cover });
const layouts = [...html.matchAll(/class="slide ([a-z ]+)"/g)].map((m) => m[1].trim().split(" ")[0]);
console.log("HTML slayt düzenleri:", JSON.stringify(layouts));
for (const exp of ["cover", "agenda", "content", "numbers", "quote", "section", "image", "closing"]) {
  if (!layouts.includes(exp)) console.log("  ✗ eksik düzen:", exp);
}
console.log("  HTML bayt:", html.length, "| @page print:", /@page/.test(html));

const buf = await buildPptx(deck);
writeFileSync("/tmp/multi.pptx", buf);
console.log("PPTX bayt:", buf.length, "PK?", buf.slice(0, 2).toString());
