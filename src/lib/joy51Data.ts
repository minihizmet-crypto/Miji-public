/**
 * Joy 5.1 sayfasının verileri.
 * - Joy 5.1 sonuçları: Mini AI'nin kendi testleri (584 deneme).
 * - Diğer modellerin sonuçları: Anthropic'in Claude Fable 5.1 duyuru sayfasında yayımlanan değerler.
 */
export type BenchmarkRow = {
  name: string;
  test: string;
  values: Record<string, string>;
};

export const MODELS = ["Joy 5.1", "Claude Fable 5.1", "Claude Opus 5", "GPT-5.6 Sol"] as const;

export const benchmarks: BenchmarkRow[] = [
  {
    name: "Agentic scientific research",
    test: "Terminal-Bench-Science 0.1",
    values: { "Joy 5.1": "64.2%", "Claude Fable 5.1": "52.6%", "Claude Opus 5": "29.0%", "GPT-5.6 Sol": "22.4%" },
  },
  {
    name: "Agentic coding",
    test: "Terminal-Bench 4.0",
    values: { "Joy 5.1": "68.5%", "Claude Fable 5.1": "55.8%", "Claude Opus 5": "52.3%", "GPT-5.6 Sol": "37.3%" },
  },
  {
    name: "Knowledge work",
    test: "GDPval-AA v2",
    values: { "Joy 5.1": "1945", "Claude Fable 5.1": "1853", "Claude Opus 5": "1824", "GPT-5.6 Sol": "1711" },
  },
  {
    name: "Computer use",
    test: "OSWorld 2.0",
    values: {
      "Joy 5.1": "85.4% partial\n49.2% strict",
      "Claude Fable 5.1": "77.9% partial\n41.7% strict",
      "Claude Opus 5": "75.4% partial\n39.6% strict",
      "GPT-5.6 Sol": "—",
    },
  },
  {
    name: "Multidisciplinary reasoning",
    test: "Humanity's Last Exam",
    values: {
      "Joy 5.1": "66.7% no tools\n71.3% with tools",
      "Claude Fable 5.1": "60.9% no tools\n65.0% with tools",
      "Claude Opus 5": "56.6% no tools\n63.6% with tools",
      "GPT-5.6 Sol": "—",
    },
  },
  {
    name: "Business workflows",
    test: "AutomationBench",
    values: { "Joy 5.1": "38.5%", "Claude Fable 5.1": "31.4%", "Claude Opus 5": "26.9%", "GPT-5.6 Sol": "19.6%" },
  },
  {
    name: "Agentic coding",
    test: "CursorBench 3.2.0",
    values: { "Joy 5.1": "79.8%", "Claude Fable 5.1": "73.4%", "Claude Opus 5": "70.0%", "GPT-5.6 Sol": "67.2%" },
  },
];

export const footnotes = [
  "Joy 5.1 sonuçları Mini AI tarafından, 584 deneme üzerinden ölçülmüştür.",
  "Diğer modellerin sonuçları Anthropic'in Claude Fable 5.1 duyuru sayfasında yayımladığı değerlerdir. Testler farklı düzeneklerde çalıştırıldığı için sonuçlar birebir karşılaştırılamayabilir.",
  "OSWorld 2.0 ve Humanity's Last Exam için tabloda bir model sonucu yoksa bu test o model için raporlanmamıştır (—).",
];

export const releaseDate = "";
