import { Download, Presentation } from "lucide-react";
import { useParams } from "react-router-dom";

export default function PresentationPublicPage() {
  const { key } = useParams();
  const source = key ? `/api/presentation?key=${encodeURIComponent(key)}` : "";
  const download = source ? `${source}&mode=download` : "";
  return (
    <main className="min-h-screen bg-stone-100 p-3 text-stone-900 dark:bg-stone-950 dark:text-stone-100 sm:p-6">
      <div className="mx-auto flex min-h-[calc(100vh-1.5rem)] max-w-6xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-stone-900 sm:min-h-[calc(100vh-3rem)]">
        <header className="flex items-center justify-between border-b border-stone-200 px-4 py-3 dark:border-stone-800 sm:px-6">
          <div className="flex items-center gap-2 text-sm font-bold"><Presentation className="h-4 w-4 text-violet-600" />Mini AI Sunumu</div>
          {download && <a href={download} className="flex items-center gap-1.5 rounded-xl bg-stone-900 px-3 py-2 text-xs font-semibold text-white hover:opacity-90 dark:bg-white dark:text-stone-900"><Download className="h-3.5 w-3.5" />İndir</a>}
        </header>
        {source ? <iframe src={source} title="Sunum ön izlemesi" className="min-h-[calc(100vh-7rem)] w-full flex-1 border-0" /> : <div className="flex flex-1 items-center justify-center p-8 text-sm text-stone-500">Sunum bağlantısı geçersiz.</div>}
      </div>
    </main>
  );
}
