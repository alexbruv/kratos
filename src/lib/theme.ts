export function applyTheme(theme: "light" | "dark"): void {
  const dark = theme === "dark";
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#12131a" : "#ffffff");
}
