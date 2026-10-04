import { renderHtml } from "../api/_deckhtml.js";
import { buildPptx } from "../api/_pptxdeck.js";
import { parseJson } from "../api/_decklib.js";

const deck = { title: "Yapay Zeka", tagline: "Giriş", theme: "tekno",
  slides: [
    {type:"title", title:"Yapay Zekaya Giriş", tagline:"Modern bir bakış"},
    {type:"content", title:"Nedir?", bullets:["Makine öğrenmesi nedir", "Derin öğrenme temelleri", "Gerçek kullanım alanları"], note:"sunucu notu"},
    {type:"closing", title:"Özet", bullets:["Başladık", "Devam edelim"]},
  ]};
let pass=0, fail=0;
function chk(n,c){ if(c){pass++;console.log("  \u2705 "+n);} else {fail++;console.log("  \u274c "+n);} }

const html = renderHtml(deck, { coverImage: null });
chk("HTML üretildi, <section class=slide ...> x3", (html.match(/<section class="slide/g)||[]).length === 3);
chk("HTML başlık içeriyor", html.includes("Yapay Zekaya Giriş"));
chk("HTML print/PDF talimatı var (@page)", html.includes("@page"));
chk("HTML keyboard navigasyonu var", html.includes("ArrowRight"));

const buf = await buildPptx(deck);
chk("PPTX zip (PK) başlığı", buf.length > 500 && buf.slice(0,2).toString() === "PK");
chk("PPTX >= 4KB", buf.length > 4000);

const j = parseJson('```json\n{"title":"x","slides":[]}\n```');
chk("parseJson kırpma", j.title === "x" && Array.isArray(j.slides));

console.log(`\n== ${pass} pass, ${fail} fail ==`);
process.exit(fail?1:0);
