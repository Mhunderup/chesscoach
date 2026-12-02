// The student's opening repertoire, and how their real games went against it. A repertoire is a
// list of openings (a name, a side and the lines, pasted as PGN with variations); every real game
// is put in the bucket of the opening it followed, or in "Unprepared" when it left the repertoire
// where nothing was prepared. Per bucket: results, performance rating, how closely the student kept
// to their lines, where they left them, the opponents' moves nothing was prepared for, and how the
// position stood when the preparation ran out. Positions are matched without move counters, so a
// move-order transposition stays in the repertoire. No engine runs here: evals come from the
// stored post-game analysis.
import { Chess } from "chess.js";
import { START_FEN } from "../chess/line";
import type { GameSummary } from "../db";
import type { Color } from "../store";
import { fenKey, forStudent, outcome, type TrainingGame, type TrainingMove } from "../training/games";
import { openingName } from "./book";

/** One opening of the repertoire, as the student wrote it (kept in the `repertoire` setting). */
export interface RepertoireOpening {
  id: string;
  name: string;
  color: Color;
  /** PGN movetext: one or more games, variations in brackets, or one line of moves per row. */
  pgn: string;
}

export interface ParsedLines {
  lines: string[][];
  errors: string[];
}

/** How far into each game the report reads (move 20): far enough for any sensible repertoire. */
export const REPERTOIRE_PLIES = 40;
/** The eval "after the opening" is read here (move 15, either side). */
const AFTER_OPENING = 30;
/** How many of the student's moves after the preparation ends count as "playing on from it". */
const AFTER_PREP_MOVES = 5;

// ---- Reading the lines ----

/**
 * Every line in the text, from the start position, variations included: each variation becomes its
 * own line. Accepts PGN (headers, comments, NAGs and results are skipped; several games, as a
 * Lichess study exports its chapters) or plain rows of moves. Illegal moves are reported with the
 * line that has them; the rest is kept.
 */
export function parseRepertoire(text: string): ParsedLines {
  const lines: string[][] = [];
  const errors: string[] = [];
  const games = text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n(?=\s*\[)/)
    .map((g) => g.trim())
    .filter(Boolean);
  for (const game of games) {
    const headers: Record<string, string> = {};
    let body = game.replace(/^\s*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/gm, (_, k: string, v: string) => ((headers[k] = v), ""));
    body = body.replace(/\{[^}]*\}/g, " ").replace(/;[^\n]*/g, " ");
    if (headers.SetUp === "1" && headers.FEN && fenKey(headers.FEN) !== fenKey(START_FEN)) {
      errors.push(`"${headers.Event ?? headers.FEN}" starts from a set-up position; a repertoire line has to start from the beginning.`);
      continue;
    }
    // Without brackets, a row of moves is a line of its own (pasted lists); with them, it's PGN.
    const rows = /[()]/.test(body) ? [body] : body.split("\n");
    for (const row of rows) readMovetext(row, lines, errors);
  }
  return { lines: dedupe(lines), errors };
}

function readMovetext(body: string, lines: string[][], errors: string[]) {
  const token = /(\()|(\))|(\$\d+)|(\d+\.(?:\.\.)?(?!\S))|(1-0|0-1|1\/2-1\/2|\*)|([^\s()]+)/g;
  // Each open variation: the moves up to where it branches off.
  const stack: string[][] = [];
  let path: string[] = [];
  let ended = false;
  // Just inside a "(": a move number there says where the variation branches off, so a variation
  // written after the reply ("3.e5 Bf5 (3.Nc3 ...)") still branches at White's third move.
  let opened = false;
  const branchAt = (num: string) => {
    if (!opened || !stack.length) return;
    const parent = stack[stack.length - 1];
    const ply = (parseInt(num) - 1) * 2 + (num.endsWith("...") ? 1 : 0);
    if (ply <= parent.length) path = parent.slice(0, ply);
  };
  const finish = () => {
    if (path.length && !ended) lines.push(path);
    ended = true;
  };
  for (let m; (m = token.exec(body)); ) {
    const [, open, close, , num, , raw] = m;
    if (num) {
      branchAt(num);
      opened = false;
    } else if (open) {
      // A variation is an alternative to the move just played (unless its move number says otherwise).
      finish();
      stack.push(path);
      path = path.slice(0, -1);
      ended = false;
      opened = true;
    } else if (close) {
      finish();
      path = stack.pop() ?? path;
      ended = false;
      opened = false;
    } else if (raw) {
      const n = raw.match(/^\d+\.(?:\.\.)?/);
      if (n) branchAt(n[0]);
      opened = false;
      const san = raw.replace(/^\d+\.+/, "").replace(/[!?]+$/, "");
      if (!san) continue;
      path = [...path, san];
      ended = false;
    }
  }
  finish();
  // Keep the legal part of each line; say where one goes wrong.
  for (let i = lines.length - 1; i >= 0; i--) {
    const chess = new Chess();
    const ok: string[] = [];
    for (const san of lines[i]) {
      try {
        ok.push(chess.move(san).san);
      } catch {
        errors.push(`${san} is illegal after ${numbered(ok) || "the start"}`);
        break;
      }
    }
    lines[i] = ok;
  }
}

