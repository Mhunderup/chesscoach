import { useEffect, useMemo, useState } from "react";
import { Chess } from "chess.js";
import type { Key } from "chessground/types";
import type { DrawShape } from "chessground/draw";
import { db, hasBackend, type GameSummary } from "../db";
import { loadGame } from "../game/session";
import { go } from "../nav";
import { evalText } from "../openings/explain";
import {
  newOpeningId,
  numbered,
  parseRepertoire,
  repertoireReport,
  REPERTOIRE_PLIES,
  speedOf,
  UNPREPARED,
  type Bucket,
  type GameFit,
  type PrepEnd,
  type RepertoireOpening,
  type Speed,
} from "../openings/repertoire";
import { saveSetting, useSettings } from "../settings";
import type { Color } from "../store";
import { outcome, useFromGames } from "../training/games";
import { Board } from "./Board";

const pct = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)}%`);
const moves = (plies: number) => (plies / 2).toFixed(1);
const evalClass = (cp: number | null) => (cp === null ? "muted" : cp >= 50 ? "good" : cp <= -50 ? "bad" : "");

const SPEEDS: { id: Speed | "all"; label: string }[] = [
  { id: "rapid", label: "Rapid" },
  { id: "blitz", label: "Blitz" },
  { id: "bullet", label: "Bullet" },
  { id: "classical", label: "Classical" },
  { id: "all", label: "All" },
];
const PERIODS = [
  { days: 0, label: "All time" },
  { days: 365, label: "Last year" },
  { days: 90, label: "Last 90 days" },
  { days: 30, label: "Last 30 days" },
];
const END_LABEL: Record<PrepEnd, string> = {
  "you-left": "You left your lines",
  "they-left": "Opponent left them",
  "line-done": "Line played to the end",
  "game-over": "Game ended in prep",
};

/** UI choices only (per device): the filters and the tab. */
const UI_KEY = "cc-repertoire-ui";
interface Ui {
  tab: "report" | "edit";
  speed: Speed | "all";
  days: number;
}
function savedUi(): Ui {
  try {
    return { tab: "report", speed: "rapid", days: 0, ...JSON.parse(localStorage.getItem(UI_KEY) ?? "{}") };
  } catch {
    return { tab: "report", speed: "rapid", days: 0 };
  }
}

/** School › My repertoire: the openings the student prepared, and how their real games went in them. */
export function RepertoireScreen() {
  const openings = useSettings((s) => s.repertoire);
  const [ui, setUiState] = useState<Ui>(savedUi);
  const setUi = (patch: Partial<Ui>) =>
    setUiState((u) => {
      const next = { ...u, ...patch };
      try {
        localStorage.setItem(UI_KEY, JSON.stringify(next));
      } catch {
        // Private mode: the filters reset next time.
      }
      return next;
    });
  const tab = openings.length ? ui.tab : "edit";
  return (
    <>
      <h2 className="section-title">My repertoire</h2>
      <p className="section-lede muted">
        Set the openings you play, and every real game (rated here and imported) goes in the bucket of the opening it
        followed, or in Unprepared when it left your repertoire where you had nothing ready.
      </p>
      <div className="segmented rep-tabs">
        <button className={tab === "report" ? "on" : ""} disabled={!openings.length} onClick={() => setUi({ tab: "report" })}>
          Report
        </button>
        <button className={tab === "edit" ? "on" : ""} onClick={() => setUi({ tab: "edit" })}>
          Openings ({openings.length})
        </button>
      </div>
      {tab === "report" ? <Report openings={openings} ui={ui} setUi={setUi} /> : <Editor openings={openings} />}
    </>
  );
}

// ---- The report ----

function Report({ openings, ui, setUi }: { openings: RepertoireOpening[]; ui: Ui; setUi: (p: Partial<Ui>) => void }) {
  const { data: games, error } = useFromGames({ realOnly: true, maxPly: REPERTOIRE_PLIES, limit: 3000 }, (g) => g);
  const [summaries, setSummaries] = useState<GameSummary[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    if (!hasBackend()) return setSummaries([]);
    db.listGames(10000).then(setSummaries, () => setSummaries([]));
  }, []);

  const since = ui.days ? new Date(Date.now() - ui.days * 86400_000).toISOString().slice(0, 10) : "";
  const fits = (s: Pick<GameSummary, "speed" | "timeControl" | "ratingPool">) => ui.speed === "all" || speedOf(s) === ui.speed;

  const report = useMemo(() => {
    if (!games || !summaries) return null;
    const byId = new Map(summaries.map((s) => [s.id, s]));
    const chosen = games.filter((g) => {
      const s = byId.get(g.id);
      return (!s || fits(s)) && g.date >= since;
    });
    return repertoireReport(openings, chosen, byId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, summaries, openings, ui.speed, since]);

  // Real games that would count but haven't been analyzed yet (an import's backlog).
  const waiting = summaries?.filter(
    (s) => s.mode === "rated" && s.result && !s.analyzed && s.studentColor !== "both" && fits(s) && s.startedAt.slice(0, 10) >= since,
  ).length;

  const sel = report?.buckets.find((b) => key(b) === picked) ?? null;
  return (
    <>
      <div className="rep-filters">
        <div className="segmented">
          {SPEEDS.map((s) => (
            <button key={s.id} className={ui.speed === s.id ? "on" : ""} onClick={() => setUi({ speed: s.id })}>
              {s.label}
            </button>
          ))}
        </div>
        <select value={ui.days} onChange={(e) => setUi({ days: Number(e.target.value) })}>
          {PERIODS.map((p) => (
            <option key={p.days} value={p.days}>
              {p.label}
            </option>
          ))}
        </select>
      </div>
      {error && <p className="muted">Couldn't load your games: {error}</p>}
      {!report && !error && <p className="muted">Looking through your games…</p>}
      {!!waiting && (
        <p className="muted small">
          {waiting} more {waiting === 1 ? "game is" : "games are"} still waiting for analysis and will show up once analyzed.
        </p>
      )}
      {report && report.games === 0 && (
        <p className="muted">No analyzed real games here yet. Import your games from chess.com or Lichess (Profile) and let them be analyzed.</p>
      )}
      {report && report.games > 0 && (
        <>
          {(["white", "black"] as const).map((color) => {
            const rows = report.buckets.filter((b) => b.color === color && (b.games > 0 || b.id !== UNPREPARED));
            if (!rows.length) return null;
            return (
              <div key={color}>
                <h3 className="sub-title">As {color}</h3>
                <table className="leak-table rep-table">
                  <thead>
                    <tr>
                      <th>Opening</th>
                      <th>Games</th>
                      <th>W / D / L</th>
                      <th>Score</th>
                      <th title="Performance rating (chess.com scale): average opponent + 400 × (wins − losses) / games">Perf</th>
                      <th title="Of the moves you had prepared, the share you played">Prep kept</th>
                      <th title="Average number of moves the game stayed in your repertoire">In prep</th>
                      <th title="Engine's average eval, for you, when your preparation ended">Eval out</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((b) => (
                      <tr
                        key={key(b)}
                        className={`rep-row ${picked === key(b) ? "on" : ""} ${b.id === UNPREPARED ? "unprepared" : ""}`}
                        onClick={() => setPicked((p) => (p === key(b) ? null : key(b)))}
                      >
                        <td>{b.name}</td>
                        <td>{b.games}</td>
                        <td>{b.games ? `${b.won} / ${b.drew} / ${b.lost}` : "–"}</td>
                        <td className={!b.games ? "muted" : b.score >= 0.55 ? "good" : b.score < 0.45 ? "bad" : ""}>{b.games ? pct(b.score) : "–"}</td>
                        <td>{b.performance ?? "–"}</td>
                        <td className={b.adherence === null ? "muted" : b.adherence >= 0.9 ? "good" : b.adherence < 0.7 ? "bad" : ""}>
                          {pct(b.adherence)}
                        </td>
                        <td>{b.games ? moves(b.avgDepth) : "–"}</td>
                        <td className={evalClass(b.evalAtEnd)}>{b.evalAtEnd === null ? "–" : evalText(b.evalAtEnd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
          <p className="muted small">Pick a row for the details.</p>
          {sel && <Detail b={sel} />}
        </>
      )}
    </>
  );
}

const key = (b: Bucket) => `${b.color}|${b.id}`;

function Detail({ b }: { b: Bucket }) {
  const [shown, setShown] = useState(10);
  if (!b.games) return <p className="muted">No games in {b.name} as {b.color} yet with these filters.</p>;
  return (
    <section className="rep-detail">
      <h3 className="sub-title">
        {b.name} as {b.color}
      </h3>
      <div className="rep-stats">
        <Stat label="Score" value={pct(b.score)} sub={`${b.won}W ${b.drew}D ${b.lost}L`} />
        <Stat label="Performance" value={b.performance ?? "–"} sub={b.avgOpponent ? `vs avg ${b.avgOpponent}` : "no ratings"} />
        <Stat label="Prep kept" value={pct(b.adherence)} sub={`${b.cleanGames} of ${b.games} games without leaving your lines`} />
        <Stat label="Moves in prep" value={moves(b.avgDepth)} sub="on average" />
        <Stat label="Eval when prep ended" value={b.evalAtEnd === null ? "–" : evalText(b.evalAtEnd)} sub="your side" />
        <Stat label="After move 15" value={b.evalAfter === null ? "–" : evalText(b.evalAfter)} sub="your side" />
        <Stat
          label="Next 5 moves"
          value={b.lossAfter === null ? "–" : `${(b.lossAfter / 100).toFixed(2)}`}
          sub="pawns lost per move once out of prep"
        />
      </div>

      <div className="rep-ends">
        {(Object.keys(END_LABEL) as PrepEnd[])
          .filter((e) => b.ends[e])
          .map((e) => (
            <span key={e} className="chip">
              {END_LABEL[e]}: {b.ends[e]}
            </span>
          ))}
      </div>

      {b.id === UNPREPARED && b.families.length > 0 && (
        <>
          <h4 className="rep-h4">What you met without preparation</h4>
          <table className="leak-table">
            <thead>
              <tr>
                <th>Opening</th>
                <th>Games</th>
                <th>Score</th>
              </tr>
            </thead>
            <tbody>
              {b.families.map((f) => (
                <tr key={f.name}>
                  <td>{f.name}</td>
                  <td>{f.games}</td>
                  <td className={f.score >= 0.55 ? "good" : f.score < 0.45 ? "bad" : ""}>{pct(f.score)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {b.deviations.length > 0 && (
        <>
          <h4 className="rep-h4">Where you left your lines</h4>
          <div className="leak-list">
            {b.deviations.slice(0, 10).map((s) => (
              <div key={s.key} className="leak-row">
                <Board fen={s.fen} orientation={b.color} preview coordinates={false} className="mini-board" shapes={arrows(s.fen, s.expected, s.played[0]?.san)} />
                <div className="leak-info">
                  <div className="leak-title">
                    Move {moveNo(s.path)}: prepared <strong className="good-text">{s.expected.join(" / ")}</strong>
                  </div>
                  <div className="muted small">{numbered(s.path) || "Start position"}</div>
                  <div>
                    You played {s.played.map((p) => (p.count > 1 ? `${p.san} (${p.count}×)` : p.san)).join(", ")} in {s.games}{" "}
                    {s.games === 1 ? "game" : "games"} (scored {pct(s.points / s.games)})
                    {s.avgLoss !== null ? `, costing ${(s.avgLoss / 100).toFixed(2)} pawns on average` : ""}.
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {b.gaps.length > 0 && (
        <>
          <h4 className="rep-h4">{b.id === UNPREPARED ? "Where your repertoire ran out" : "Gaps: replies you have nothing prepared for"}</h4>
          <div className="leak-list">
            {b.gaps.slice(0, 10).map((s) => (
              <div key={s.key} className="leak-row">
                <Board fen={s.fen} orientation={b.color} preview coordinates={false} className="mini-board" shapes={arrows(s.fen, [], s.played[0]?.san)} />
                <div className="leak-info">
                  <div className="leak-title">After {numbered(s.path) || "the start"}</div>
                  <div>
                    The opponent played {s.played.map((p) => (p.count > 1 ? `${p.san} (${p.count}×)` : p.san)).join(", ")} in {s.games}{" "}
                    {s.games === 1 ? "game" : "games"}; you scored {pct(s.points / s.games)}.
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <h4 className="rep-h4">Games</h4>
      <div className="rep-games">
        {b.fits.slice(0, shown).map((f) => (
          <GameLine key={f.game.id} f={f} />
        ))}
      </div>
      {b.fits.length > shown && <button onClick={() => setShown((n) => n + 20)}>Show more ({b.fits.length - shown} left)</button>}
    </section>
  );
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub: string }) {
  return (
    <div className="rep-stat">
      <div className="muted small">{label}</div>
      <div className="rep-stat-value">{value}</div>
      <div className="muted small">{sub}</div>
    </div>
  );
}

function GameLine({ f }: { f: GameFit }) {
  const g = f.game;
  const res = outcome(g);
  const who = f.summary?.opponentName ?? f.summary?.opponent ?? "Opponent";
  const open = async () => {
    await loadGame(g.id);
    go("board", "repertoire");
  };
  const end =
    f.end === "you-left" && f.at
      ? `you left prep on move ${moveNo(f.at.path)} (${f.at.san} instead of ${f.at.expected.join("/")})`
      : f.end === "they-left" && f.at
        ? `opponent left prep on move ${moveNo(f.at.path)} (${f.at.san})`
        : END_LABEL[f.end].toLowerCase();
  return (
    <button className="rep-game" onClick={open}>
      <span className={`rep-result ${res}`}>{res === "won" ? "W" : res === "lost" ? "L" : "D"}</span>
      <span className="rep-game-main">
        <span>
          vs {who}
          {g.opponentRating ? ` (${g.opponentRating})` : ""} · {g.date}
        </span>
        <span className="muted small">
          {f.bookName ?? "Unnamed opening"} · {end}
        </span>
      </span>
    </button>
  );
}

const moveNo = (path: string[]) => `${Math.floor(path.length / 2) + 1}${path.length % 2 ? "..." : "."}`;

/** The prepared move(s) in green, what was played in red. */
function arrows(fen: string, good: string[], played: string | undefined): DrawShape[] {
  const out: DrawShape[] = [];
  const add = (san: string, brush: string) => {
    try {
      const m = new Chess(fen).move(san);
      out.push({ orig: m.from as Key, dest: m.to as Key, brush });
    } catch {
      // Not a move here: nothing to draw.
    }
  };
  for (const s of good) add(s, "green");
  if (played && !good.includes(played)) add(played, good.length ? "red" : "blue");
  return out;
}

// ---- Editing the openings ----

function Editor({ openings }: { openings: RepertoireOpening[] }) {
  const [drafts, setDrafts] = useState<RepertoireOpening[]>(openings);
  const [saved, setSaved] = useState(false);
  // Another device saved: take its copy unless something here is being edited.
  const dirty = JSON.stringify(drafts) !== JSON.stringify(openings);
  useEffect(() => {
    if (!dirty) setDrafts(openings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openings]);

  const update = (id: string, patch: Partial<RepertoireOpening>) => {
    setSaved(false);
    setDrafts((ds) => ds.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };
  const add = (color: Color) => {
    setSaved(false);
    setDrafts((ds) => [...ds, { id: newOpeningId(), name: "", color, pgn: "" }]);
  };
  const remove = (id: string) => {
    setSaved(false);
    setDrafts((ds) => ds.filter((d) => d.id !== id));
  };
  const save = async () => {
    const clean = drafts.map((d) => ({ ...d, name: d.name.trim() || "Unnamed opening" }));
    await saveSetting("repertoire", clean);
    setDrafts(clean);
    setSaved(true);
  };

  return (
    <div className="rep-editor">
      <p className="muted small">
        One entry per opening you want a bucket for, e.g. "Caro-Kann" as Black or "Italian" as White. Paste its lines as PGN
        (variations in brackets are read as their own lines; a Lichess study or Chessable export works, several chapters
        too) or one line of moves per row. A game stays in your repertoire while every position is one of your lines,
        so move orders that transpose count. Where several openings share moves (1.e4 for all your White openings), a
        game that leaves there counts as Unprepared.
      </p>
      {(["white", "black"] as const).map((color) => (
        <div key={color}>
          <h3 className="sub-title">As {color}</h3>
          {drafts
            .filter((d) => d.color === color)
            .map((d) => (
              <OpeningEditor key={d.id} o={d} onChange={(p) => update(d.id, p)} onRemove={() => remove(d.id)} />
            ))}
          <button onClick={() => add(color)}>+ Add a {color} opening</button>
        </div>
      ))}
      <div className="rep-save">
        <button className="primary" disabled={!dirty} onClick={save}>
          Save repertoire
        </button>
        {saved && !dirty && <span className="muted small">Saved.</span>}
        {dirty && <span className="muted small">Unsaved changes.</span>}
      </div>
    </div>
  );
}

function OpeningEditor({ o, onChange, onRemove }: { o: RepertoireOpening; onChange: (p: Partial<RepertoireOpening>) => void; onRemove: () => void }) {
  const parsed = useMemo(() => parseRepertoire(o.pgn), [o.pgn]);
  const longest = parsed.lines.reduce((a, l) => Math.max(a, l.length), 0);
  return (
    <div className="rep-opening">
      <div className="rep-opening-head">
        <input className="rep-name" placeholder="Name, e.g. Caro-Kann" value={o.name} onChange={(e) => onChange({ name: e.target.value })} />
        <div className="segmented">
          {(["white", "black"] as const).map((c) => (
            <button key={c} className={o.color === c ? "on" : ""} onClick={() => onChange({ color: c })}>
              {c === "white" ? "White" : "Black"}
            </button>
          ))}
        </div>
        <button className="link-button" onClick={onRemove}>
          Remove
        </button>
      </div>
      <textarea
        className="rep-pgn"
        rows={6}
        spellCheck={false}
        placeholder={"1.e4 c6 2.d4 d5 3.e5 Bf5 (3.Nc3 dxe4 4.Nxe4 Bf5) 4.Nf3 e6"}
        value={o.pgn}
        onChange={(e) => onChange({ pgn: e.target.value })}
      />
      <div className="muted small">
        {parsed.lines.length
          ? `${parsed.lines.length} ${parsed.lines.length === 1 ? "line" : "lines"}, up to ${Math.ceil(longest / 2)} moves deep.`
          : "No lines yet."}
      </div>
      {parsed.errors.map((e, i) => (
        <div key={i} className="error small">
          {e}
        </div>
      ))}
    </div>
  );
}
