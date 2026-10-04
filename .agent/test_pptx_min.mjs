import { buildPptx } from "../api/_pptxdeck.js";
import { writeFileSync } from "node:fs";
const deck = { title: "Yapay Zeka", theme: "tekno", slides: [
  { type: "title", title: "Yapay Zekaya Giriş", tagline: "Modern bir bakış" },
  { type: "content", title: "Nedir?", bullets: ["Makine öğrenmesi", "Derin öğrenme", "Kullanım alanları"], note: "not" },
  { type: "closing", title: "Özet", bullets: ["Başladık", "Devam"] } ]};
const buf = await buildPptx(deck);
writeFileSync("/tmp/test_deck.pptx", buf);
console.log("buf bytes:", buf.length, "PK?", buf.slice(0,2).toString());
