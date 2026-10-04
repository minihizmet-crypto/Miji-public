"use client";
import { useState, useEffect } from "react";
import { Coins, Infinity as InfinityIcon } from "lucide-react";
import { getTokenState, isTokenUnlimited, formatTokens, formatCountdown, getMsUntilTokenReset, TokenState } from "@/lib/tokens";

// Sohbet üst barında her zaman görünen canlı token sayacı.
// Kalan token hakkını ve 00:00 UTC'ye geri sayımı saniye saniye gösterir.
export function TokenCounterChip({ onClick }: { onClick?: () => void }) {
  const [st, setSt] = useState<TokenState>(() => getTokenState());
  const [ms, setMs] = useState<number>(() => getMsUntilTokenReset());
  const [unlimited, setUnlimited] = useState<boolean>(() => isTokenUnlimited());

  useEffect(() => {
    const update = () => {
      setSt(getTokenState());
      setMs(getMsUntilTokenReset());
      setUnlimited(isTokenUnlimited());
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 h-10 pl-2.5 pr-3 rounded-full bg-white dark:bg-stone-800 shadow-sm border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 transition"
      title={
        unlimited
          ? "Sınırsız token hakkın var"
          : `Bugünkü 50M token hakkın, ${formatCountdown(ms)} sonra yenilenecek. Tıkla: detay`
      }
      aria-label="Token kalan"
    >
      <Coins className="w-4 h-4 text-violet-500" />
      <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
        {unlimited ? (
          <span className="inline-flex items-center gap-0.5">
            <InfinityIcon className="w-3.5 h-3.5 text-violet-500" /> Sınırsız
          </span>
        ) : (
          `${formatTokens(st.remaining)} token kaldı`
        )}
      </span>
      {!unlimited && (
        <span className="font-mono text-[10px] text-stone-400 dark:text-stone-500 tabular-nums leading-none whitespace-nowrap">
          {formatCountdown(ms)}
        </span>
      )}
    </button>
  );
}
