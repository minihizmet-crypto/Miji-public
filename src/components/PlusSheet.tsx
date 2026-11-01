// "+" düğmesi: Gemini tarzı alt sayfa (Fotoğraflar / Kamera / Dosyalar + üretim araçları).
import { createPortal } from "react-dom";
import { Atom, Camera, Clapperboard, Image as ImageIcon, ImagePlus, Music, Paperclip } from "lucide-react";

type Props = {
  onClose: () => void;
  onPhotos: () => void;
  onCamera: () => void;
  onFiles: () => void;
  onImage: () => void;
  onMusic: () => void;
};

export function PlusSheet({ onClose, onPhotos, onCamera, onFiles, onImage, onMusic }: Props) {
  const pick = (fn: () => void) => () => { onClose(); setTimeout(fn, 60); };
  const tile = "flex h-[104px] flex-1 flex-col items-center justify-center gap-2 rounded-[28px] bg-stone-100 text-[17px] text-stone-900 active:scale-[.98] dark:bg-[#2a2b2e] dark:text-[#ececec]";
  const row = "flex w-full items-center gap-5 rounded-2xl px-3 py-3.5 text-left active:bg-stone-100 dark:active:bg-[#2a2b2e]";
  return createPortal(
    <div className="fixed inset-0 z-[125] flex items-end justify-center" style={{ animation: "mini-fade .2s ease-out" }}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-2xl rounded-t-[32px] bg-white px-4 pb-8 pt-3 text-stone-900 shadow-2xl dark:bg-[#1f1f1e] dark:text-[#ececec]" style={{ animation: "mini-sheet-up .28s cubic-bezier(.2,.8,.2,1)" }}>
        <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-stone-300 dark:bg-[#4a4a48]" />
        <div className="flex gap-2.5">
          <button className={tile} onClick={pick(onPhotos)}><ImagePlus size={26} />Fotoğraflar</button>
          <button className={tile} onClick={pick(onCamera)}><Camera size={26} />Kamera</button>
          <button className={tile} onClick={pick(onFiles)}><Paperclip size={26} />Dosyalar</button>
        </div>
        <div className="mt-4 flex flex-col">
          <button className={row} onClick={pick(onImage)}>
            <ImageIcon size={26} className="shrink-0" />
            <span><span className="block text-[18px]">Görüntü oluştur</span><span className="block text-[15px] text-stone-500 dark:text-[#9aa0a6]">Görselleştirin ve düzenleyin</span></span>
          </button>
          <button className={row} onClick={pick(onMusic)}>
            <Music size={26} className="shrink-0" />
            <span><span className="block text-[18px]">Müzik üret</span><span className="block text-[15px] text-stone-500 dark:text-[#9aa0a6]">AceMusic ile ses parçaları oluşturun</span></span>
          </button>
          <div className={`${row} opacity-50`} aria-disabled>
            <Clapperboard size={26} className="shrink-0" />
            <span className="flex-1"><span className="block text-[18px]">Video üret</span><span className="block text-[15px] text-stone-500 dark:text-[#9aa0a6]">Videolar oluşturun</span></span>
            <span className="rounded-full bg-stone-200 px-3 py-1 text-[13px] dark:bg-[#333]">Yakında</span>
          </div>
          <div className={`${row} opacity-50`} aria-disabled>
            <Atom size={26} className="shrink-0" />
            <span className="flex-1"><span className="block text-[18px]">Deep Research</span><span className="block text-[15px] text-stone-500 dark:text-[#9aa0a6]">Ayrıntılı raporlar alın</span></span>
            <span className="rounded-full bg-stone-200 px-3 py-1 text-[13px] dark:bg-[#333]">Yakında</span>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
