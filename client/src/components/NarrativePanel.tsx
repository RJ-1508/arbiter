import { useEffect, useRef } from "react";
import { useGameStore } from "../store/gameStore";
import type { Turn } from "../store/gameStore";

function NarrationBlock({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        el.classList.remove("narration-enter");
        el.classList.add("narration-revealed");
      })
    );
  }, []);
  return (
    <div ref={ref} className="narration narration-enter">
      {text}
    </div>
  );
}

function PlayerCommandBlock({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        el.classList.remove("narration-enter");
        el.classList.add("narration-revealed");
      })
    );
  }, []);
  return (
    <div ref={ref} className="player-command narration-enter">
      {text}
    </div>
  );
}

export default function NarrativePanel() {
  const pageTurns = useGameStore((s) => s.pageTurns);
  const isStreaming = useGameStore((s) => s.isStreaming);
  const lastCommand = useGameStore((s) => s.lastCommand);
  const pageBack = useGameStore((s) => s.pageBack);
  const pageForward = useGameStore((s) => s.pageForward);
  const canPageBack = useGameStore((s) => s.currentPage > 0);
  const canPageForward = useGameStore((s) => s.currentPage < s.maxPage);
  const turnError = useGameStore((s) => s.turnError);
  const isPageTurning = useGameStore((s) => s.isPageTurning);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [pageTurns.length, isStreaming]);

  return (
    <>
      {!isStreaming && !isPageTurning && canPageBack && (
        <button className="page-nav page-nav--back" onClick={pageBack}>
          ‹ earlier
        </button>
      )}
      {pageTurns.map((turn: Turn, i: number) => (
        <div key={i}>
          {turn.command && <PlayerCommandBlock text={turn.command} />}
          <NarrationBlock text={turn.narration} />
        </div>
      ))}
      {isStreaming && lastCommand && (
        <div className="player-command">{lastCommand}</div>
      )}
      {isStreaming && (
        <div className="scribe-wait" aria-live="polite">the arbiter writes…</div>
      )}
      {!isStreaming && turnError && !canPageForward && (
        <div className="narration turn-error">{turnError}</div>
      )}
      {!isStreaming && !isPageTurning && canPageForward && (
        <button className="page-nav page-nav--forward" onClick={pageForward}>
          later ›
        </button>
      )}
      <div ref={bottomRef} />
    </>
  );
}
