// The student's last game against the engine, when it isn't over: a game started on the phone
// has to be offered on the computer too. Each device reopens the game it had open last
// (boot.ts, its snapshot), so "Game in progress" can't only look at the open game.
import { create } from "zustand";
import { hasBackend, listen } from "../backend";
import { db, type GameSummary } from "../db";
import { useStore } from "../store";

export const useUnfinished = create<{ game: GameSummary | null }>(() => ({ game: null }));

/** Rereads it from the database: the newest game played here (not imported, not free play). */
export async function refreshUnfinished() {
  if (!hasBackend()) return;
  try {
    const games = await db.listGames(10);
    const last = games.find((g) => !g.source && g.studentColor !== "both" && g.plies > 0);
    useUnfinished.setState({ game: last && !last.result ? last : null });
  } catch (e) {
    // Offline: keep what's known.
    console.warn("could not look for an unfinished game", e);
  }
}

export function initUnfinished() {
  if (!hasBackend()) return;
  void refreshUnfinished();
  let timer: number | undefined;
  const soon = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => void refreshUnfinished(), 500);
  };
  listen("game-changed", soon);
  listen("resync", soon);
  // A game ending or starting here.
  useStore.subscribe((s, prev) => {
    if (s.gameId !== prev.gameId || s.meta.result !== prev.meta.result) soon();
  });
}
