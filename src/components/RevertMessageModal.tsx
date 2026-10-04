import React, { useState, useEffect } from "react";
import { X } from "lucide-react";

interface RevertMessageModalProps {
  open: boolean;
  initialText: string;
  onClose: () => void;
  onConfirm: (newText: string) => void;
}

export const RevertMessageModal: React.FC<RevertMessageModalProps> = ({
  open,
  initialText,
  onClose,
  onConfirm,
}) => {
  const [text, setText] = useState(initialText);

  useEffect(() => {
    setText(initialText);
  }, [initialText, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[99999] bg-stone-950/40 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in">
      {/* Modal Card Matching 574.png */}
      <div 
        className="w-full max-w-xl bg-white dark:bg-zinc-900 border border-neutral-200 dark:border-zinc-800 rounded-[24px] p-6 shadow-2xl space-y-4 animate-scale-in select-text"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Title */}
        <h3 className="text-base sm:text-[17px] font-bold text-neutral-900 dark:text-zinc-100 tracking-tight">
          Mesajı düzenle ve yeniden gönder?
        </h3>

        {/* Textarea with blue focus border */}
        <div className="rounded-2xl border-2 border-blue-400 dark:border-blue-500 bg-white dark:bg-zinc-950 overflow-hidden shadow-xs">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            autoFocus
            className="w-full p-4 text-[14.5px] leading-relaxed text-neutral-900 dark:text-zinc-100 placeholder-neutral-400 bg-transparent resize-none outline-none font-sans"
            placeholder="Mesajınızı düzenleyin..."
          />
        </div>

        {/* Informational Subtitle */}
        <p className="text-xs text-neutral-500 dark:text-zinc-400 leading-relaxed">
          Mesajınız güncellenecek ve sohbet buradan devam edecek. Bu noktadan sonraki değişiklikler sohbette kalır ve dilediğiniz zaman tekrar uygulanabilir.
        </p>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-neutral-700 dark:text-zinc-300 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            İptal
          </button>
          <button
            type="button"
            onClick={() => {
              if (text.trim()) {
                onConfirm(text.trim());
              }
            }}
            className="px-5 py-2.5 rounded-full text-sm font-semibold border border-neutral-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-neutral-900 dark:text-zinc-100 hover:bg-neutral-50 dark:hover:bg-zinc-750 shadow-xs transition-all active:scale-95 cursor-pointer"
          >
            Düzenle ve Yeniden Gönder
          </button>
        </div>
      </div>
    </div>
  );
};
