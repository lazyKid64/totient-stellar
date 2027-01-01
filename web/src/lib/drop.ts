// Crowd drops: what the browser and the server both need to know about them.
import { STROOPS } from "./xlm";

// The drop contract's own limits (contracts/drop/src/lib.rs), in stroops.
export const MIN_SHARE = STROOPS / 10;
export const MAX_SHARE = 50 * STROOPS;
export const MAX_DROP = 1000 * STROOPS;
export const MAX_PEOPLE = 1000;
export const MAX_TITLE_BYTES = 60;

/** What a session signs to claim its share. */
export const claimDropAction = (id: number) => `drop:claim:${id}`;

export type DropView = {
  id: number;
  title: string;
  sender: string;
  share: number;
  people: number;
  claimed: number;
  ends: number;
  status: "open" | "empty" | "ended" | "returned";
};

/** The drop number in a link's #fragment, or null. It is no secret. */
export function dropFromHash(hash: string): number | null {
  const m = /^#([1-9]\d{0,8})$/.exec(hash);
  return m ? Number(m[1]) : null;
}

/** Shows one drop, or the list for null. Next's own links change the address
 *  without a hashchange event, which the page listens for. */
export function openDrop(id: number | null): void {
  window.location.hash = id === null ? "" : String(id);
}

/** Why the contract would refuse a new drop, or null if it is fine. */
export function dropProblem(title: string, share: number | null, people: number): string | null {
  const size = new TextEncoder().encode(title).length;
  if (!size || size > MAX_TITLE_BYTES) return "Give the drop a name of 1 to 60 characters.";
  if (!share || share < MIN_SHARE || share > MAX_SHARE) return "Each person can get 0.1 to 50 XLM.";
  if (!Number.isSafeInteger(people) || people < 1 || people > MAX_PEOPLE) return "A drop is for 1 to 1,000 people.";
  if (share * people > MAX_DROP) return "One drop can hold at most 1,000 XLM in total.";
  return null;
}
