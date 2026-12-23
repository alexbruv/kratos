import { useEffect } from "react";
import App from "./App";
import { useUnlocked } from "./lib/auth";
import { loadState } from "./lib/storage";
import { applyTheme } from "./lib/theme";
import { Lock } from "./screens/Lock";

/** The app only mounts once unlocked, so nothing syncs or shows before the PIN is entered. */
export function Root() {
  const unlocked = useUnlocked();
  useEffect(() => {
    if (!unlocked) applyTheme(loadState().theme ?? "light");
  }, [unlocked]);
  return unlocked ? <App /> : <Lock />;
}
