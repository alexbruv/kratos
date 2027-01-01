import { useRef, useState } from "react";
import { ChangePin } from "../components/ChangePin";
import { lockDevice } from "../lib/auth";
import type { SyncStatus, useAppState } from "../lib/useAppState";

const SYNC_LABEL: Record<SyncStatus, string> = {
  idle: "Not synced yet",
  syncing: "Syncing…",
  synced: "Synced",
  offline: "Offline. Saved on this device",
  error: "Sync failed. Saved on this device",
};

const SYNC_COLOR: Record<SyncStatus, string> = {
  idle: "var(--mute)",
  syncing: "var(--yel)",
  synced: "var(--blue)",
  offline: "var(--mute)",
  error: "var(--red)",
};

export function Settings({ app }: { app: ReturnType<typeof useAppState> }) {
  const { theme, syncStatus, reminderEnabled, reminderTime, notificationPermission, pushSetupStatus, pushSetupError } = app;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  async function handleReminderToggle(enable: boolean) {
    setTestResult(null);
    if (!enable) {
      await app.setReminderEnabled(false);
      return;
    }
    let permission = notificationPermission;
    if (permission === "default") {
      permission = await app.requestNotificationPermission();
    }
    if (permission === "granted") {
      await app.setReminderEnabled(true);
    }
  }

  async function handleSendTest() {
    setTestResult("Sending…");
    const ok = await app.sendTestNotification();
    setTestResult(ok ? "Sent — check your notifications." : "Couldn't send a test notification.");
  }

  function handleExport() {
    const json = app.exportData();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kratos-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    file.text().then((text) => {
      const ok = app.importData(text);
      setImportMessage(ok ? "Data imported." : "That file couldn't be read.");
    });
  }

  const [changingPin, setChangingPin] = useState(false);
  const [pinMessage, setPinMessage] = useState<string | null>(null);

  const remindersReady = reminderEnabled && notificationPermission === "granted";
  const working = pushSetupStatus === "working";

  return (
    <>
      <h1>Settings</h1>
      <div className="two" style={{ marginTop: 30 }}>
        <div>
          <h2>Reminder</h2>
          <p className="lead">
            A notification if you haven’t ticked off a workout by the time you choose, even with Kratos closed. On iPhone, add
            Kratos to your Home Screen first (Share, then Add to Home Screen).
          </p>
          {notificationPermission === "unsupported" && (
            <p className="lead">This browser doesn’t support notifications.</p>
          )}
          {notificationPermission === "denied" && (
            <p className="lead danger">
              Notifications are blocked for this site. Allow them in your browser’s site settings, then turn this on.
            </p>
          )}
          {pushSetupStatus === "error" && pushSetupError && <p className="lead danger">{pushSetupError}</p>}
          <div className="row" style={{ marginTop: 14 }}>
            <button
              type="button"
              className="btn"
              aria-pressed={!reminderEnabled}
              disabled={working}
              onClick={() => handleReminderToggle(false)}
            >
              Off
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={reminderEnabled}
              disabled={working || notificationPermission === "unsupported" || notificationPermission === "denied"}
              onClick={() => handleReminderToggle(true)}
            >
              {working ? "Setting up…" : "On"}
            </button>
            {remindersReady && (
              <input
                type="time"
                aria-label="Reminder time"
                value={reminderTime}
                onChange={(e) => app.setReminderTime(e.target.value)}
                style={{ width: 140 }}
              />
            )}
          </div>
          {remindersReady && (
            <button type="button" className="btn" style={{ marginTop: 12 }} onClick={handleSendTest}>
              Send a test
            </button>
          )}
          {testResult && <p className="m s lead">{testResult}</p>}
        </div>

        <div>
          <h2>Appearance</h2>
          <div className="row" style={{ marginTop: 14 }}>
            <button type="button" className="btn" aria-pressed={theme === "light"} onClick={() => app.setTheme("light")}>
              Light
            </button>
            <button type="button" className="btn" aria-pressed={theme === "dark"} onClick={() => app.setTheme("dark")}>
              Dark
            </button>
          </div>
        </div>

        <div>
          <h2>Your data</h2>
          <p className="row" style={{ marginTop: 10 }}>
            <span style={{ width: 12, height: 12, borderRadius: "50%", background: SYNC_COLOR[syncStatus] }} />
            <b>{SYNC_LABEL[syncStatus]}</b>
          </p>
          <p className="lead">
            Everything works offline and is saved on this device first, then shared with your other devices whenever you’re
            online.
          </p>
          <div className="row" style={{ marginTop: 14 }}>
            <button type="button" className="btn" onClick={handleExport}>
              Export a backup
            </button>
            <button type="button" className="btn" onClick={() => fileInputRef.current?.click()}>
              Import a backup
            </button>
            <input ref={fileInputRef} type="file" accept="application/json" hidden onChange={handleImportFile} />
          </div>
          {importMessage && <p className="m s lead">{importMessage}</p>}
        </div>

        <div>
          <h2>PIN</h2>
          <p className="lead">This device stays unlocked until you lock it. Changing the PIN locks all your other devices.</p>
          <div className="row" style={{ marginTop: 14 }}>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setPinMessage(null);
                setChangingPin(true);
              }}
            >
              Change PIN
            </button>
            <button type="button" className="btn" onClick={lockDevice}>
              Lock this device
            </button>
          </div>
          {pinMessage && <p className="m s lead" role="status">{pinMessage}</p>}
          {changingPin && (
            <ChangePin
              onClose={(changed) => {
                setChangingPin(false);
                if (changed) setPinMessage("PIN changed.");
              }}
            />
          )}
        </div>

        <div>
          <h2>Start over</h2>
          <p className="lead">
            Clears every workout, meal, weigh-in, goal and streak, here and in the shared copy. Export a backup first.
          </p>
          <div className="row" style={{ marginTop: 14 }}>
            {confirmingReset ? (
              <>
                <button type="button" className="btn" onClick={() => setConfirmingReset(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn warn"
                  onClick={() => {
                    app.resetData();
                    setConfirmingReset(false);
                  }}
                >
                  Yes, delete everything
                </button>
              </>
            ) : (
              <button type="button" className="btn danger" onClick={() => setConfirmingReset(true)}>
                Delete everything
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
