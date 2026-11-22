import { createContext, useContext } from "react";
export type Ctx = { openSearch: () => void; openSettings: (tab?: string) => void; openLang: () => void; toggleSide: () => void; user: { name: string; email: string; avatar?: string } };
export const MiniCtx = createContext<Ctx>(null as any);
export const useMini = () => useContext(MiniCtx);
