import { FormEvent, useState } from "react";
import { ExternalLink, Search, Youtube, Loader2, Video, ListVideo, Radio } from "lucide-react";

type Kind = "video" | "channel" | "playlist";
type ResultItem = {
  id: string;
  kind: Kind;
  title: string;
  description: string;
  channelTitle: string;
  publishedAt: string | null;
  thumbnail: string | null;
  url: string;
};

const kinds: { value: Kind; label: string; icon: typeof Video }[] = [
  { value: "video", label: "Videolar", icon: Video },
  { value: "channel", label: "Kanallar", icon: Radio },
  { value: "playlist", label: "Oynatma listeleri", icon: ListVideo },
];

export default function YouTubeIntelligence() {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Kind>("video");
  const [items, setItems] = useState<ResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  async function search(event: FormEvent) {
    event.preventDefault();
    if (query.trim().length < 2) {
      setError("En az 2 karakter yaz.");
      return;
    }
    setLoading(true);
    setError("");
    setSearched(true);
    try {
      const params = new URLSearchParams({ q: query.trim(), type: kind, maxResults: "8" });
      const response = await fetch(`/api/youtube-search?${params.toString()}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Arama başarısız oldu.");
      setItems(data.items || []);
    } catch (err) {
      setItems([]);
      setError(err instanceof Error ? err.message : "Beklenmeyen bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#0b0b0f] text-white px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <a href="/app" className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white transition">← Mini'ye dön</a>
        <header className="mt-8 mb-8">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-400"><Youtube size={26} /></div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-red-300">MINI PERSONAL INTELLIGENCE</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">YouTube Zekâsı</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/60">Videoları, kanalları ve oynatma listelerini ara. Sonuçları açıp Mini ile birlikte araştırmak için kaynak olarak kullan.</p>
        </header>

        <form onSubmit={search} className="rounded-3xl border border-white/10 bg-white/[0.04] p-3 sm:p-4">
          <label htmlFor="youtube-query" className="mb-2 block text-sm font-medium text-white/80">Ne aramak istiyorsun?</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input id="youtube-query" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Örn. açık kaynak kodlama ajanları" className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm outline-none transition placeholder:text-white/30 focus:border-red-400/60" />
            <button type="submit" disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-red-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-400 disabled:opacity-60">
              {loading ? <Loader2 className="animate-spin" size={17} /> : <Search size={17} />}
              {loading ? "Aranıyor..." : "YouTube'da ara"}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {kinds.map(({ value, label, icon: Icon }) => (
              <button key={value} type="button" onClick={() => setKind(value)} className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs transition ${kind === value ? "border-red-400/50 bg-red-500/15 text-red-200" : "border-white/10 text-white/60 hover:bg-white/5"}`}>
                <Icon size={14} />{label}
              </button>
            ))}
          </div>
        </form>

        {error && <div role="alert" className="mt-5 rounded-2xl border border-red-400/20 bg-red-500/10 p-4 text-sm text-red-200">{error}</div>}
        {searched && !loading && !error && items.length === 0 && <div className="mt-6 rounded-2xl border border-white/10 p-6 text-sm text-white/60">Sonuç bulunamadı. Farklı kelimeler deneyebilirsin.</div>}

        {items.length > 0 && <div className="mt-6 flex items-center justify-between"><h2 className="text-lg font-semibold">Arama sonuçları</h2><span className="text-xs text-white/40">{items.length} sonuç</span></div>}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {items.map((item) => (
            <article key={item.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.035] transition hover:border-white/20">
              {item.thumbnail && <a href={item.url} target="_blank" rel="noreferrer" className="block aspect-video overflow-hidden bg-white/5"><img src={item.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 hover:scale-[1.02]" /></a>}
              <div className="p-4">
                <h3 className="line-clamp-2 text-sm font-semibold leading-5">{item.title}</h3>
                <p className="mt-2 text-xs text-red-200/80">{item.channelTitle}</p>
                <p className="mt-2 line-clamp-3 text-xs leading-5 text-white/50">{item.description || "Açıklama yok."}</p>
                <div className="mt-4 flex items-center justify-between gap-3">
                  {item.publishedAt && <time className="text-[11px] text-white/35">{new Date(item.publishedAt).toLocaleDateString("tr-TR")}</time>}
                  <a href={item.url} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-white/80 hover:text-white">YouTube'da aç <ExternalLink size={13} /></a>
                </div>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-10 border-t border-white/10 pt-5 text-xs leading-5 text-white/35">Sonuçlar YouTube Data API üzerinden gelir. Günlük API kotası ve Google Cloud anahtar kısıtlamaları geçerlidir.</p>
      </div>
    </main>
  );
}
