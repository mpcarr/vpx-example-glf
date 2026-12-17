# GLF Example Table

Welcome to the **GLF Example Table**!

This project was created to demonstrate the core features of [GLF](https://github.com/mpcarr/vpx-glf) (Game Logic Framework) within Visual Pinball X (VPX). While it began as a technical showcase, it has also evolved into a fun little game on its own. 🎉

---

## Getting Started

To begin using this table and learning GLF, read the [Environment Setup Guide](https://mpcarr.github.io/vpx-glf/environment-setup/).

### Updating the local GLF scripts

Build the sibling `vpx-glf` checkout first, then run these commands from this project's `scripts` directory:

```powershell
npm run update-glf
npm run build
npm run test:glf
```

`update-glf` reads `../../vpx-glf/scripts/vpx-glf.vbs`. For a different checkout, pass its root: `npm run update-glf -- C:\path\to\vpx-glf`. It imports the full bundle, including standalone BCP and the GLF compatibility wrapper, and records its source checksum in `src/glf/version.json`. No additional BCP include is needed.

The importer requires GLF's optional `glf_bcpTransportFactory` hook. The table configures it to create `BCP.Controller` for development and `GMC.Controller` for production. The native BCP fallback, debug monitor adapter, BCP-on default and center-nudge strength remain supported. Explicit native construction is needed because the development table loader uses `FileSystemObject` and `ExecuteGlobal`, outside VPX's normal script preprocessing. The importer stops for review if a future GLF version changes those integration points.

Edit media paths and display settings in `scripts/src/game/_bcp.vbs`, not in the generated GLF snapshot. Development uses the Godot 4.8 editor downloaded to `build/godot-editor/Godot_v4.8-stable_win64.exe` by the media build below. Update the local paths on another machine, or set `bcpDebug = True` to attach to an already running project. Enable the BCP plugin in VPX for development. These settings are applied before `Glf_Init` schedules the connection, and do not override `glf_production_mode`. Using the same Godot minor version keeps development aligned with GMC's libgodot runtime.

`npm run build` regenerates `scripts/dest/vpx/tablescript.vbs`, which the existing development `.vpx` loads. The development table keeps `ctrl://BCP/display?id=0`.

### Production with GMC

From the project root, with Node dependencies installed and `vpxtool` on your path:

```powershell
npm --prefix scripts run build:production
$production = Get-Content build/production.json -Raw | ConvertFrom-Json
vpxtool assemble $production.tableDirectory
./scripts/build-media.ps1
npm --prefix scripts run package:release -- 1
```

`build:production` (also available as `concat-vpx`) writes the script with cached functions to `scripts/dest/prod/tablescript.vbs`. It enables `glf_production_mode`, locks a fresh copy of the extracted table under `build/`, and changes that copy's BCP display links to `ctrl://gmc/display?id=N`, preserving display IDs and geometry. The editable table and development script remain untouched. VPX's current flasher API does not expose a script setter for this link, so changing the production flag alone inside an existing development VPX is insufficient: assemble the prepared production table too.

GMC receives the same BCP messages as development. Its production connection loads `VPXExampleGLF_gmc.pck` beside the VPX; the pack basename comes from the script's `CGameName`, not the numbered release filename. The GLF debug monitor remains on BCP/port 5051 in either mode. Normal production play does not require the BCP plugin or a standalone Godot executable.

`build-media.ps1` downloads a checksum-pinned Godot 4.8 editor, imports the project, exports the `GMC Pack` preset, and downloads matching GMC plugin/libgodot bundles. The pack includes GMC's configuration files and both desktop texture formats; developer-local `gmc.local.cfg` settings are excluded. The project's Mobile renderer is retained. Export templates are not required for a PCK export.

`package:release` creates `build/releases/<number>/<platform-architecture>/` for Windows x64/x86, Linux x64/aarch64 and macOS x64/arm64. Each contains the table, PCK, optional backglass/default table INI, `plugins/gmc/` including its licenses, installation instructions and runtime provenance. Use a new build number for each local package. The installer must copy the supplied plugin folder into VPX's plugin directory and enable GMC; placing the plugin beside the table does not install it.

CI runs the same build and packaging commands and uploads six separate artifacts. Runtime pins are in `scripts/gmc-runtime.json`. GMC currently publishes a rolling `latest` release: when its assets change, checksum verification deliberately stops the build. Review the new plugin commit/Godot version and update the checksums together; never substitute an arbitrary stock libgodot.

Validation: `npm --prefix scripts run test:glf` covers development, debug attachment, production and the separate BCP monitor. `npm --prefix scripts run test:release` checks display switching, untouched development sources, pack naming and all package layouts.

Known issue kept separate: GMC's current `ConnectToBuild` falls back to a debug connection if its PCK is missing or cannot launch. This integration does not modify that behavior.

----

## Caveats & Notes

- **GLF is flexible** — there are often multiple ways to do things. This example is just one possible implementation.
- **Not all features are demonstrated** — check the [GLF documentation](https://mpcarr.github.io/vpx-glf/) for the full feature set.
- **GLF is under development** — bugs or missing features may exist.
- **Balls must not be destroyed** — required by GLF.
- **All game logic should go through GLF** — ensures portability to real hardware via [MPF](https://missionpinball.org/latest/).
- **PUP Player is not supported** — use the included Godot media player instead.
- **No VLM visuals included** — but easy to integrate (see the [Dark Chaos](https://github.com/apophis79/darkchaos) project for an example).

---

## Demo Devices

The example table includes a wide variety of physical and simulated devices:

- Trough (physical)
- Plunger (with auto-fire)
- Flippers (with staged option)
- Slingshots
- Bumpers
- Saucers / Kickers (for physical locks)
- Diverter
- Kickback
- Magnet
- Rollover triggers
- Drop targets
- Standup targets
- Alphanumeric display
- Godot media player (LCD-style video display)

---

## Demo Game Modes

- **Attract Mode**  
  Displays scores and light shows.
  
- **Multiball**  
  Jackpots, physical locks, and stealable locks from other players.
  
- **Skill Shot**  
  Via top lanes.
  
- **Kickback**  
  Qualified by top lanes.
  
- **Extra Ball**  
  Qualified by drop targets.
  
- **Hurry-Up Modes**  
  Spinner shots and ramp shots triggered via inlanes.
  
- **Magnet**  
  Flings the ball around during play.
  
- **Bonus System**  
  Bonus lights collected during play and scored at end of ball.
  
- **High Score Entry**

---

## Other Features

- Light show demonstrations
- Sound effects, callouts, and music
- Animated B2S backglass with alphanumeric reels
- VR room with:
  - Animated backglass
  - Alphanumeric display
  - Godot video display
- DOF command examples
- 3D inserts & flupper domes (example GLF integration)
- Realistic physics using:
  - VPW-style playfield
  - nFozzy flippers & rubbers
  - Roth targets
- Accurate layout for modern Stern:
  - Flippers, inlanes, slingshots
- Accurate VR cabinet dimensions
- Fleep mechanical sounds
- Tweak menu
- Included example projects:
  - Godot media player integration
  - Light show creator
- GLF Debug Monitor
- Git workflow provided for easy updates

---

## Resources

- [GLF Main Repository](https://github.com/mpcarr/vpx-glf)
- [Example Table Repository](https://github.com/mpcarr/vpx-example-glf)

---

Enjoy exploring and building with GLF!
