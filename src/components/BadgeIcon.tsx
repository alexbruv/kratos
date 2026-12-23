/** Goal badges in the plan's flat, solid shapes. Colour comes from the badge around them. */
const PATHS: Record<string, string> = {
  spark: "M50 4 62 38 96 50 62 62 50 96 38 62 4 50 38 38z",
  flag: "M22 6h10v6l56 14-24 16 24 16-56 14v22H22z",
  star: "M50 5 62 38h34L69 59l10 34-29-20-29 20 10-34L4 38h34z",
  triangle: "M50 6 96 92H4z",
  diamond: "M50 4 96 50 50 96 4 50z",
  sun: "M50 0 60 21 81 10 79 34 100 50 79 66 81 90 60 79 50 100 40 79 19 90 21 66 0 50 21 34 19 10 40 21z",
  bolt: "M60 2 16 56h28l-8 42 48-56H54z",
  crown: "M6 28 28 50 50 14 72 50 94 28 86 86H14z",
};

export function BadgeIcon({ icon }: { icon?: string }) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">
      <path d={PATHS[icon ?? "star"] ?? PATHS.star} />
    </svg>
  );
}
