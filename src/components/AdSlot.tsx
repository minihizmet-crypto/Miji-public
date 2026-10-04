import React, { useEffect, useRef } from "react";

// ===========================================================================
// MINI AI — İnce / Doğal Reklam Slotu
// ---------------------------------------------------------------------------
//  * Kapat tuşu YOK, pop-up YOK — sadece asistan cevabının altında küçük bir
//    "Sponsor" satırı.
//  * Gösterim sıklığı: 10 dakikada en fazla 1 (localStorage throttle).
//  * AdSense script'i zaten index.html <head>'inde (sayfa açılışını yavaşlatmaz).
//
// KURULUM: AdSense panelinde bir "Reklam birimi" (ad unit) oluştur. data-ad-slot
// değerini aşağıdaki DEFAULT_AD_SLOT'a yapıştır (ya da build sonrası tarayıcıda
// localStorage'a "mini_ad_slot" anahtarıyla yaz — kod runtime'da okur).
// Slot boşken reklam render edilmez: uygulama kırılmaz, sadece gösterim yok.
// ===========================================================================

const AD_CLIENT = "ca-pub-2698545350772222";
// TODO: AdSense -> Reklam Birimleri -> (kendi birimin) -> data-ad-slot buraya
const DEFAULT_AD_SLOT = "";
const CLIENT_STORAGE_KEY = "mini_ad_slot";

const THROTTLE_MS = 10 * 60 * 1000; // 10 dakika
const STORAGE_KEY = "mini_ad_last_shown_at";

// Slot değerini RUNTIME'da çözüyoruz (derleme anında bilinmeyen) — böylece kod
// bundle'da kalır ve derleme-anı dead-code elenesinden etkilenmez.
function getAdSlot(): string {
  try {
    const stored = localStorage.getItem(CLIENT_STORAGE_KEY);
    if (stored && stored.trim()) return stored.trim();
  } catch {
    /* yoksay */
  }
  return DEFAULT_AD_SLOT;
}

function canShowAd(): boolean {
  try {
    const last = Number(localStorage.getItem(STORAGE_KEY) || 0);
    return Date.now() - last >= THROTTLE_MS;
  } catch {
    return true;
  }
}

function markAdShown(): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(Date.now()));
  } catch {
    /* yoksay */
  }
}

export function AdSlot() {
  const slot = getAdSlot();
  const [show, setShow] = React.useState(false);
  const pushed = useRef(false);

  useEffect(() => {
    if (!getAdSlot() || !canShowAd()) return;
    setShow(true);
  }, []);

  useEffect(() => {
    if (!show || !getAdSlot() || pushed.current) return;
    pushed.current = true;
    markAdShown();
    try {
      const w = window as any;
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
    } catch {
      /* yoksay */
    }
  }, [show]);

  if (!show || !getAdSlot()) return null;

  return (
    <div className="mx-auto mt-2 w-full max-w-[520px] select-none">
      <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-wider text-stone-400 dark:text-stone-500">
        <span className="h-px w-6 bg-stone-300 dark:bg-stone-700" />
        Sponsor
        <span className="h-px w-6 bg-stone-300 dark:bg-stone-700" />
      </div>
      <div className="mt-1 overflow-hidden rounded-xl border border-stone-200/70 dark:border-stone-800 bg-white/60 dark:bg-stone-900/60">
        <ins
          className="adsbygoogle"
          style={{ display: "block" }}
          data-ad-client={AD_CLIENT}
          data-ad-slot={slot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    </div>
  );
}