function dedupe(lines: string[][]): string[][] {
  const seen = new Set<string>();
  return lines.filter((l) => l.length > 0 && !seen.has(l.join(" ")) && (seen.add(l.join(" ")), true));
}

/** "1.e4 e5 2.Nf3": moves from the start, numbered. */
export function numbered(sans: string[], from = 0): string {
  return sans
    .map((m, i) => {
      const ply = from + i;
      if (ply % 2 === 0) return `${ply / 2 + 1}.${m}`;
      return i === 0 ? `${Math.floor(ply / 2) + 1}...${m}` : m;
    })
    .join(" ");
}

// ---- The repertoire as positions ----

interface Node {
  /** The student's prepared moves here (their turn), SAN. */
  prepared: Set<string>;
  /** Whether any line goes on from here. */
  continues: boolean;
  /** The openings whose lines pass through here. */
  openings: Set<string>;
}

type Tree = Map<string, Node>;

function buildTree(openings: RepertoireOpening[], color: Color): Tree {
  const tree: Tree = new Map();
  const at = (key: string) => {
    let n = tree.get(key);
    if (!n) tree.set(key, (n = { prepared: new Set(), continues: false, openings: new Set() }));
    return n;
  };
  for (const o of openings) {
    if (o.color !== color) continue;
    for (const line of parseRepertoire(o.pgn).lines) {
      const chess = new Chess();
      for (const san of line) {
        const node = at(fenKey(chess.fen()));
        node.openings.add(o.id);
        node.continues = true;
        const mine = (chess.turn() === "w") === (color === "white");
        const played = chess.move(san).san;
        if (mine) node.prepared.add(played);
      }
      at(fenKey(chess.fen())).openings.add(o.id);
    }
  }
  return tree;
}

// ---- Following a game ----

/** How the game's time in the repertoire ended. */
export type PrepEnd =
  /** The student played something else where they had a move prepared. */
  | "you-left"
  /** The opponent played a move the repertoire has nothing for. */
  | "they-left"
  /** The prepared line ran out. */
  | "line-done"
  /** The game was over before the preparation was. */
  | "game-over";

export interface GameFit {
  game: TrainingGame;
  summary: GameSummary | null;
  /** The repertoire opening it belongs to; null = unprepared. */
  openingId: string | null;
  /** Plies played inside the repertoire. */
  depth: number;
  end: PrepEnd;
  /** The student's moves played where they had one prepared, and how many of those were the prepared one. */
  decisions: number;
  kept: number;
  /** Where the preparation ended: the position, the move played there and (you-left) what was prepared. */
  at: { fen: string; path: string[]; san: string | null; expected: string[]; cpLoss: number | null } | null;
  /** The student's eval when the preparation ended, and after move 15; centipawns, their side. */
  evalAtEnd: number | null;
  evalAfter: number | null;
  /** Average centipawns the student's next few moves after the preparation cost. */
  lossAfter: number | null;
  /** The book's name for the game's opening. */
  bookName: string | null;
}

const clampCp = (cp: number) => Math.max(-1000, Math.min(1000, cp));

