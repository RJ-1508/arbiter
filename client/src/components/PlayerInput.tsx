import { useState } from "react";
import { useGameStore } from "../store/gameStore";
import { socket } from "../lib/socket";

// Module-level so the hint stays dismissed across remounts (page turns); resets on reload.
let hintDismissed = false;

export default function PlayerInput() {
  const [text, setText] = useState("");
  const [showHint, setShowHint] = useState(() => !hintDismissed);
  const gameId = useGameStore((s) => s.gameId);
  const startTurn = useGameStore((s) => s.startTurn);
  const isStreaming = useGameStore((s) => s.isStreaming);

  if (isStreaming) return null;

  const handleSubmit = () => {
    if (!text.trim() || !gameId) return;
    startTurn(text);
    socket.emit("player:input", { gameId, input: text });
    setText("");
  };

  return (
    <div className="command-input-wrapper">
      <input
        className="command-input"
        value={text}
        placeholder={showHint ? "Type your next move here" : undefined}
        onFocus={() => {
          hintDismissed = true;
          setShowHint(false);
        }}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
      />
    </div>
  );
}
