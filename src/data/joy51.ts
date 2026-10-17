/**
 * Joy 5.1 sayfasının verileri. Rakamları YALNIZCA gerçek ölçüm sonuçlarınla doldur.
 * `benchmarks` boşken sayfada tablo yerine "sonuçlar yakında" notu görünür.
 *
 * Örnek satır:
 * { name: "Agentic coding", test: "Terminal-Bench 4.0", values: { "Joy 5.1": "55.8%", "Claude Opus 5": "52.3%" } }
 */
export type BenchmarkRow = {
  name: string;
  test: string;
  note?: string;
  values: Record<string, string>;
};

export const MODELS = ["Joy 5.1", "Joy 5", "Claude Opus 5"] as const;

export const benchmarks: BenchmarkRow[] = [];

export const releaseDate = ""; // örn. "Oct 20, 2026"
