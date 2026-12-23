/** The plan's shape language: one per session (A–E), plus a kettlebell and a zigzag. */
export const SHAPE_PATHS = {
  A: "M50 4a46 46 0 1 1 0 92 46 46 0 0 1 0-92z",
  B: "M50 6 96 92H4z",
  C: "M4 72a46 46 0 0 1 92 0z",
  D: "M8 8h84v84H8z",
  E: "M36 4h28v32h32v28H64v32H36V64H4V36h32z",
  K: "M30 40C22 8 78 8 70 40a36 36 0 1 1-40 0zm10-5q10-4 20 0c3-19-23-19-20 0z",
  Z: "M2 60 22 30l20 30 20-30 20 30 16-24v24L82 86 62 56 42 86 22 56 2 86z",
} as const;
