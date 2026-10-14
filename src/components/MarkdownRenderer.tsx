import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Copy, Check } from "lucide-react";

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) {
    // fallback aşağıda
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.left = "-9999px";
    el.style.top = "-9999px";
    document.body.appendChild(el);
    el.focus();
    el.select();
    const success = document.execCommand("copy");
    document.body.removeChild(el);
    return success;
  } catch (_) {
    return false;
  }
}

function CodeBlock({ className, children, ...props }: React.HTMLAttributes<HTMLElement> & { inline?: boolean }) {
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || "");
  const lang = match ? match[1] : "";
  const codeString = String(children || "").replace(/\n$/, "");

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(codeString);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="relative my-3 rounded-2xl overflow-hidden border border-neutral-200/80 dark:border-zinc-800 bg-neutral-900 text-zinc-100 shadow-sm font-sans">
      <div className="flex items-center justify-between px-4 py-2 bg-neutral-950/70 border-b border-zinc-800/80 text-xs text-zinc-400 select-none">
        <span className="font-mono text-[11.5px] uppercase tracking-wider font-semibold text-zinc-300">
          {lang || "kod"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11.5px] font-medium text-zinc-400 hover:text-white hover:bg-zinc-800/60 transition-colors cursor-pointer"
          title="Kodu kopyala"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400">Kopyalandı</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Kopyala</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-[13.5px] leading-relaxed font-mono">
        <code className={className} {...props}>
          {children}
        </code>
      </pre>
    </div>
  );
}

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

// Büyük cevaplarda ağır Markdown AST/toolbar ağacı yerine hafif blok biçimlendirmesi kullan.
function renderLiteInline(text: string, prefix: string): React.ReactNode {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\)|https?:\/\/[^\s]+)/g);
  return tokens.map((token, index) => {
    if (!token) return null;
    if (token.startsWith("**") && token.endsWith("**")) {
      return <strong key={prefix + index}>{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith("`") && token.endsWith("`")) {
      return <code key={prefix + index} className="rounded bg-neutral-100 px-1 dark:bg-zinc-800">{token.slice(1, -1)}</code>;
    }
    const markdownLink = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (markdownLink) {
      return <a key={prefix + index} href={markdownLink[2]} target="_blank" rel="noreferrer noopener" className="text-blue-600 underline dark:text-blue-400">{markdownLink[1]}</a>;
    }
    if (/^https?:\/\//i.test(token)) {
      return <a key={prefix + index} href={token} target="_blank" rel="noreferrer noopener" className="text-blue-600 underline dark:text-blue-400">{token}</a>;
    }
    return <React.Fragment key={prefix + index}>{token}</React.Fragment>;
  });
}

