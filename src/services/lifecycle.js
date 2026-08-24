import { STATUS_TRANSITIONS } from "../lib/constants.js";

export function canTransition(from, to) {
  return from === to || Boolean(STATUS_TRANSITIONS[from]?.includes(to));
}

export function assertTransition(from, to) {
  if (!canTransition(from, to)) throw new Error(`Invalid status transition: ${from} -> ${to}`);
  return to;
}
