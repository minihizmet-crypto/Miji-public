              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
 * THINKING STATE (Unboxed Seamless Trigger)
 * ───────────────────────────────────────────────────────── */
export interface ThinkingStateProps extends React.HTMLAttributes<HTMLDivElement> {
  nodes?: TraceNode[];
  tools?: Record<string, ToolDefinition>;
  autoPlay?: boolean;
  defaultExpanded?: boolean;
  workingLabel?: string;
  onSettled?: () => void;
  /** Canlı mod: düğümler dışarıdan akar (SSE). Oynatma zamanlayıcısı yok, hepsi görünür. */
  live?: boolean;
  /** live=true iken: bu blok hâlâ çalışıyor mu? (Working... / Worked for N seconds) */
  running?: boolean;
}

export const ThinkingState = React.forwardRef<HTMLDivElement, ThinkingStateProps>(
  (
    {
      nodes = [],
      tools = DEFAULT_TOOL_REGISTRY,
      autoPlay = true,
      defaultExpanded,
      workingLabel = "Working...",
      onSettled,
      live = false,
      running = false,
      className,
      style,
      ...props
    },
    ref
  ) => {
    // Hide the standalone CSS trace item (icon + "CSS" chip) so the next
    // trace row moves directly into its former position.
    const visibleNodes = React.useMemo(
      () =>
        nodes.filter((node) => {
          const values = [
            node.primary,
            node.secondary,
            node.toolName,
            node.type,
          ]
            .filter(Boolean)
            .map((value) => String(value).trim().toLowerCase());
          return !values.some((value) => value === "css" || value === "css3");
        }),
      [nodes]
    );

    const totalNodes = visibleNodes.length;
    const [activeIndex, setActiveIndex] = React.useState(autoPlay ? 0 : totalNodes);
    const [isWorking, setIsWorking] = React.useState(autoPlay);
    const [manualExpanded, setManualExpanded] = React.useState<boolean | null>(
      defaultExpanded !== undefined ? defaultExpanded : null
    );

    const startTimeRef = React.useRef<number>(Date.now());
    const [elapsedSeconds, setElapsedSeconds] = React.useState<number>(0);
    const isWorkingRef = React.useRef(isWorking);
    isWorkingRef.current = isWorking;

    const onSettledRef = React.useRef(onSettled);
    onSettledRef.current = onSettled;

    // autoPlay=false (statik akış) iken yeni düğümler geldikçe HEPSİ görünsün:
    // aksi halde activeIndex mount anındaki sayıda donuyor ve sonraki adımlar
    // (ekran görüntüsü, dosya işlemleri) hiç çizilmiyor.
    React.useEffect(() => {
      if (!autoPlay) setActiveIndex(totalNodes);
    }, [autoPlay, totalNodes]);

    React.useEffect(() => {
      if (!autoPlay) return;
      startTimeRef.current = Date.now();

      const timer = setInterval(() => {
        if (!isWorkingRef.current) {
          clearInterval(timer);
          return;
        }
        const diff = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
        setElapsedSeconds(diff);
      }, 250);

      return () => clearInterval(timer);
    }, [autoPlay]);

    // Canlı mod: çalışırken süreyi say, bitince son değerde dondur.
    React.useEffect(() => {
      if (!live || !running) return;
      const tick = () =>
        setElapsedSeconds(Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)));
      tick();
      const timer = setInterval(tick, 250);
      return () => {
        clearInterval(timer);
        tick();
      };
    }, [live, running]);

    const working = live ? running : isWorking;

    const advanceStep = React.useCallback(() => {
      setActiveIndex((prev) => {
        const next = prev + 1;
        if (next >= totalNodes) {
          setIsWorking(false);
          const finalDuration = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
          setElapsedSeconds(finalDuration);
        }
        return next;
      });
    }, [totalNodes]);

    React.useEffect(() => {
      if (!autoPlay || !isWorking || activeIndex >= totalNodes) return;

      const currentNode = visibleNodes[activeIndex];
      if (currentNode?.type === "reasoning") return;

      const delay =
        currentNode?.type === "tool" || currentNode?.type === "terminal"
          ? 2200
          : currentNode?.type === "search"
          ? 2400
          : 1700;

      const timer = setTimeout(() => {
        advanceStep();
      }, delay);

      return () => clearTimeout(timer);
    }, [activeIndex, autoPlay, isWorking, totalNodes, visibleNodes, advanceStep]);

    React.useEffect(() => {
      if (!isWorking && autoPlay) {
        onSettledRef.current?.();
      }
    }, [isWorking, autoPlay]);

    const isGlobalExpanded = manualExpanded !== null ? manualExpanded : working;

    return (
      <div
        ref={ref}
        className={cn("flex w-full flex-col font-sans select-none text-foreground", className)}
        style={style}
        {...props}
      >
        <style>{`
          @keyframes agent-pixel-on {
            0%, 100% { opacity: 0.15; transform: scale(0.9); }
            50% { opacity: 0.95; transform: scale(1.1); }
          }
          @keyframes agent-shimmer {
            0% { background-position: 200% 0; }
            100% { background-position: -200% 0; }
          }
          @keyframes agent-fade {
            from { opacity: 0; transform: translateY(2px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}</style>

        <button
          type="button"
          aria-expanded={isGlobalExpanded}
          onClick={() => setManualExpanded((prev) => !(prev !== null ? prev : working))}
          className={cn(
            "group flex w-fit items-center gap-1.5 p-0 bg-transparent text-left transition-colors duration-150 cursor-pointer",
            "text-muted-foreground/75 hover:text-foreground font-normal text-[13.5px] leading-relaxed",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none rounded-xs"
          )}
        >
          {working && <PixelDotsLoader />}

          <span className="text-[13.5px] font-normal transition-colors">
            {working ? (
              <span
                className="bg-clip-text text-transparent font-medium"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg, var(--color-muted-foreground, oklch(0.55 0 0)) 35%, var(--color-foreground, oklch(0.95 0 0)) 50%, var(--color-muted-foreground, oklch(0.55 0 0)) 65%)",
                  backgroundSize: "200% 100%",
                  animation: "agent-shimmer 1.5s linear infinite",
                }}
              >
                {workingLabel}
              </span>
            ) : (
              <span>
                Worked for <span className="tabular-nums font-mono text-[12px]">{Math.max(1, elapsedSeconds)}</span> {Math.max(1, elapsedSeconds) === 1 ? "second" : "seconds"}
              </span>
            )}
          </span>

          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-3 opacity-30 transition-transform duration-300 group-hover:opacity-80",
              isGlobalExpanded ? "rotate-180" : "rotate-0"
            )}
          />
        </button>

        <div
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
            isGlobalExpanded
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0 pointer-events-none"
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="mt-1 ml-2 border-l border-border/60 py-0.5 pl-2 flex flex-col gap-0.5">
              {(live ? visibleNodes : visibleNodes.slice(0, activeIndex + 1)).map((node, idx) => {
                const isLiveTail = live && running && idx === visibleNodes.length - 1;
                const isNodeActive = live ? isLiveTail : idx === activeIndex && isWorking;
                const isNodeFinished = live ? !isLiveTail : idx < activeIndex || !isWorking;

                if (node.type === "reasoning" && node.sentences) {
                  return (
                    <NestedReasoningBlock
                      key={idx}
                      sentences={node.sentences}
                      durationSeconds={node.durationSeconds}
                      isActive={live ? false : isNodeActive}
                      isFinished={live ? true : isNodeFinished}
                      onFinished={advanceStep}
                    />
                  );
                }

                return (
                  <TracePillRow
                    key={idx}
                    node={node}
                    isActive={isNodeActive}