# Orbit — multiplayer lobby starter

A standalone, English-language game foundation. No external dependencies, API keys or game assets needed. The match screen is deliberately a placeholder so you can attach your own game.

## Start on your computer

1. Install Node.js 18 or newer.
2. Extract this ZIP, open a terminal in the folder containing package.json.
3. Run `npm start`.
4. Open http://localhost:3000.

Open a second browser, private window or tab to enter as another player. Each tab has its own session. For devices on the same Wi-Fi, open http://YOUR-COMPUTER-IP:3000 on the other device; allow port 3000 through the local firewall if needed.

## Multiplayer over the internet

Everyone must use the same running Node.js server. Deploy the contents to any Node-capable host, or use your own server with HTTPS and a reverse proxy that supports server-sent events (disable response buffering for /api/events). The host supplies the PORT variable. Start command: npm start. Render is not specifically required. GitHub is suitable for the source repository, but **GitHub Pages alone cannot run this backend**. No public server has been deployed as part of this package.

Rooms, temporary sessions and ready status are stored in memory: restarting the server clears them. This is a starter, not a production-scale infrastructure or matchmaking service.

## Attach a game

The browser fires a CustomEvent named `orbit:match-start` when the server transitions the entire room to the match phase. Its detail contains `room` (room code, public player IDs, roster, startAt) and `self`.

Register your game initializer in app.js using `window.addEventListener('orbit:match-start', event => { /* start game */ });`. The current match screen is the placeholder. You will need to implement game-specific server commands and synchronized game state separately.

## Included
- Loading / connection screen, required player name
- Public room list, private rooms, six-character room codes
- Two, four, six or eight player rooms
- Live room membership and Ready status through SSE
- Host controls, kick, leave, host migration
- Server-authoritative five-second countdown and match transition
- Return to the same lobby
- Disconnect grace period (20 seconds)
- Responsive desktop and phone interface

## Test
Run `npm test`. The integration test checks independent sessions, live updates, room capacity, private rooms, host privileges, synchronized countdown, match start, returning to lobby and host transfer.
