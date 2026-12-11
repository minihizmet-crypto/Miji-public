import { Sparkles } from "lucide-react";
import { DAILY_FREE_CREDITS } from "./credits";
import { useDailyCredits } from "./CreditBadge";

export default function CreditsPanel() {
  const credits = useDailyCredits();
  const refill = new Date(credits.resetsAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  const percent = Math.max(0, Math.min(100, (credits.balance / DAILY_FREE_CREDITS) * 100));

  return (
    <>
      <h3>Günlük ücretsiz krediler</h3>
      <section className="m-card m-credit-card" aria-label="Günlük kredi bakiyesi">
        <div className="m-credit-card-head">
          <span className="m-credit-icon"><Sparkles aria-hidden="true" className="m-ic" /></span>
          <div className="m-credit-copy">
            <b>Ücretsiz kullanım</b>
            <small>Her gün {DAILY_FREE_CREDITS} kredi · yerel saatle {refill}'de yenilenir</small>
          </div>
          <strong className="m-credit-total">{credits.balance}<small>/{DAILY_FREE_CREDITS}</small></strong>
        </div>
        <div className="m-credit-progress" role="progressbar" aria-label="Kalan günlük krediler" aria-valuemin={0} aria-valuemax={DAILY_FREE_CREDITS} aria-valuenow={credits.balance}>
          <span style={{ width: `${percent}%` }} />
        </div>
        <p className="m-credit-description">Her gönderilen mesaj 5–20 kredi kullanır. Kısa mesajlar daha az; uzun, görsel içeren veya ajan istekleri daha fazla kredi kullanır.</p>
        <div className="m-credit-tiers" aria-label="Mesaj kredi ücretleri">
          <span>Kısa <b>5</b></span><span>Normal <b>8</b></span><span>Uzun <b>12</b></span><span>Çok uzun <b>16</b></span><span>Görsel <b>20</b></span>
        </div>
      </section>
    </>
  );
}