function followGame(g: TrainingGame, tree: Tree, summary: GameSummary | null): GameFit {
  const moves = g.moves;
  const sans = moves.map((m) => m.san);
  const fit: GameFit = {
    game: g,
    summary,
    openingId: null,
    depth: 0,
    end: "game-over",
    decisions: 0,
    kept: 0,
    at: null,
    evalAtEnd: null,
    evalAfter: null,
    lossAfter: null,
    bookName: g.openingName ?? openingName(sans)?.name ?? null,
  };
  const evalAt = (m: TrainingMove | undefined) => (m?.evalBefore == null ? null : clampCp(forStudent(m.evalBefore, g.color)));
  const startKey = fenKey(moves[0]?.fenBefore ?? START_FEN);
  let node = tree.get(startKey);
  let lastNode = node;
  // Opponent moves that stayed in the repertoire: none means the game never entered an opening.
  let theirs = 0;
  let i = 0;
  for (; node && i < moves.length; i++) {
    const m = moves[i];
    const nextFen = moves[i + 1]?.fenBefore ?? afterMove(m);
    const next = nextFen ? tree.get(fenKey(nextFen)) : undefined;
    const here = { fen: m.fenBefore, path: sans.slice(0, i), san: m.san, expected: [...node.prepared], cpLoss: m.cpLoss };
    if (m.byStudent) {
      if (!node.prepared.size) {
        fit.end = "line-done";
        fit.at = { ...here, san: null, expected: [] };
        break;
      }
      fit.decisions++;
      // Another move order that reaches a prepared position counts as keeping to it.
      if (!node.prepared.has(m.san) && !next) {
        fit.end = "you-left";
        fit.at = here;
        break;
      }
      fit.kept++;
    } else if (!next) {
      fit.end = node.continues ? "they-left" : "line-done";
      fit.at = node.continues ? { ...here, expected: [] } : { ...here, san: null, expected: [] };
      break;
    } else theirs++;
    node = next;
    lastNode = next;
  }
  fit.depth = i;
  if (i >= moves.length && node && !node.continues) fit.end = "line-done";
  // The opening is the one whose lines the game followed longest. Where several share the moves
  // (1.e4 for every White opening), leaving there is leaving the repertoire as a whole; so is a
  // game where the opponent never played a prepared move (1.d4 against a 1.e4-only repertoire).
  const ids = lastNode && theirs > 0 ? [...lastNode.openings] : [];
  fit.openingId = ids.length === 1 ? ids[0] : null;
  if (ids.length > 1 && fit.end === "line-done") fit.openingId = ids[0];
  fit.evalAtEnd = evalAt(moves[i]) ?? (i > 0 ? afterEval(moves[i - 1], g.color) : null);
  const late = [...moves].reverse().find((m) => m.ply <= AFTER_OPENING && m.evalAfter !== null);
  if (late && moves.length >= AFTER_OPENING) fit.evalAfter = clampCp(forStudent(late.evalAfter!, g.color));
  const after = moves.slice(i).filter((m) => m.byStudent && m.cpLoss !== null).slice(0, AFTER_PREP_MOVES);
  if (after.length) fit.lossAfter = after.reduce((a, m) => a + Math.min(m.cpLoss!, 300), 0) / after.length;
  return fit;
}

function afterMove(m: TrainingMove): string | null {
  try {
    const chess = new Chess(m.fenBefore);
    chess.move(m.san);
    return chess.fen();
  } catch {
    return null;
  }
}
const afterEval = (m: TrainingMove, color: Color) => (m.evalAfter == null ? null : clampCp(forStudent(m.evalAfter, color)));

// ---- The report ----

export interface Spot {
  key: string;
  fen: string;
  path: string[];
  /** Times it happened, and the student's points in those games. */
  games: number;
  points: number;
  /** What was played there, most often first. */
  played: { san: string; count: number }[];
  /** you-left: the prepared move(s). */
  expected: string[];
  /** you-left: what the student's moves there cost on average, where analyzed. */
  avgLoss: number | null;
}

export interface Bucket {
  /** A repertoire opening id, or "unprepared". */
  id: string;
  name: string;
  color: Color;
  fits: GameFit[];
  games: number;
  won: number;
  drew: number;
  lost: number;
  score: number;
  /** Average opponent rating and performance rating (chess.com scale), where the ratings are known. */
  avgOpponent: number | null;
  performance: number | null;
  /** Of the moves the student had prepared, the share they played. */
  adherence: number | null;
  /** Games where the student never left their own lines. */
  cleanGames: number;
  /** Average plies inside the repertoire. */
  avgDepth: number;
  ends: Record<PrepEnd, number>;
  evalAtEnd: number | null;
  evalAfter: number | null;
  lossAfter: number | null;
  /** Where the student left their lines, and the opponents' moves nothing was prepared for. */
  deviations: Spot[];
  gaps: Spot[];
  /** Unprepared only: the games by the book's opening family. */
  families: { name: string; games: number; score: number }[];
}

export interface Report {
  games: number;
  buckets: Bucket[];
}

export const UNPREPARED = "unprepared";

const pointsOf = (g: TrainingGame) => ({ won: 1, drew: 0.5, lost: 0 })[outcome(g)];
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const family = (name: string | null) => (name ? name.split(":")[0].trim() : "Unnamed opening");

/** Puts every game in its bucket and works out each bucket's numbers. */
export function repertoireReport(openings: RepertoireOpening[], games: TrainingGame[], summaries: Map<number, GameSummary>): Report {
  const trees = { white: buildTree(openings, "white"), black: buildTree(openings, "black") };
  const fits = games.map((g) => followGame(g, trees[g.color], summaries.get(g.id) ?? null));
  const buckets: Bucket[] = [];
  for (const o of openings) buckets.push(bucket(o.id, o.name, o.color, fits.filter((f) => f.openingId === o.id && f.game.color === o.color)));
  for (const color of ["white", "black"] as const) {
    const left = fits.filter((f) => f.openingId === null && f.game.color === color);
    if (left.length) buckets.push(bucket(UNPREPARED, "Unprepared", color, left));
  }
  return { games: games.length, buckets };
}

