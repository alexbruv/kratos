import { useCallback, useEffect, useState } from "react";
import { Backdrop } from "../components/Backdrop";
import { Logo } from "../components/Logo";
import { NewPin, PinPad } from "../components/PinPad";
import { fetchPinSet, submitPin } from "../lib/auth";

export function Lock() {
  const [pinSet, setPinSet] = useState<boolean | "loading" | "unreachable">("loading");
  const [error, setError] = useState<string | null>(null);

  const check = useCallback(() => {
    void fetchPinSet().then((set) => setPinSet(set ?? "unreachable"));
  }, []);

  useEffect(() => {
    check();
    addEventListener("online", check);
    return () => removeEventListener("online", check);
  }, [check]);

  return (
    <>
      <Backdrop />
      <main className="tm lock">
        <Logo className="logo big" />
        {pinSet === "unreachable" && (
          <div className="mid">
            <h2>Can’t reach Kratos</h2>
            <p>This device needs a connection to unlock. After that it works offline.</p>
            <button type="button" className="btn go" onClick={check}>
              Try again
            </button>
          </div>
        )}
        {pinSet === false && (
          <NewPin
            title="Choose a PIN"
            note="4 digits. You’ll enter it once on each device."
            onChosen={(pin) => submitPin({ action: "setup", pin })}
          />
        )}
        {pinSet === true && (
          <PinPad
            title="Enter your PIN"
            note="Tap or type your 4 digits."
            error={error}
            onComplete={async (pin) => setError(await submitPin({ action: "unlock", pin }))}
          />
        )}
      </main>
    </>
  );
}
