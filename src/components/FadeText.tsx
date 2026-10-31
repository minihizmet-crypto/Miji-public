// Akış sırasında metnin SONUNDAKİ karakterleri yumuşakça belirginleştirir (Claude uygulaması gibi).
// Akış bitince normal Markdown'a döner. Kod bloğu açıksa (``` tek sayıda) bozmamak için efekt uygulanmaz.
import { MarkdownRenderer } from "@/components/MarkdownRenderer";

const TAIL = 9;

export function FadeText({ content, streaming, className = "" }: { content: string; streaming?: boolean; className?: string }) {
  if (!content) return null;
  const fences = (content.match(/```/g) || []).length;
  if (!streaming || fences % 2 === 1) return <MarkdownRenderer content={content} className={className} />;

  const cut = content.lastIndexOf("\n\n");
  const head = cut > 0 ? content.slice(0, cut) : "";
  const tail = cut > 0 ? content.slice(cut + 2) : content;
  const n = Math.min(TAIL, tail.length);
  const solid = tail.slice(0, tail.length - n);
  const fade = tail.slice(tail.length - n).split("");

  return (
    <div className={className}>
      {head && <MarkdownRenderer content={head} />}
      <div className="markdown-content mini-prose text-foreground select-text">
        <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {solid}
          {fade.map((ch, i) => (
            <span
              key={solid.length + i}
              style={{
                opacity: n > 1 ? 1 - (i / (n - 1)) * 0.85 : 0.4,
                transition: "opacity .3s ease",
                animation: "mini-char-in .35s ease-out",
              }}
            >
              {ch}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
