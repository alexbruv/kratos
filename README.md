# Kratos

A kettlebell and meal prep tracker built around one streak. Tick off two ten-minute sessions a day with a guided timer, log food, steps and weight, work through the Monday cook-up, and keep the streak alive.

This build is intentionally single-user (see **Sync** below): every device that opens it shares the same data automatically, behind one PIN.

## What's where

- **Today**: the day's sessions with timers (with a switch for when there's no kettlebell around), the streak, food against targets, snacks, steps, weigh-in.
- **Workouts**: the four kettlebell sessions and their no-kettlebell versions, how to do each exercise, and how the plan builds week by week.
- **Meals**: the ten prepped meals, this week's menu, shopping list, cook-up checklist, recipes.
- **Progress**: weight chart, totals, your targets, and a calendar of every day.
- **Goals**: streak and extra-workout rewards, all editable.
- **Settings** (top right): reminder, light/dark, backup, reset.

The programme, menus and recipes are plain data in `src/lib/planData.ts`. Days before `TEN_MINUTE_PLAN_FROM` used an earlier plan (four 5-minute sessions), kept there so old logs still read correctly.

### What counts for the streak

A day counts once **one** plan session is ticked, or it's marked "Did a different workout". Each week has two free gimme days, and training five days banks a freeze (two at most). Extra workouts are anything on top of the plan and only count towards bonus rewards.

## Stack

React + TypeScript + Vite, plain CSS (`src/index.css`), `date-fns`, `vite-plugin-pwa`.

State is local component state + `localStorage` via a custom hook (`src/lib/useAppState.ts`) — this stays the source of truth and is what makes the app work fully offline. On top of that, `src/lib/sync.ts` backs the same state up to [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/) through a Netlify Function (`netlify/functions/sync.mts`), so you can check in from your phone at the gym and see it reflected on your PC later, or the other way around.

### How sync works

- This is built for one person, so every device reads/writes the *same* fixed blob (the id is a constant in `src/lib/sync.ts`) — open the app on a new device and it's already synced, no pairing step.
- Whenever online, every sync pulls, merges, then pushes: on open, when the app comes back to the front, and shortly after each change. If the pull fails nothing is pushed, so a stale device can't overwrite a newer one. The merge never loses data: everything logged against the plan carries a per-field timestamp and the newest change to each field wins (`src/lib/planLog.ts`); older check-ins union by date; a reward you edited or deleted anywhere wins over a stale copy elsewhere (each edit is timestamped, and deletions are permanent tombstones so a sync can't resurrect something you removed).
- Every data endpoint needs the PIN (next section), so the deployed URL and this source being public don't expose anything.
- Sync is a convenience layer on top of localStorage, not a replacement for backups — Export/Import in Settings remains the belt-and-suspenders option (e.g. before clearing all site data on every device at once).

## PIN

Kratos asks for a 4-digit PIN once per device. **The first device to open a new deployment chooses it, so do that straight after deploying.** Nothing can be read or written until it's set.

- It's checked on the server (`netlify/functions/auth.mts`), stored only as a salted hash, and exchanged for a token the device keeps. `requirePin` wraps every other endpoint.
- Five wrong tries lock PIN entry for a minute, then 5, 15, 60 minutes and 6 hours for each further miss. Devices that are already unlocked aren't affected.
- Changing it in Settings signs every other device out.
- **Forgotten it?** Set `KRATOS_PIN` to 4 digits in the site's Netlify environment variables and redeploy. While set, that is the PIN.
- The PIN protects the shared copy. Each device also keeps its own copy in browser storage, so anyone with your unlocked phone can still see it.

## Push notifications

Settings has an opt-in evening reminder: if no session is logged by a time you choose, you get a push notification — one that arrives even if Kratos is fully closed, not just backgrounded. That requires a real always-on sender, since there's no way for a closed tab to check the clock itself:

