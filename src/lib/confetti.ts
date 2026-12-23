import { SHAPE_PATHS } from "./shapes";

const COLORS = ["var(--red)", "var(--blue)", "var(--yel)"];
const PIECES = ["A", "B", "C", "D", "E"] as const;

export function prefersCalm(): boolean {
  return typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Throws a handful of shapes out from a point. `big` is for finishing something. */
export function pop(x: number, y: number, big = false): void {
  if (prefersCalm()) return;
  // An open modal dialog paints above everything else, so pieces have to live inside it.
  const host = document.querySelector("dialog[open]") ?? document.body;
  for (let i = 0; i < (big ? 44 : 12); i++) {
    const bit = document.createElement("div");
    bit.className = "bit";
    bit.style.cssText = `left:${x - 9}px;top:${y - 9}px;color:${COLORS[i % 3]}`;
    bit.innerHTML = `<svg viewBox="0 0 100 100" fill="currentColor"><path d="${SHAPE_PATHS[PIECES[i % 5]]}"/></svg>`;
    host.append(bit);
    const angle = Math.random() * Math.PI * 2;
    const reach = (big ? 120 : 50) + Math.random() * (big ? 300 : 80);
    const dx = Math.cos(angle) * reach;
    const dy = Math.sin(angle) * reach;
    bit.animate(
      [
        { transform: "scale(.2)", opacity: 1 },
        { transform: `translate(${dx}px,${dy - 40}px) rotate(${Math.random() * 500}deg) scale(1.3)`, opacity: 1, offset: 0.6 },
        { transform: `translate(${dx * 1.1}px,${dy + 90}px) rotate(700deg) scale(.4)`, opacity: 0 },
      ],
      { duration: big ? 1500 : 850, easing: "cubic-bezier(.1,.8,.4,1)" },
    ).onfinish = () => bit.remove();
  }
  if (big) {
    const bg = document.getElementById("bg");
    bg?.classList.add("hop");
    setTimeout(() => bg?.classList.remove("hop"), 750);
  }
}

export function burst(el: Element, big = false): void {
  const box = el.getBoundingClientRect();
  pop(box.x + Math.min(box.width / 2, 60), box.y + box.height / 2, big);
}
