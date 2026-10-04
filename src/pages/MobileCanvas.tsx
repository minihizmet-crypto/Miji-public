import { useState } from "react";
import {
  ArrowLeft, ChevronDown, Wrench, Paperclip, MoreHorizontal,
  Lightbulb, Check, Clock, User, Cloud, X, Folder, Monitor, Sparkles, Play, Send, Plus, Search, PanelBottom
} from "lucide-react";

/* ============================================================
   MobileCanvas — GIF'teki mobil "Canvas / Proje Calisma Alani"
   arayuzunun birebir kopyasi. Karanlik tema, mobil-first.
   ============================================================ */

type Activity = { icon: any; text: string; time: string };
type Artifact = { thumb: string; icon: any; title: string; type: string; grad: string };

const activities: Activity[] = [
  { icon: Check, text: "Checkpoint made", time: "2 days ago" },
  { icon: Clock, text: "Worked for 2 minutes", time: "" },
  { icon: User, text: "Raouf Chebri completed: Add Velocity Club membership…", time: "" },
  { icon: Cloud, text: "Updated environment", time: "" },
];

const heroes = [
  { n: "1", title: "Hero – City Nights", desc: "the silver Ferrari on a rain-slicked street with the glowing skyline" },
  { n: "2", title: "Hero – Riviera Coast", desc: "the white McLaren with doors up above the Monaco-style harbor" },
  { n: "3", title: "Hero – Studio Showroom", desc: "the deep blue Bugatti under dramatic spotlighting" },
];

