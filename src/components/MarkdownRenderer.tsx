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

export function MarkdownRenderer({ content, className = "" }: MarkdownRendererProps) {
  if (!content) return null;

  return (
    <div className={`markdown-content mini-prose space-y-2 text-foreground select-text ${className}`}>
      <ReactMarkdown
        components={{
          code({ inline, className, children, ...props }: any) {
            const isInline = inline ?? (!/language-/.test(className || "") && !String(children ?? "").includes("\n"));
            if (isInline) {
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
            return <p className="my-3">{children}</p>;
          },
          ul({ children }) {
            return <ul className="my-3 list-disc pl-6 space-y-1.5">{children}</ul>;
          },
          ol({ children }) {
            return <ol className="my-3 list-decimal pl-6 space-y-1.5">{children}</ol>;
          },
          li({ children }) {
            return <li>{children}</li>;
          },
          h1({ children }) {
            return <h1 className="mini-h1 font-bold mt-5 mb-2 text-foreground">{children}</h1>;
          },
          h2({ children }) {
            return <h2 className="mini-h2 font-bold mt-4 mb-2 text-foreground">{children}</h2>;
          },
          h3({ children }) {
            return <h3 className="mini-h3 font-bold mt-3 mb-1.5 text-foreground">{children}</h3>;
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
}
