/**
 * UserLearningDrawer.tsx
 * "Ajan Öğrenme Modu" (Agent Learning Mode) drawer.
 *
 * ADDITIVE component: a right-side shadcn Sheet that lets the user inspect and
 * edit what the agent has learned about them (notes) plus a compact stats view.
 * Turkish UI. Props: { open, onOpenChange }.
 */

import * as React from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useUserProfile } from "@/hooks/useUserProfile";
import { busiestHour, type UserProfile } from "@/services/userProfile";

export interface UserLearningDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function bucketLabel(hour: number | null): string {
  if (hour === null) return "henüz veri yok";
  if (hour >= 0 && hour < 6) return "gece";
  if (hour < 12) return "sabah";
  if (hour < 18) return "öğlen";
  return "akşam";
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-center">
      <div className="text-lg font-semibold tabular-nums text-foreground">{value}</div>
      <div className="mt-0.5 text-[11px] leading-tight text-muted-foreground">{label}</div>
    </div>
  );
}

function StatsSummary({ profile }: { profile: UserProfile }) {
  const stats = profile.stats;
  const peak = busiestHour(profile);
  return (
    <div className="grid grid-cols-3 gap-2">
      <Stat label="Oturum" value={stats.sessions} />
      <Stat label="Mesaj" value={stats.messages} />
      <Stat label="Kısa cevap" value={stats.shortAnswers} />
      <Stat label="Kod isteği" value={stats.wantsCode} />
      <Stat label="Görsel isteği" value={stats.wantsImages} />
      <Stat label="Aktif saat" value={bucketLabel(peak)} />
    </div>
  );
}

export default function UserLearningDrawer({ open, onOpenChange }: UserLearningDrawerProps) {
  const { profile, addNote, removeNote, clear } = useUserProfile();
  const [draft, setDraft] = React.useState("");

  const handleAdd = () => {
    const value = draft.trim();
    if (!value) return;
    addNote(value);
    setDraft("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAdd();
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader className="pr-8 text-left">
          <SheetTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
            Ajan Öğrenme Modu
          </SheetTitle>
          <SheetDescription>
            Ajan senin hakkında ne öğrendi? Notları buradan düzenleyebilirsin.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 space-y-4 overflow-y-auto px-1 pb-4">
          <section className="space-y-3">
            <h3 className="text-sm font-medium text-foreground">Özet</h3>
            <StatsSummary profile={profile} />
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-foreground">
                Öğrenilen notlar
                <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {profile.notes.length}
                </span>
              </h3>
              {profile.notes.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-muted-foreground hover:text-destructive"
                  onClick={clear}
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                  Temizle
                </Button>
              )}
            </div>

            {profile.notes.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
                Henüz bir şey öğrenilmedi. Sohbet ettikçe ajan seni tanır.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {profile.notes.map((note, index) => (
                  <li
                    key={`${note}-${index}`}
                    className={cn(
                      "group flex items-start justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2",
                    )}
                  >
                    <span className="text-sm leading-snug text-foreground">{note}</span>
                    <button
                      type="button"
                      aria-label="Notu sil"
                      onClick={() => removeNote(index)}
                      className="mt-0.5 shrink-0 rounded p-1 text-muted-foreground opacity-60 transition hover:bg-muted hover:text-destructive group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="mt-auto border-t border-border pt-4">
          <div className="flex items-center gap-2">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Örn. Kullanıcı sadelik sever"
              aria-label="Not ekle"
            />
            <Button type="button" size="sm" onClick={handleAdd} disabled={!draft.trim()}>
              <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
              Not ekle
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