const artifacts: Artifact[] = [
  { thumb: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=200", icon: Monitor, title: "Velocity – Superca…", type: "Website", grad: "from-neutral-800 to-neutral-900" },
  { thumb: "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=200", icon: Sparkles, title: "Canvas", type: "Design", grad: "from-neutral-800 to-neutral-900" },
  { thumb: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=200", icon: Monitor, title: "Hero – City Nights", type: "Design", grad: "from-neutral-800 to-neutral-900" },
];

export default function MobileCanvas() {
  const [tab, setTab] = useState(0);
  const [drawer, setDrawer] = useState(false);

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden bg-[#0f0f10] text-neutral-100 select-none">
      {/* ---- App Bar ---- */}
      <header className="flex h-[52px] shrink-0 items-center gap-2 border-b border-neutral-800/80 bg-[#161617] px-3">
        <button className="text-neutral-300"><ArrowLeft size={20} /></button>
        <button className="flex min-w-0 flex-1 items-center justify-center gap-1 text-[15px] font-medium">
          <span className="truncate">Velocity Car Rental</span>
          <ChevronDown size={15} className="shrink-0 text-neutral-400" />
        </button>
        <div className="flex items-center gap-3 text-neutral-300">
          <button><Wrench size={18} /></button>
          <button><Paperclip size={18} /></button>
          <button><MoreHorizontal size={18} /></button>
        </div>
      </header>

      {/* ---- Scrollable Content ---- */}
      <main className="flex-1 overflow-y-auto px-4 pb-24 pt-4 [scrollbar-width:thin]">
        {/* Hero variants */}
        <div className="space-y-3">
          {heroes.map((h) => (
            <button key={h.n} className="block w-full rounded-xl border border-neutral-800/60 bg-[#161617] p-3 text-left">
              <span className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-neutral-800 text-[11px] font-bold text-white">{h.n}</span>
                <span className="text-sm font-semibold">{h.title}</span>
              </span>
              <p className="mt-1 text-[12px] leading-snug text-neutral-400">{h.desc}</p>
            </button>
          ))}
        </div>

        {/* Explanation paragraphs */}
        <div className="mt-4 space-y-3 text-[13px] leading-relaxed text-neutral-400">
          <p>
            Each one is the exact hero from your live home page — same headline, dark gradient
            overlay, and gold "Explore Our Collection" button — just with a different background
            image, so you're comparing apples to apples. I also fixed a font issue in the mockup
            preview environment so the serif headline renders correctly.
          </p>
          <p>Your live app is untouched. When you've picked a favorite, tell me which one and I'll swap it into the real home page.</p>
        </div>

        {/* Activity / progress */}
        <div className="mt-5 space-y-0.5">
          {activities.map((a, i) => (
            <button key={i} className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-neutral-800/40">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-800/70 text-neutral-300">
                <a.icon size={16} />
              </span>
              <span className="min-w-0 flex-1 truncate text-[13px] text-neutral-300">
                {a.text}
                {a.time && <span className="ml-1.5 text-[11px] text-neutral-500">{a.time}</span>}
              </span>
              <ChevronDown size={15} className="shrink-0 text-neutral-500" />
            </button>
          ))}
        </div>

        {/* Suggested next tasks */}
        <div className="mt-5 rounded-2xl border border-neutral-800/70 bg-[#1c1c1e] p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Lightbulb size={16} className="text-amber-300" />
              Suggested next tasks
            </span>
            <button className="text-neutral-400"><X size={16} /></button>
          </div>
          <p className="mt-1 text-[12px] text-neutral-500">Select a task to view the plan</p>
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-neutral-800/70 bg-[#141415] p-3">
            <p className="min-w-0 flex-1 text-[13px] leading-snug text-neutral-300">
              Prevent members from claiming a paid tier without approval <span className="text-neutral-500">Charge m with real p</span>
            </p>
            <button className="flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[12px] font-semibold text-white">
              Start <Check size={13} />
            </button>
          </div>
        </div>

        {/* Make, test, iterate -> artifact cards */}
        <div className="mt-5">
          <p className="px-1 text-[12px] text-neutral-500">Make, test, iterate…</p>
          <div className="mt-2 flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none]">
            {artifacts.map((a, i) => (
              <button
                key={i}
                onClick={() => setDrawer(true)}
                className="w-[150px] shrink-0 overflow-hidden rounded-xl border border-neutral-800/70 bg-[#161617] text-left"
              >
                <div className={`h-[84px] w-full bg-gradient-to-br ${a.grad}`}>
                  <img src={a.thumb} alt="" className="h-full w-full object-cover opacity-90" />
                </div>
                <div className="p-2">
                  <div className="flex items-center gap-1.5 text-neutral-100">
                    <a.icon size={13} className="text-neutral-400" />
                    <span className="truncate text-[12px] font-medium">{a.title}</span>
                  </div>
                  <span className="text-[10px] uppercase tracking-wide text-neutral-500">{a.type}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </main>

      {/* ---- Bottom Bar ---- */}
      <footer className="absolute inset-x-0 bottom-0 flex h-[62px] items-center border-t border-neutral-800/80 bg-[#161617] px-3">
        <button className="flex items-center gap-1.5 rounded-lg text-[13px] font-medium">
          <Folder size={17} className="text-neutral-300" /> Open Canvas
        </button>
        <button className="ml-auto flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-800/70"><PanelBottom size={18} /></button>
        <button className="ml-2 flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-800/70"><Search size={18} /></button>
        <button className="ml-2 flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-800/70"><Plus size={18} /></button>
        <button className="ml-auto bg-transparent px-2 text-neutral-400" aria-label="More"><MoreHorizontal size={18} /></button>
      </footer>

      {/* ---- Artifact Drawer ---- */}
      {drawer && (
        <div className="absolute inset-0 z-20">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawer(false)} />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-neutral-700 bg-[#151516] p-4 pb-8">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-700" />
            <p className="text-sm font-semibold">Artifact</p>
            <p className="mt-1 text-[12px] text-neutral-400">Open Canvas / Velocity – Superca…</p>
            <div className="mt-3 flex items-center gap-2">
              <button className="flex-1 rounded-lg bg-blue-600 py-2 text-[13px] font-semibold">Open</button>
              <button className="rounded-lg bg-neutral-800 px-3 py-2 text-neutral-300"><Send size={16} /></button>
            </div>
          </div>
        </div>
      )}

      {/* fake tab switch (visual only) */}
      <div className="hidden"><button onClick={() => setTab(tab + 1)} /></div>
    </div>
  );
}
