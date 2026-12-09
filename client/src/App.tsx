import { useEffect, useRef, useState } from "react";
import "./App.css";
import { socket, SERVER_URL } from "./lib/socket";
import { useGameStore, MAX_TURNS_PER_PAGE } from "./store/gameStore";
import { useGameSocket } from "./hooks/useGameSocket";
import PlayerInput from "./components/PlayerInput";
import NarrativePanel from "./components/NarrativePanel";
import StatsSidebar from "./components/StatsSidebar";
import { InventoryPanel } from "./components/InventoryPanel";

const HUE: Record<string, number> = {
  "collapsed entrance": 40,
  "flooded hall": 205,
  "the sunken vault": 150,
};

type GamePhase = "title" | "transitioning" | "playing";

export default function App() {
  const setGameId = useGameStore((s) => s.setGameId);
  const gameId = useGameStore((s) => s.gameId);
  useGameSocket();

  const currentLocation = useGameStore((s) => s.currentLocation);
  const pageTurns = useGameStore((s) => s.pageTurns);
  const currentPage = useGameStore((s) => s.currentPage);
  const maxPage = useGameStore((s) => s.maxPage);
  const keepLastPageTurn = useGameStore((s) => s.keepLastPageTurn);
  const pushTurn = useGameStore((s) => s.pushTurn);
  const setLocation = useGameStore((s) => s.setLocation);
  const setPageTurning = useGameStore((s) => s.setPageTurning);

  const papyrusRef = useRef<HTMLDivElement>(null);
  const candleWarmRef = useRef<HTMLDivElement>(null);
  const candleCoolRef = useRef<HTMLDivElement>(null);
  const prevLocationRef = useRef<string | null | undefined>(undefined);
  const [titleRevealed, setTitleRevealed] = useState(false);
  const [gamePhase, setGamePhase] = useState<GamePhase>("title");
  const [titleContentFading, setTitleContentFading] = useState(false);
  const [waitingForGame, setWaitingForGame] = useState(false);
  const [startError, setStartError] = useState(false);
  const isPageTurning = useRef(false);
  const prevPageTurnsLengthRef = useRef(0);

  // Reveal "ARBITER" on mount, disconnect socket on unmount
  useEffect(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => setTitleRevealed(true)));
    return () => { socket.disconnect(); };
  }, []);

  function triggerPageTurn(onMidpoint: () => void, onComplete?: () => void) {
    if (isPageTurning.current) return;
    isPageTurning.current = true;
    setPageTurning(true);
    papyrusRef.current?.classList.add("turning");
    setTimeout(() => {
      onMidpoint();
      papyrusRef.current?.classList.remove("turning");
      isPageTurning.current = false;
      setPageTurning(false);
      onComplete?.();
    }, 2500);
  }

  // Location hue update + location-change page turn (only active during play)
  useEffect(() => {
    if (gamePhase !== "playing") return;
    const name = currentLocation?.name ?? null;
    const hue = HUE[name?.toLowerCase() ?? ""] ?? 40;
    document.documentElement.style.setProperty("--accent-hue", String(hue));

    if (prevLocationRef.current === undefined) {
      if (name === null) return;
      prevLocationRef.current = name;
      requestAnimationFrame(() => requestAnimationFrame(() => setTitleRevealed(true)));
      return;
    }

    if (name !== prevLocationRef.current && prevLocationRef.current !== null) {
      if (isPageTurning.current) return;
      isPageTurning.current = true;
      setPageTurning(true);
      setTitleRevealed(false);
      papyrusRef.current?.classList.add("turning");
      requestAnimationFrame(() =>
        requestAnimationFrame(() => setTitleRevealed(true))
      );
      setTimeout(() => {
        papyrusRef.current?.classList.remove("turning");
        isPageTurning.current = false;
        setPageTurning(false);
      }, 2500);
    }

    prevLocationRef.current = name;
  }, [currentLocation, gamePhase]);

  // Overflow page turn: when visible page exceeds MAX_TURNS_PER_PAGE
  useEffect(() => {
    const len = pageTurns.length;
    if (
      len > prevPageTurnsLengthRef.current &&
      len > MAX_TURNS_PER_PAGE &&
      !isPageTurning.current
    ) {
      triggerPageTurn(() => keepLastPageTurn());
    }
    prevPageTurnsLengthRef.current = len;
  }, [pageTurns.length]);

  function resetToTitle() {
    socket.disconnect();
    setStartError(true);
    setTitleContentFading(false);
    setGamePhase("title");
    requestAnimationFrame(() => requestAnimationFrame(() => setTitleRevealed(true)));
  }

  async function handleStartGame() {
    setGamePhase("transitioning"); // disable button immediately
    setStartError(false);
    setTitleContentFading(true);
    setTitleRevealed(false);

    // Brief candle flare
    candleWarmRef.current?.classList.add("candle-flare");
    candleCoolRef.current?.classList.add("candle-flare");
    setTimeout(() => {
      candleWarmRef.current?.classList.remove("candle-flare");
      candleCoolRef.current?.classList.remove("candle-flare");
    }, 1600);

    // Fire API + socket in parallel with the visual transition
    const gamePromise = fetch(`${SERVER_URL}/api/games`, { method: "POST", signal: AbortSignal.timeout(90_000) }).then((r) => {
      if (!r.ok) throw new Error(`create game failed: ${r.status}`);
      return r.json();
    });
    socket.connect();

    // Track whether game data arrives before the animation finishes
    let gameReady = false;
    let gameFailed = false;
    gamePromise.then(() => { gameReady = true; }).catch((err) => {
      console.error("game creation failed:", err);
      gameFailed = true;
    });

    await new Promise((resolve) => setTimeout(resolve, 2000));

    if (gameFailed) {
      resetToTitle();
      return;
    }

    setGamePhase("playing");
    if (!gameReady) setWaitingForGame(true);

    try {
      const data = await gamePromise;
      setWaitingForGame(false);
      setGameId(data.gameId);
      if (data.locationName) setLocation({ name: data.locationName });
      if (data.openingNarration) pushTurn({ command: "", narration: data.openingNarration });
    } catch {
      setWaitingForGame(false);
      resetToTitle();
    }
  }

  const isPlaying = gamePhase === "playing";
  const h1Text = isPlaying ? (currentLocation?.name ?? " ") : "ARBITER";

  return (
    <>
      <div
        ref={candleWarmRef}
        className={`candle-warm${waitingForGame ? " candle-pulsing" : ""}`}
        aria-hidden="true"
      />
      <div
        ref={candleCoolRef}
        className={`candle-cool${waitingForGame ? " candle-pulsing" : ""}`}
        aria-hidden="true"
      />
      <div className="fog-layer" aria-hidden="true" />
      <div className="app-layout">
        <div className="reading-area">
          <h1
            className={`location-title${titleRevealed ? " revealed" : ""}${!isPlaying ? " title-screen" : ""}`}
          >
            {h1Text}
          </h1>
          <div ref={papyrusRef} className="papyrus">
            {!isPlaying ? (
              <div className={`title-content${titleContentFading ? " fading" : ""}`}>
                <p className="narration">
                  Enter a text-based RPG where you find yourself stranded at the collapsed
                  entrance of a sunken vault. Navigate your way through these halls to find
                  the lost saber. Beware, you may not be alone.
                </p>
                <p className="narration"><strong>Instructions</strong></p>
                <ul className="narration">
                  <li>
                    Type your next move in regular English, and allow the Arbiter to curate
                    your adventure for you.
                  </li>
                  <li>
                    If you are lost you can simply ask where you are, what items may be near
                    you and what exits you can take from your position.
                  </li>
                  <li>
                    The story will appear on this papyrus in front of you, while your stats
                    and inventory appear on the sidebar as you play the game.
                  </li>
                </ul>
                <button
                  className="start-button"
                  onClick={handleStartGame}
                  disabled={gamePhase !== "title"}
                >
                  › Enter the Halls
                </button>
                {startError && (
                  <p className="start-error">The vault door will not budge. (Could not reach the server — try again.)</p>
                )}
              </div>
            ) : (
              <>
                {waitingForGame && <p className="narration">Generating the map…</p>}
                <NarrativePanel />
                {gameId && currentPage === maxPage && <PlayerInput />}
              </>
            )}
          </div>
        </div>
        <aside className="sidebar">
          <InventoryPanel />
          <StatsSidebar />
        </aside>
      </div>
    </>
  );
}