function bucket(id: string, name: string, color: Color, fits: GameFit[]): Bucket {
  const n = fits.length;
  const count = (o: string) => fits.filter((f) => outcome(f.game) === o).length;
  const won = count("won");
  const drew = count("drew");
  const lost = count("lost");
  const rated = fits.filter((f) => f.game.opponentRating !== null);
  const avgOpponent = avg(rated.map((f) => f.game.opponentRating!));
  // The usual linear performance: average opponent + 400 × (wins − losses) / games.
  const rw = rated.filter((f) => outcome(f.game) === "won").length;
  const rl = rated.filter((f) => outcome(f.game) === "lost").length;
  const decisions = fits.reduce((a, f) => a + f.decisions, 0);
  const ends: Record<PrepEnd, number> = { "you-left": 0, "they-left": 0, "line-done": 0, "game-over": 0 };
  for (const f of fits) ends[f.end]++;
  const nums = (pick: (f: GameFit) => number | null) => fits.map(pick).filter((x): x is number => x !== null);
  const round = (x: number | null) => (x === null ? null : Math.round(x));
  return {
    id,
    name,
    color,
    fits,
    games: n,
    won,
    drew,
    lost,
    score: n ? (won + drew / 2) / n : 0,
    avgOpponent: round(avgOpponent),
    performance: avgOpponent === null ? null : Math.round(avgOpponent + (400 * (rw - rl)) / rated.length),
    adherence: decisions ? fits.reduce((a, f) => a + f.kept, 0) / decisions : null,
    cleanGames: fits.filter((f) => f.end !== "you-left").length,
    avgDepth: n ? fits.reduce((a, f) => a + f.depth, 0) / n : 0,
    ends,
    evalAtEnd: round(avg(nums((f) => f.evalAtEnd))),
    evalAfter: round(avg(nums((f) => f.evalAfter))),
    lossAfter: round(avg(nums((f) => f.lossAfter))),
    deviations: spots(fits.filter((f) => f.end === "you-left")),
    gaps: spots(fits.filter((f) => f.end === "they-left")),
    families: id === UNPREPARED ? families(fits) : [],
  };
}

function spots(fits: GameFit[]): Spot[] {
  const at = new Map<string, Spot & { losses: number[] }>();
  for (const f of fits) {
    if (!f.at) continue;
    const key = fenKey(f.at.fen);
    const s = at.get(key) ?? { key, fen: f.at.fen, path: f.at.path, games: 0, points: 0, played: [], expected: f.at.expected, avgLoss: null, losses: [] };
    s.games++;
    s.points += pointsOf(f.game);
    const p = s.played.find((x) => x.san === f.at!.san);
    if (p) p.count++;
    else if (f.at.san) s.played.push({ san: f.at.san, count: 1 });
    if (f.at.cpLoss !== null) s.losses.push(Math.min(f.at.cpLoss, 300));
    at.set(key, s);
  }
  return [...at.values()]
    .map(({ losses, ...s }) => ({ ...s, avgLoss: losses.length ? Math.round(avg(losses)!) : null, played: s.played.sort((a, b) => b.count - a.count) }))
    .sort((a, b) => b.games - a.games || a.path.length - b.path.length);
}

function families(fits: GameFit[]) {
  const by = new Map<string, { name: string; games: number; points: number }>();
  for (const f of fits) {
    const name = family(f.bookName);
    const row = by.get(name) ?? { name, games: 0, points: 0 };
    row.games++;
    row.points += pointsOf(f.game);
    by.set(name, row);
  }
  return [...by.values()].map((r) => ({ name: r.name, games: r.games, score: r.points / r.games })).sort((a, b) => b.games - a.games);
}

// ---- Which games ----

export type Speed = "bullet" | "blitz" | "rapid" | "classical" | "daily";

/** A game's speed: the site's own label for imports, the clock for games played here (no clock = rapid). */
export function speedOf(s: Pick<GameSummary, "speed" | "timeControl" | "ratingPool">): Speed {
  const site = s.speed?.toLowerCase();
  if (site === "bullet" || site === "blitz" || site === "rapid" || site === "classical") return site;
  if (site === "daily" || site === "correspondence") return "daily";
  if (s.ratingPool) return s.ratingPool;
  const m = s.timeControl?.match(/^(\d+)\+(\d+)$/);
  if (!m) return "rapid";
  const t = Number(m[1]) + 40 * Number(m[2]);
  return t < 180 ? "bullet" : t < 600 ? "blitz" : t < 1800 ? "rapid" : "classical";
}

/** A new opening's id. */
export const newOpeningId = () => `o${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
