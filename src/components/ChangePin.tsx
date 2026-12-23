import { useEffect, useRef, useState } from "react";
import { submitPin } from "../lib/auth";
import { NewPin, PinPad } from "./PinPad";

export function ChangePin({ onClose }: { onClose: (changed: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="C"
      aria-label="Change PIN"
      onCancel={(e) => {
        e.preventDefault();
        onClose(false);
      }}
    >
      <div className="tm">
        {current === null ? (
          <PinPad title="Current PIN" note="The one you use now." error={error} onCancel={() => onClose(false)} onComplete={setCurrent} />
        ) : (
          <NewPin
            title="New PIN"
            note="Your other devices will ask for it."
            onCancel={() => onClose(false)}
            onChosen={async (newPin) => {
              const problem = await submitPin({ action: "change", pin: current, newPin });
              if (problem) {
                // Most likely the current PIN was wrong, so go back to asking for it.
                setError(problem);
                setCurrent(null);
              } else onClose(true);
              return problem;
            }}
          />
        )}
      </div>
    </dialog>
  );
}
