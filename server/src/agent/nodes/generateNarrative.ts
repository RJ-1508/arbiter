import { GraphState } from "../state.js";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { NARRATIVE_SYSTEM_PROMPT } from "../prompts/narrative.js";
import seedData from "../../content/adventure.seed.json" with { type: "json" };

const model = new ChatGoogleGenerativeAI({
  model: "gemini-3.5-flash-lite",
  temperature: 0.8,
  maxRetries: 1,
  // MINIMAL is valid for Gemini 3.x but missing from @langchain/google-genai types
  thinkingConfig: { thinkingLevel: "MINIMAL" as "LOW" },
});

export async function generateNarrative(state: typeof GraphState.State) {
  const userMessage = buildNarrativePrompt(state);

  const res = await model.invoke([
    { role: "system", content: NARRATIVE_SYSTEM_PROMPT },
    { role: "user", content: userMessage },
  ]);
  return { narrative: res.content as string };
}

function buildNarrativePrompt(state: typeof GraphState.State): string {
  const { playerInput, actionType, toolResults, loadedState } = state;
  const lines: string[] = [];

  lines.push(`Player input: "${playerInput}"`);
  lines.push(`Action type: "${actionType}"`);

  const loc = loadedState.currentLocation;
  lines.push(`Location: ${loc.name} — ${loc.description}`);

  const exitKeys = Object.keys((loc.exits ?? {}) as Record<string, string>);
  lines.push(`Exits: ${exitKeys.join(", ") || "none"}`);

  const npcsHere = loadedState.npcs
    .filter((n: any) => n.locationId === loc.id)
    .map((n: any) => n.name);
  lines.push(`Characters here: ${npcsHere.join(", ") || "none"}`);

  const held = new Set(
    (loadedState.inventory as any[]).map((i) =>
      (i.name as string).trim().toLowerCase(),
    ),
  );
  const loot = Array.isArray(loc.lootTable) ? (loc.lootTable as any[]) : [];
  const itemsHere = loot
    .map((e) => seedData.items.find((i) => i.key === e?.itemKey)?.name)
    .filter(
      (name): name is string =>
        !!name && !held.has(name.trim().toLowerCase()),
    );
  lines.push(`Items here: ${itemsHere.join(", ") || "none"}`);

  const results = toolResults as any[];
  lines.push(`Mechanical outcome: ${summarizeOutcome(results)}`);

  if (actionType === "dialogue") {
    const r = results[0] as any;
    const npc = loadedState.npcs.find((n: any) => n.id === r.npcId);
    if (npc) {
      lines.push(`NPC: ${npc.name}, currently feeling "${npc.disposition}".`);
      const recent = (npc.dialogueHistory ?? [])
        .slice(-4)
        .map((d: any) => `${d.speaker}: ${d.text}`)
        .join("\n");
      if (recent) lines.push(`Recent conversation:\n${recent}`);
    }
  }

  return lines.join("\n");
}

function summarizeOutcome(toolResults: any[]): string {
  const r = toolResults[0] ?? {};

  if (r.ok === false)
    return `The action couldn't happen (${r.reason}). Convey this in-fiction.`;

  if (r.hit === false) return `The attack missed.`;
  if (r.hit === true)
    return (
      `The attack hit${r.isCrit ? " critically" : ""} for ${r.damage} damage; ` +
      `the target is now at ${r.npcHp} HP${r.npcHp <= 0 ? " (defeated)" : ""}.`
    );
  if (
    r.oldDisposition &&
    r.newDisposition &&
    r.oldDisposition !== r.newDisposition
  )
    return `${r.npcName}'s mood shifted from "${r.oldDisposition}" to "${r.newDisposition}".`;
  if (r.success === true) return `The attempt succeeded.`;
  if (r.success === false) return `The attempt failed.`;

  return JSON.stringify(r);
}