function LongResponseFallback({ content, className = "" }: MarkdownRendererProps) {
  const blocks = content.split(/(```[\s\S]*?```)/g);
  return (
    <div className={`markdown-content space-y-2 text-[14.5px] leading-relaxed text-foreground select-text ${className}`}>
      {blocks.map((block, blockIndex) => {
        const codeMatch = block.match(/^```([^\n]*)\n([\s\S]*?)```$/);
        if (codeMatch) {
          return (
            <pre key={`code-${blockIndex}`} className="my-3 max-w-full overflow-x-auto rounded-xl border border-neutral-200 bg-neutral-900 p-3 text-[12px] leading-relaxed text-zinc-100 dark:border-zinc-800">
              <code>{codeMatch[2]}</code>
            </pre>
          );
        }
        return block.split(/\n{2,}/).filter((part) => part.trim()).map((part, partIndex) => {
          const key = `${blockIndex}-${partIndex}`;
          const heading = part.match(/^(#{1,3})\s+(.+)$/);
          if (heading) {
            const HeadingTag = heading[1].length === 1 ? "h2" : "h3";
            return <HeadingTag key={key} className="my-2 font-bold">{renderLiteInline(heading[2], key)}</HeadingTag>;
          }
          const lines = part.split("\n");
          if (lines.every((line) => /^\s*[-*+]\s+/.test(line))) {
            return <ul key={key} className="my-2 list-disc space-y-1 pl-5">{lines.map((line, i) => <li key={i}>{renderLiteInline(line.replace(/^\s*[-*+]\s+/, ""), key + "-" + i)}</li>)}</ul>;
          }
          if (lines.every((line) => /^\s*\d+[.)]\s+/.test(line))) {
            return <ol key={key} className="my-2 list-decimal space-y-1 pl-5">{lines.map((line, i) => <li key={i}>{renderLiteInline(line.replace(/^\s*\d+[.)]\s+/, ""), key + "-" + i)}</li>)}</ol>;
          }
          if (lines.every((line) => /^\s*>\s?/.test(line))) {
            return <blockquote key={key} className="my-2 border-l-2 border-blue-500 pl-3 italic text-neutral-600 dark:text-zinc-400">{lines.map((line, i) => <React.Fragment key={i}>{renderLiteInline(line.replace(/^\s*>\s?/, ""), key + "-" + i)}{i < lines.length - 1 ? "\n" : ""}</React.Fragment>)}</blockquote>;
          }
          return <p key={key} className="my-1.5 whitespace-pre-wrap break-words leading-relaxed">{renderLiteInline(part, key)}</p>;
        });
      })}
    </div>
  );
}

export const MarkdownRenderer = React.memo(function MarkdownRenderer({ content, className = "" }: MarkdownRendererProps) {
  if (!content) return null;
  // Mobil cihazlarda on binlerce karakterlik yanıtın tek seferde ağır biçimde ayrıştırılmasını önle.
  if (content.length > 30000) return <LongResponseFallback content={content} className={className} />;

  return (
    <div className={`markdown-content space-y-2 text-[14.5px] leading-relaxed text-foreground select-text ${className}`}>
      <ReactMarkdown
        components={{
          code({ inline, className, children, ...props }: any) {
            if (inline) {
              return (
                <code
                  className="px-1.5 py-0.5 mx-0.5 rounded-md bg-neutral-100 dark:bg-zinc-800 text-neutral-900 dark:text-zinc-200 border border-neutral-200/80 dark:border-zinc-700/80 font-mono text-[13px] font-medium inline-block"
                  {...props}
                >
                  {children}
                </code>
              );
            }
            return (
              <CodeBlock className={className} {...props}>
                {children}
              </CodeBlock>
            );
          },
          p({ children }) {
            return <p className="my-1.5 leading-relaxed">{children}</p>;
          },
          ul({ children }) {
            return <ul className="my-2 list-disc pl-5 space-y-1">{children}</ul>;
          },
          ol({ children }) {
            return <ol className="my-2 list-decimal pl-5 space-y-1">{children}</ol>;
          },
          li({ children }) {
            return <li className="leading-relaxed">{children}</li>;
          },
          h1({ children }) {
            return <h1 className="text-lg font-bold mt-3 mb-1.5 text-foreground">{children}</h1>;
          },
          h2({ children }) {
            return <h2 className="text-base font-bold mt-2.5 mb-1 text-foreground">{children}</h2>;
          },
          h3({ children }) {
            return <h3 className="text-[15px] font-semibold mt-2 mb-1 text-foreground">{children}</h3>;
          },
          blockquote({ children }) {
            return (
              <blockquote className="my-2 border-l-3 border-blue-500 pl-3 italic text-neutral-600 dark:text-zinc-400">
                {children}
              </blockquote>
            );
          },
          strong({ children }) {
            return <strong className="font-semibold text-foreground">{children}</strong>;
          },
          a({ href, children }) {
            const isExt = /^https?:\/\//i.test(href || "");
            return (
              <a
                href={href}
                target={isExt ? "_blank" : undefined}
                rel={isExt ? "noreferrer noopener" : undefined}
                className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:opacity-80 transition-opacity"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});
