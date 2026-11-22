/** Sohbeti sunucusuz paylaşmak için bağlantıya sıkıştırıp gömer (#d=...). */
export type SharedChat = { t: string; m: { r: "u" | "a"; x: string }[] };

const b64u = (bytes: Uint8Array) => {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64u = (s: string) => {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0)) as Uint8Array;
};
async function pipe(bytes: Uint8Array, stream: any): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export async function encodeChat(c: SharedChat): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(c));
  const CS = (globalThis as any).CompressionStream;
  if (CS) {
    try { return "g." + b64u(await pipe(raw, new CS("gzip"))); } catch {}
  }
  return "p." + b64u(raw);
}

export async function decodeChat(token: string): Promise<SharedChat | null> {
  try {
    const kind = token.slice(0, 2);
    const bytes: Uint8Array = unb64u(token.slice(2));
    let raw: Uint8Array = bytes;
    if (kind === "g.") {
      const DS = (globalThis as any).DecompressionStream;
      if (!DS) return null;
      raw = await pipe(bytes, new DS("gzip"));
    } else if (kind !== "p.") return null;
    const data = JSON.parse(new TextDecoder().decode(raw));
    if (!data || !Array.isArray(data.m)) return null;
    return { t: String(data.t || "Paylaşılan sohbet"), m: data.m.filter((x: any) => x && (x.r === "u" || x.r === "a")).map((x: any) => ({ r: x.r, x: String(x.x ?? "") })) };
  } catch {
    return null;
  }
}

export async function shareLink(title: string, msgs: { role: "user" | "assistant"; text: string }[]): Promise<string> {
  const token = await encodeChat({ t: title, m: msgs.filter((m) => m.text).map((m) => ({ r: m.role === "user" ? "u" : "a", x: m.text })) });
  return `${location.origin}/yeni/paylasilan#d=${token}`;
}
