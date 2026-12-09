import { GraphState } from "../state.js";

export async function movementHandler(state: typeof GraphState.State) {
  const { loadedState, actionParams } = state;
  const current = loadedState.currentLocation;
  const requested =
    typeof actionParams.exit === "string"
      ? actionParams.exit.trim().toLowerCase()
      : "";
  const exits = (current.exits ?? {}) as Record<string, string>;
  const key = requested
    ? Object.keys(exits).find((k) => {
        const name = k.trim().toLowerCase();
        return requested === name || requested.includes(name);
      })
    : undefined;
  const destinationId =
    key && Object.hasOwn(exits, key) ? exits[key] : undefined;
  if (!destinationId) {
    return {
      toolResults: [{ ok: false, reason: "no_exit_that_way" }],
      proposedStateChanges: {},
    };
  }
  return {
    toolResults: [{ ok: true, exit: actionParams.exit, destinationId }],
    proposedStateChanges: { newLocationId: destinationId },
  };
}
