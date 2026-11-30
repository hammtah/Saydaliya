# mobile/ (Expo / React Native app)

Slice B screens: **Status** (open pharmacies, "Confirmed X min ago", "It's open / It's closed" buttons, latest reports) and **Coverage** (green / amber map). `App.tsx` is only a small tab bar so Slice B can be demoed alone; the team's real navigation replaces it.

## Run it on your Android phone

1. Install **Expo Go** from the Play Store. Phone and computer must be on the **same Wi-Fi**.
2. In this folder: `npm install`, then `npx expo start`, then scan the QR code with Expo Go.
3. Start the API on the computer with `--host 0.0.0.0` (see `docs/slice-b.md`). The app finds it by itself: it uses the computer's IP that Expo shows in its QR code, port 8000.

## If the app says "Cannot reach the server"

- Check that `http://<computer-ip>:8000/health` opens in the **phone's browser**. If not, the problem is the network, not the app: Windows Firewall (allow Python / port 8000 on private networks), or a Wi-Fi that isolates devices (try a phone hotspot).
- Expo tunnel mode (`--tunnel`) hides the computer's IP: copy `.env.example` to `.env`, put the real address in `EXPO_PUBLIC_API_URL`, then restart with `npx expo start -c`.

## Where things are

| Path | What |
|---|---|
| `src/screens/StatusScreen.tsx`, `CoverageScreen.tsx` | The two screens |
| `src/components/ConfirmationPanel.tsx` | The two buttons. Slice C: put `<ConfirmationPanel pharmacyId={...} />` in the result card. |
| `src/components/FreshnessLabel.tsx` | The "Confirmed 12 min ago" label. Slice C: `<FreshnessLabel status={...} minutesAgo={...} />` |
| `src/api.ts`, `src/config.ts` | Calls to the API, API address |
| `src/strings.ts` | Every text of Slice B, for the French / Arabic switch (feature 11) |

`npm run typecheck` checks the TypeScript.
