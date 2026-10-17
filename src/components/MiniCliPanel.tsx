import React from "react";
import { Terminal } from "lucide-react";

export default function MiniCliPanel() {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center">
      <Terminal className="h-6 w-6 text-neutral-400" />
      <p className="text-sm font-medium">Mini CLI geçici olarak kapalı</p>
      <p className="max-w-xs text-xs text-neutral-500">Daha iyi bir sürüm üzerinde çalışıyoruz.</p>
    </div>
  );
}
