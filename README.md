# Orbit: Obstacle Rush — Multiplayer
Version 2.0.0. A standalone original 3D obstacle game. All artwork is procedural; no third-party assets, runtime packages or API keys.

## Install / deploy
1. Unzip the complete package. Upload the contents (including the public folder and engine.js) to a GitHub repository.
2. On Render, choose New > Web Service, select the repository, set Language to Node, Build Command to npm install and Start Command to npm start. Leave Root Directory blank if the extracted files are at the repository root.
3. Deploy, then share the resulting HTTPS URL. All players must connect to the same server instance.
4. For local play, Node 18 or newer: npm start, then open http://localhost:3000. You can also play on other devices on your local Wi-Fi using the host computer's LAN IP and port 3000.

GitHub Pages alone cannot run the multiplayer server. Render is optional; any Node-capable host that supports Server-Sent Events works. Use one instance (rooms and matches live in RAM). A server restart clears sessions; this package does not deploy a public server itself.

## Play
Enter a name, create a public or private room (1–8 players; room capacities 2/4/6/8), or enter a six-character invite code. The host can select the course. Everyone presses Ready, and the host starts a synchronized five-second countdown. Solo practice is allowed. Return to the same lobby from the game menu or results.

* Lava Rush: race across molten islands, moving platforms and knockback hazards. Checkpoints reduce progress loss.
* Rift Gauntlet: survive gates with changing openings and accelerating sweepers. Jump over low beams and slide under high ones.
* Sky Tower: climb a sequence of rising, narrow platforms. Wall kicks and ledge recovery can save a missed jump.
* Last Survivor: surviving on a collapsing grid of breakable tiles while knocking other players off.

Race maps feature checkpoints and ranked finish times; survival maps eliminate fallen players and rank by survival. The host can switch courses in the lobby.

## Controls
PC: WASD or arrow keys move relative to the camera. Space jumps (also wall jump / mantle during ledge grab). E dives once in the air; Shift slides while moving on ground; F punches. Click and drag to turn camera. Escape opens menu.
Phone: virtual joystick; Jump, Dive, Slide and Punch buttons. Drag empty part of the screen to rotate camera. Slide is a hold action.
Ledge clutch: approach a platform edge while falling just below its top, either moving toward it or diving. The LEDGE GRAB notice appears for a short window; press jump to mantle.
Punches have a cooldown and stronger knockback when the attacker or target is diving. Watch the two ability meters.

## Multiplayer implementation
40 Hz authoritative physics, 20 Hz SSE match snapshots, HTTP input updates. Server controls positions, hazards, timers, finish/elimination and punch effects. Clients interpolate render positions and use shared deterministic obstacle layout. Private-room invite codes are never publicly listed. Host migration and disconnect grace period are preserved.
The renderer is a lightweight custom perspective 3D Canvas renderer without external dependencies. It does not use a commercial game engine. Movement is interpolated, not client-side predicted, so remote internet latency can affect responsiveness.

## Test
npm test runs integration and physics tests. Tests cover room creation, capacity, private rooms, host privileges, live SSE state and movement, course selection, jump/dive/slide/wall kick, clutch, punch knockback, race checkpoint and result, tile collapse and survival, solo practice, and simulation stability. Automated tests are not a substitute for a full device playthrough of every course.
