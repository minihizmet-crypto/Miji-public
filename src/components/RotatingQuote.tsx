import { useEffect, useState } from "react";
import { QUOTES, QUOTE_INTERVAL_MS } from "../lib/quotes";

function pickNext(current: number | null): number {
  if (QUOTES.length <= 1) return 0;
  let i = -1;
  do {
    i = Math.floor(Math.random() * QUOTES.length);
  } while (i === current);
  return i;
}

export default function RotatingQuote({ className = "" }: { className?: string }) {
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let out: ReturnType<typeof setTimeout>;
    const timer = setInterval(() => {
      // sessizce soldur, sonra yeni & rastgele sözü getir
      setVisible(false);
      out = setTimeout(() => {
        setIdx(pickNext(idx));
        setVisible(true);
      }, 700);
    }, QUOTE_INTERVAL_MS);
    return () => {
      clearInterval(timer);
      clearTimeout(out);
    };
  }, [idx]);

  return (
    <p
      className={`transition-opacity duration-700 ease-in-out ${
        visible ? "opacity-100" : "opacity-0"
      } ${className}`}
    >
      {QUOTES[idx]}
    </p>
  );
}
