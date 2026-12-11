import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { DAILY_CREDITS_EVENT, getDailyCredits, type DailyCreditStatus } from "./credits";
import { useMini } from "./ctx";

export function useDailyCredits(): DailyCreditStatus {
  const [credits, setCredits] = useState(() => getDailyCredits());

  useEffect(() => {
    const refresh = () => setCredits(getDailyCredits());
    const onVisibility = () => { if (document.visibilityState === "visible") refresh(); };
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener(DAILY_CREDITS_EVENT, refresh);
    window.addEventListener("storage", refresh);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(DAILY_CREDITS_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return credits;
}

export default function CreditBadge({ onClick }: { onClick: () => void }) {
  const credits = useDailyCredits();
  const { user } = useMini();
  const initials = (user.name || "A").trim().slice(0, 1).toLocaleUpperCase("tr-TR");
  const refill = new Date(credits.resetsAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

  return (
    <button
      type="button"
      className="m-credit-badge"
      onClick={onClick}
      title={`${credits.balance} / ${credits.limit} günlük ücretsiz kredi · Her gün ${refill}'de yenilenir`}
      aria-label={`${credits.balance} / ${credits.limit} günlük ücretsiz kredi. Kredi ayrıntılarını aç.`}
    >
      <span className="m-credit-value"><Sparkles aria-hidden="true" className="m-ic" />{credits.balance}</span>
      <span className="m-credit-avatar" aria-hidden="true">
        {user.avatar ? <img src={user.avatar} alt="" /> : initials}
      </span>
    </button>
  );
}
