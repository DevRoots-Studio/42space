import type { Block } from "./parts.ts";

/** Where everything stands in the hall. One unit is about the width of two fists on a desk. */

export const ROWS = 14;
export const SEATS = 18;
const SEAT_WIDTH = 2.05;
const ROW_DEPTH = 4.7;
const AISLE = 2.2;

export type Seat = { index: number; name: string; x: number; z: number };

/** Row 1 is the one nearest to you. An aisle splits every row in two. */
export const seats: Seat[] = Array.from({ length: ROWS * SEATS }, (_, index) => {
  const row = Math.floor(index / SEATS);
  const seat = index % SEATS;
  const side = seat < SEATS / 2 ? -1 : 1;
  return {
    index,
    name: `c2r${row + 1}s${seat + 1}`,
    x: (seat - (SEATS - 1) / 2) * SEAT_WIDTH + (side * AISLE) / 2,
    z: -row * ROW_DEPTH,
  };
});

export const seatAt = (row: number, seat: number) => seats[(row - 1) * SEATS + seat - 1];

/** One desk carries half a row. */
export const desks = Array.from({ length: ROWS * 2 }, (_, index) => ({
  x: ((index % 2 ? 1 : -1) * ((SEATS / 2) * SEAT_WIDTH + AISLE)) / 2,
  z: -Math.floor(index / 2) * ROW_DEPTH,
}));
export const DESK = { width: (SEATS / 2) * SEAT_WIDTH - 0.15, height: 0.22, depth: 2.5, top: 1.5 };

/** The tools in the tower, from the desk up. */
export const blocks: Block[] = [
  { label: "node", color: "#ff7417", width: 1.62, height: 0.72, turn: 0.05, shift: 0 },
  { label: "typescript", color: "#f4f6ff", width: 1.7, height: 0.5, turn: -0.07, shift: 0.05 },
  { label: "python", color: "#ffc62e", width: 1.5, height: 0.66, turn: 0.1, shift: -0.06 },
  { label: "ruff", color: "#9cc7ff", width: 1.16, height: 0.5, turn: -0.14, shift: 0.1 },
  { label: "VS Code", color: "#ff7417", width: 1.58, height: 0.74, turn: 0.04, shift: 0 },
  { label: "myproject", color: "#f4f6ff", width: 1.5, height: 0.54, turn: -0.1, shift: -0.05 },
  { label: "jq", color: "#ffc62e", width: 0.96, height: 0.56, turn: 0.16, shift: 0.04 },
];
/** The tower grows from the back of the desk, behind the screen. */
export const TOWER_Z = -0.62;
