import { GraphState } from "../state.js";
import { RULES } from "../../engine/rules.js";
import { canAddItem } from "../../engine/boundHelpers.js";
import seedData from "../../content/adventure.seed.json" with { type: "json" };

export async function inventoryHandler(state: typeof GraphState.State) {
  const { loadedState, actionParams } = state;

  const intent = actionParams.inventoryIntent as "pick_up" | "drop" | "use";
  const inventory = loadedState.inventory as any[];

  if (intent === "pick_up") {
    if (!canAddItem(inventory.length, RULES.inventory.cap)) {
      return {
        toolResults: [{ ok: false, reason: "inventory_full" }],
        proposedStateChanges: {},
      };
    }

    const requestedName = actionParams.item;
    if (
      typeof requestedName !== "string" ||
      requestedName.trim().length === 0
    ) {
      return {
        toolResults: [{ ok: false, reason: "no_item_specified" }],
        proposedStateChanges: {},
      };
    }

    const lootTable = loadedState.currentLocation.lootTable;
    const available = Array.isArray(lootTable) ? (lootTable as any[]) : [];
    const normalizedRequest = requestedName.trim().toLowerCase();

    let matched: { key: string; itemType: string; name: string } | undefined;
    for (const entry of available) {
      const itemKey = entry?.itemKey as string | undefined;
      if (!itemKey) continue;
      const candidate = seedData.items.find((i) => i.key === itemKey);
      if (!candidate) continue;
      const candidateName = candidate.name.trim().toLowerCase();
      const candidateKey = candidate.key.trim().toLowerCase();
      if (
        normalizedRequest === candidateName ||
        normalizedRequest === candidateKey ||
        normalizedRequest.includes(candidateName)
      ) {
        matched = candidate;
        break;
      }
    }

    if (!matched) {
      return {
        toolResults: [
          { ok: false, reason: "item_not_here", requested: requestedName },
        ],
        proposedStateChanges: {},
      };
    }

    const matchedName = matched.name.trim().toLowerCase();
    if (
      inventory.some(
        (row) => (row.name as string).trim().toLowerCase() === matchedName,
      )
    ) {
      return {
        toolResults: [
          { ok: false, reason: "already_taken", item: matched.name },
        ],
        proposedStateChanges: {},
      };
    }

    return {
      toolResults: [
        {
          ok: true,
          intent,
          item: { name: matched.name, itemType: matched.itemType },
        },
      ],
      proposedStateChanges: {
        addItem: { name: matched.name, itemType: matched.itemType, quantity: 1 },
      },
    };
  }

  if (intent === "drop" || intent === "use") {
    const requestedName = actionParams.item;
    if (
      typeof requestedName !== "string" ||
      requestedName.trim().length === 0
    ) {
      return {
        toolResults: [{ ok: false, reason: "no_item_specified" }],
        proposedStateChanges: {},
      };
    }

    const normalizedRequest = requestedName.trim().toLowerCase();
    const found = inventory.find((row) => {
      const rowName = (row.name as string).trim().toLowerCase();
      return normalizedRequest === rowName || normalizedRequest.includes(rowName);
    });

    if (!found) {
      return {
        toolResults: [
          { ok: false, reason: "item_not_held", requested: requestedName },
        ],
        proposedStateChanges: {},
      };
    }

    if (intent === "drop") {
      return {
        toolResults: [
          { ok: true, intent, itemId: found.id, name: found.name },
        ],
        proposedStateChanges: { removeItemId: found.id },
      };
    }

    // use: leaves the item in inventory, does not consume it
    return {
      toolResults: [{ ok: true, intent, itemId: found.id, name: found.name }],
      proposedStateChanges: {},
    };
  }

  return {
    toolResults: [{ ok: false, reason: "unknown_intent" }],
    proposedStateChanges: {},
  };
}
