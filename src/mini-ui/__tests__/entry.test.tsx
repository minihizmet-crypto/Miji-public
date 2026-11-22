import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";

// App.tsx'teki Entry mantığının aynısı (App'in ağır bağımlılıklarını yüklememek için burada kopya test edilir).
const Entry = () => {
  const loc = useLocation();
  if (/access_token|id_token/.test(loc.hash)) return <div>ESKI</div>;
  return <Navigate to={{ pathname: "/yeni", search: loc.search, hash: loc.hash }} replace />;
};
const Shell = ({ at }: { at: string }) => (
  <MemoryRouter initialEntries={[at]}><Routes><Route path="/" element={<Entry />} /><Route path="/app" element={<Entry />} /><Route path="/yeni" element={<Where />} /></Routes></MemoryRouter>
);
const Where = () => { const l = useLocation(); return <div>YENI{l.search}{l.hash}</div>; };

describe("giriş noktası", () => {
  it("/ ve /app yeni arayüze gider, sorgu parametresini korur", () => {
    render(<Shell at="/app?x=1" />);
    expect(screen.getByText("YENI?x=1")).toBeInTheDocument();
  });
  it("Google giriş dönüşünde (#id_token) eski sayfa işlesin", () => {
    render(<Shell at="/#id_token=abc" />);
    expect(screen.getByText("ESKI")).toBeInTheDocument();
  });
});
