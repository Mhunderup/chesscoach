import { createPortal } from "react-dom";
import { create } from "zustand";

/**
 * Draw mode: the top bar's pencil. While it's on, a plain press on any board draws (a tap circles a
 * square, a drag draws an arrow) instead of moving pieces; that's how phones draw. Pressing anywhere
 * off the boards, or the pencil again, turns it off and keeps the drawings; the next ordinary tap
 * on the board clears them, as a click does on desktop. While it's on, a green trash floats low on
 * the right, under the thumb, and clears them and stays in draw mode, for drawing the next idea.
 */
export const useDrawMode = create<{ on: boolean; cleared: number }>(() => ({
  on: false,
  cleared: 0,
}));

export function setDrawMode(on: boolean) {
  useDrawMode.setState({ on });
}

/** Clears the student's drawings on every board (Board listens for `cleared`). */
export const clearDrawings = () =>
  useDrawMode.setState((s) => ({ cleared: s.cleared + 1 }));

// Off as soon as a press lands anywhere but a board or the pencil itself (which toggles on its own).
document.addEventListener(
  "pointerdown",
  (e) => {
    if (!useDrawMode.getState().on) return;
    const at = e.target as Element | null;
    if (at?.closest?.(".cg-wrap, .draw-button, .draw-float")) return;
    setDrawMode(false);
  },
  { capture: true },
);

/** The pencil next to the mic, and while drawing, a pencil to stop and a trash to wipe the drawings by the thumb. */
export function DrawButton() {
  const on = useDrawMode((s) => s.on);
  return (
    <>
      <Pencil on={on} />
      {/* On the page, not in the top bar: down by the right thumb, above the coach's bar. */}
      {on &&
        createPortal(
          <div className="draw-float">
            <button
              className="draw-stop"
              onClick={() => setDrawMode(false)}
              title="Stop drawing (keeps the drawings)"
              aria-label="Stop drawing"
            >
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
                <path
                  d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5 4 20z"
                  fill="currentColor"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M13.5 7l3 3"
                  stroke="var(--panel, #222)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <button
              className="draw-clear"
              onClick={clearDrawings}
              title="Clear the drawings (stays in draw mode)"
              aria-label="Clear the drawings"
            >
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
                <path
                  d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}

function Pencil({ on }: { on: boolean }) {
  return (
    <button
      className={`icon draw-button ${on ? "on" : ""}`}
      onClick={() => setDrawMode(!on)}
      title={
        on
          ? "Draw mode on: tap a square for a circle, drag for an arrow. Tap here or off the board to stop."
          : "Draw on the board"
      }
      aria-label="Draw on the board"
      aria-pressed={on}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
        <path
          d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5 4 20z"
          fill={on ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M13.5 7l3 3"
          stroke={on ? "var(--panel, #fff)" : "currentColor"}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}
