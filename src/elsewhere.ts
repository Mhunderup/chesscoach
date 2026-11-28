// Whether what's changing on screen came from another device: the game this device follows
// (game/sync.ts) or a session mirrored from the server (live.ts). Board sounds belong to the
// device being played on; a phone left open next to the computer shouldn't echo every move.
// A module of its own so sound.ts can read it without importing sync's or live's stores.

let following = false;
let applying = false;

/** True while another device is the one the game is being played on. */
export const isFollowing = () => following;
export const setFollowing = (on: boolean) => (following = on);

/** True while a session store takes state that arrived from another device. */
export const isApplyingRemote = () => applying;
export function applyingRemote<T>(f: () => T): T {
  applying = true;
  try {
    return f();
  } finally {
    applying = false;
  }
}
