import { useSyncExternalStore } from "react";
import { setLazyPersist } from "./store";

let busyId: string | null = null;
let ctl: AbortController | null = null;
let stoppedFlag = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const useBusy = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => busyId);
export const isBusy = () => busyId !== null;
export const wasStopped = () => stoppedFlag;
export const signal = () => ctl?.signal;

/** Bir akış başlatır (sohbet veya ajan). Meşgulse false döner. */
export function begin(chatId: string): boolean {
  if (busyId) return false;
  busyId = chatId; stoppedFlag = false; ctl = new AbortController();
  setLazyPersist(true); emit();
  return true;
}
export function end(chatId: string) {
  if (busyId === chatId) { busyId = null; ctl = null; setLazyPersist(false); emit(); }
}
export function stopStreaming() {
  stoppedFlag = true;
  try { ctl?.abort(); } catch {}
  busyId = null; ctl = null; setLazyPersist(false); emit();
}
