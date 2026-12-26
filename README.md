# WHITEOUT: Himalayan Rescue

A local, WebGPU-only first-person rescue campaign built with Babylon.js, TypeScript and Vite. Explore a procedural glacial valley, recover an expedition's power cell, restore a research station, operate the ridge relay and signal a stranded climber's rescue.

## Requirements

The intended minimum is Windows 11, a recent desktop Chrome or Edge, an RTX 4080-class GPU or equivalent with roughly 16 GB dedicated VRAM, 64 GB RAM, an 8-core desktop CPU and an SSD. RTX 4090/5090-class hardware is the preferred target. The browser can check WebGPU adapter limits and device initialization, but does not reliably expose VRAM or GPU performance. Verify the hardware specification yourself. 1440p and 4K are targets for profiling, with no guaranteed frame rate.

## Install and launch

1. Open this WHITEOUT folder in VS Code.
2. Run INSTALL_DEPENDENCIES.bat. It checks for Node.js 22.12+ and npm, then installs the locked project dependencies. If a portable Node.js installation is not present under .tools/node, install Node.js 22.12 or newer from https://nodejs.org/ using your preferred approved method.
3. Run START_WHITEOUT.bat and keep its terminal open.
4. Open http://127.0.0.1:5173 in desktop Chrome or Edge. Review the hardware requirements, then choose Initialize WebGPU. The first run can take time to generate the world and compile shaders.
5. Choose New operation. Click the game canvas if the browser asks for a mouse gesture. Escape releases the pointer and opens the pause menu.

After installation, OPEN_WHITEOUT.bat starts the server if needed and opens the game in Chrome. See SHARING.md for sharing instructions.

Command-line equivalents with Node and npm on PATH

~~~text
npm install
npm run dev
npm run test
npm run check
npm run build
npm run preview
~~~

Use the local server address. Opening index.html through file:// does not work. Preview serves the production build on a local address printed by Vite. The development server binds to loopback and uses port 5173.

## Controls

| Control | Default |
| --- | --- |
| Move | W A S D |
| Look | Mouse |
| Sprint | Left Shift |
| Crouch | Left Ctrl |
| Jump | Space |
| Interact | E |
| Map | M |
| Equipment and operation log | I |
| Medical kit | H |
| Headlamp | F |
| Pause / close | Escape |
| Performance display | F3 |

Controls, sensitivity, audio levels, post-processing and rendering scale can be adjusted in Settings. Hold the left mouse button to look if pointer lock is unavailable. Approach a physical object and look toward it to see the interaction prompt. Read reports in the operation log. Use the map's contours and landmarks to navigate. Indoor zones restore warmth. Sprinting consumes stamina.

The game autosaves after interactions and every 30 seconds of play. The pause menu also offers manual save. Saves and settings live in this browser's local storage for the local origin. Changing browser or origin changes the storage location. Invalid saves are rejected. Browser storage can be cleared by the user or browser.

## Project layout

- src/engine contains WebGPU checks, scene setup and the generated PBR environment map.
- src/world contains elevation, terrain, procedural materials, landscape construction and atmosphere.
- src/shaders contains the native WGSL sky shaders.
- src/player contains the first-person controller and equipment view.
- src/systems contains mission state, weather, survival, interactions, settings and save validation.
- src/audio contains the locally synthesized soundscape and original ambient score.
- src/ui contains the interface, map renderer and styles.
- tests contains automated simulation tests.
- ASSET_LICENSES.md records asset provenance.
- DEVELOPMENT_STATUS.md records milestones, verification and limitations.

## Rendering notes

WebGPU is the only renderer. The scene uses PBR materials, generated normal and albedo maps, an environment cube map, high-resolution shadow maps, screen-space ambient occlusion, atmospheric fog, a WGSL cloud and sky shader, snow particles, accumulating wind deposits, bloom, anti-aliasing, tone mapping and sharpening. High is native rendering resolution. Cinematic supersamples at 1.15× per dimension. Neither setting selects a low-end renderer.

The world and assets are generated locally from deterministic seeds. The result is a playable single campaign in a bounded valley. Procedural geometry and characters are less detailed than scanned commercial assets. See the status report for unverified features and further work.