- `src/sw.ts` is a custom service worker (Vite's `injectManifest` PWA strategy, replacing the previous auto-generated one) with a `push` event listener that shows the notification, and a `notificationclick` listener that focuses or opens the app.
- Enabling reminders in Settings subscribes the device via the browser's Push API and registers the subscription with `netlify/functions/push-subscribe.mts` (Netlify Blobs, store `kratos-push-subscriptions`) — along with the device's IANA time zone and chosen reminder time. Turning reminders off unsubscribes both locally and server-side (`push-unsubscribe.mts`).
- `netlify/functions/send-reminders.mts` is a **scheduled function** (runs on Netlify's cron, currently every 10 minutes — adjust `config.schedule` if your plan needs a coarser interval) that checks every registered subscription against its own local time and the shared check-in history, and sends a push via [`web-push`](https://www.npmjs.com/package/web-push) to anyone who's due one.
- "Send test notification" in Settings (`push-test.mts`) sends one immediately to the current device — good for confirming the whole pipeline (VAPID keys, subscription, service worker) actually works end to end.

### Required setup (once, on your Netlify site)

Push needs a VAPID key pair — the public key identifies your server to the browser's push service, the private key signs the messages you send. Generate one:

```sh
npx web-push generate-vapid-keys
```

Then, in your Netlify site's environment variables:

- `VAPID_PRIVATE_KEY` — the private key. **Keep this secret**, server-side only.
- `VAPID_SUBJECT` — optional, defaults to a placeholder `mailto:` address; set it to a real contact (`mailto:you@example.com` or a URL) if you want push services to be able to reach you about delivery problems.

The public key doesn't need to be secret — it's just baked in as `VAPID_PUBLIC_KEY` in `src/lib/push.ts`. If you ever rotate keys, update it there too (and set the new `VAPID_PRIVATE_KEY`/`VAPID_SUBJECT` to match) — an old public key baked into a stale service worker won't match a rotated private key server-side.

### Known limitations

- **iOS Safari**: push only works from an installed PWA (Share → Add to Home Screen), not from a Safari tab — that's an iOS platform restriction, not something this app can work around. Settings surfaces this.
- Delivery timing is only as precise as the scheduled function's interval (currently 10 minutes) — this isn't a wall-clock-exact alarm.
- If a device's push subscription expires or is revoked (browser data cleared, etc.), `send-reminders` and `push-test` both detect the push service's "gone" response and drop it from storage automatically — no manual cleanup needed, the device just needs to re-enable reminders in Settings.

## Develop

```sh
npm install
npm run dev
```

`npm run dev` alone serves the SPA but not `/api/*`, so it stops at the PIN screen (there's no Netlify Function runtime behind plain Vite). To exercise sync or push locally, run the Netlify Function server alongside it — `vite.config.ts` already proxies `/api/*` to it:

```sh
npx netlify functions:serve --port 9999   # in one terminal
npm run dev                               # in another
```

(`netlify dev` also works if its Edge Functions bootstrap can reach the network; `functions:serve` avoids that dependency and is what this was verified against.)

Push notifications specifically need a real service worker, which `vite dev` doesn't register (`devOptions.enabled` is off) — use a production build instead:

```sh
npm run build
npx netlify functions:serve --port 9999   # in one terminal (pass VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY as env vars)
npm run preview                           # in another — proxies /api/* the same way `dev` does
```

## Test

```sh
npm test
```

Pure date/streak/freeze/sync-merge/reminder logic lives in `src/lib/` with unit tests in `src/lib/__tests__/`. The Netlify Functions themselves (`sync`, `push-subscribe`, `push-unsubscribe`, `push-test`, `send-reminders`) are tested in `netlify/functions/__tests__/` with `@netlify/blobs` and `web-push` mocked.

## Build

```sh
npm run build
```

Static output in `dist/`, deployed to Netlify (see `netlify.toml`) alongside the `netlify/functions` Function — no separate backend to run, but Netlify Blobs means the site is no longer a pure static deploy.
