// Mini AI — Plan seçenekleri yakında.
// Kullanıcı plan kısmına tıklayınca "Çok yakında" bilgilendirmesi gösterir.
import React from "react";
import { Sparkles, Rocket, X } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export type PricingDialogProps = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
};

export function PricingDialog({ open, onOpenChange }: PricingDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-sm p-0 overflow-hidden rounded-[1.8rem] border-0"
        style={{ background: "linear-gradient(180deg, #faf7f5 0%, #fff 30%, #ffeedd 100%)" }}
      >
        <div className="relative px-6 py-8 text-center">
          <button
            onClick={() => onOpenChange(false)}
            className="absolute right-3 top-3 rounded-full p-1.5 text-stone-400 hover:bg-stone-100 transition"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-lg shadow-fuchsia-500/30">
            <Rocket className="w-8 h-8 text-white" />
          </div>

          <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-700">
            <Sparkles className="w-3.5 h-3.5" /> Yakında
          </div>

          <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">Çok Yakında!</h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-500">
            Plan seçenekleri ve yükseltme seçenekleri üzerinde çalışıyoruz.
            Ufak bir sabır, harika şeyler geliyor. 🚀
          </p>

          <Button
            className="mt-6 w-full rounded-2xl bg-stone-900 text-white hover:bg-stone-800"
            onClick={() => onOpenChange(false)}
          >
            Anlaşıldı
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
