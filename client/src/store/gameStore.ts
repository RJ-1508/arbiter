import { create } from "zustand";
import type { Player, InventoryItem } from "../types";

export const MAX_TURNS_PER_PAGE = 4;
export type Turn = { command: string; narration: string };

interface GameState {
  gameId: string | null;
  player: Player | null;
  items: InventoryItem[];
  narrative: string;
  isStreaming: boolean;
  lastCommand: string;
  currentLocation: { name: string } | null;
  pageTurns: Turn[];
  turnHistory: Turn[];
  currentPage: number;
  maxPage: number;
  turnError: string | null;
  isPageTurning: boolean;
  setGameId: (id: string) => void;
  setTurnState: (s: { player: Player; items: InventoryItem[]; location?: { name: string } }) => void;
  appendToken: (token: string) => void;
  startTurn: (cmd: string) => void;
  endTurn: () => void;
  failTurn: (message?: string) => void;
  clearPageTurns: () => void;
  keepLastPageTurn: () => void;
  pushTurn: (turn: Turn) => void;
  setLocation: (location: { name: string } | null) => void;
  pageBack: () => void;
  pageForward: () => void;
  setPageTurning: (v: boolean) => void;
}

let turnWatchdog: ReturnType<typeof setTimeout> | undefined;

export const useGameStore = create<GameState>((set, get) => ({
  gameId: null,
  player: null,
  items: [],
  narrative: "",
  isStreaming: false,
  lastCommand: "",
  currentLocation: null,
  pageTurns: [],
  turnHistory: [],
  currentPage: 0,
  maxPage: 0,
  turnError: null,
  isPageTurning: false,

  setGameId: (id) => set({ gameId: id }),
  setTurnState: (s) => set({ player: s.player, items: s.items, currentLocation: s.location ?? null }),
  appendToken: (token) => set((state) => ({ narrative: state.narrative + token })),
  startTurn: (cmd) => {
    clearTimeout(turnWatchdog);
    turnWatchdog = setTimeout(() => get().failTurn("No response from the server."), 60_000);
    set({ narrative: "", isStreaming: true, lastCommand: cmd, turnError: null });
  },

  endTurn: () => {
    clearTimeout(turnWatchdog);
    set((state) => {
      const newTurn = { command: state.lastCommand, narration: state.narrative };
      return {
        isStreaming: false,
        pageTurns: [...state.pageTurns, newTurn],
        turnHistory: [...state.turnHistory, newTurn],
      };
    });
  },

  failTurn: (message) => {
    clearTimeout(turnWatchdog);
    set({
      isStreaming: false,
      turnError: `The ink refuses to settle — the words are lost to the dark. (${message ?? "Something went wrong; try again."})`,
    });
  },

  clearPageTurns: () => set({ pageTurns: [] }),

  keepLastPageTurn: () =>
    set((state) => {
      const newPage = state.maxPage + 1;
      return {
        pageTurns: state.turnHistory.slice(newPage * MAX_TURNS_PER_PAGE),
        currentPage: newPage,
        maxPage: newPage,
      };
    }),

  pushTurn: (turn) =>
    set((state) => ({
      pageTurns: [...state.pageTurns, turn],
      turnHistory: [...state.turnHistory, turn],
    })),

  setLocation: (location) => set({ currentLocation: location }),

  pageBack: () =>
    set((state) => {
      if (state.currentPage <= 0) return {};
      const newPage = state.currentPage - 1;
      const start = newPage * MAX_TURNS_PER_PAGE;
      return {
        currentPage: newPage,
        pageTurns: state.turnHistory.slice(start, start + MAX_TURNS_PER_PAGE),
      };
    }),

  pageForward: () =>
    set((state) => {
      if (state.currentPage >= state.maxPage) return {};
      const newPage = state.currentPage + 1;
      const start = newPage * MAX_TURNS_PER_PAGE;
      const pageTurns =
        newPage < state.maxPage
          ? state.turnHistory.slice(start, start + MAX_TURNS_PER_PAGE)
          : state.turnHistory.slice(start); // live page: show all remaining turns
      return { currentPage: newPage, pageTurns };
    }),

  setPageTurning: (v) => set({ isPageTurning: v }),
}));
