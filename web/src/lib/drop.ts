// Crowd drops: what the browser and the server both need to know about them.
import { type Coin, STROOPS } from "./xlm";

// The drop contract's own limits (contracts/drop/src/lib.rs), in stroops.
export const MIN_SHARE = STROOPS / 10;
export const MAX_SHARE = 50 * STROOPS;
export const MAX_DROP = 1000 * STROOPS;
export const MAX_PEOPLE = 1000;
export const MAX_TITLE_BYTES = 60;

/** XLM and USDC drops are two contracts, each with its own numbers. */
export type DropRef = { coin: Coin; id: number };

/** What a session signs to claim its share. */
export const claimDropAction = ({ coin, id }: DropRef) => (coin === "XLM" ? `drop:claim:${id}` : `tokendrop:claim:${id}`);

export type DropView = DropRef & {
  title: string;
  sender: string;
  share: number;
  people: number;
  claimed: number;
  ends: number;
  status: "open" | "empty" | "ended" | "returned";
};

/** The drop number in a link's #fragment, or null. It is no secret. */
export function dropFromHash(hash: string): DropRef | null {
  const m = /^#(usdc-)?([1-9]\d{0,8})$/.exec(hash);
  return m && { coin: m[1] ? "USDC" : "XLM", id: Number(m[2]) };
}

/** A drop's place in its link, after #. */
export const dropHash = ({ coin, id }: DropRef): string => (coin === "XLM" ? String(id) : `usdc-${id}`);

/** Shows one drop, or the list for null. Next's own links change the address
 *  without a hashchange event, which the page listens for. */
export function openDrop(drop: DropRef | null): void {
  window.location.hash = drop ? dropHash(drop) : "";
}

/** Why the contract would refuse a new drop, or null if it is fine. */
export function dropProblem(title: string, share: number | null, people: number, coin: Coin = "XLM"): string | null {
  const size = new TextEncoder().encode(title).length;
  if (!size || size > MAX_TITLE_BYTES) return "Give the drop a name of 1 to 60 characters.";
  if (coin === "USDC" && (!share || share < STROOPS / 100)) return "Each person can get 0.01 USDC or more.";
  if (coin === "XLM" && (!share || share < MIN_SHARE || share > MAX_SHARE)) return "Each person can get 0.1 to 50 XLM.";
  if (!Number.isSafeInteger(people) || people < 1 || people > MAX_PEOPLE) return "A drop is for 1 to 1,000 people.";
  if (share && share * people > MAX_DROP) return `One drop can hold at most 1,000 ${coin} in total.`;
  return null;
}
