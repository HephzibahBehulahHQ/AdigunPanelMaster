# AdigunPanelMaster

[Open Studio](https://adigunpanelmaster.hephzibahbehulah.com/#studio) · [Product site](https://adigunpanelmaster.hephzibahbehulah.com/) · [Release status](PROJECT_STATUS.md)

AdigunPanelMaster is a browser-based electrical cabinet editor from HB Elektroniker. Design a cabinet, place parts on rails or doors, and inspect the assembly in 3D. The Studio uses the native PanelMaster CAD engine compiled to WebAssembly.

## Start a cabinet

1. Open **Studio → New project**. Pick a cabinet and set its dimensions in millimetres.
2. Choose the starter parts and insert the cabinet. Open **Components → Native components** or choose **Components** on the bottom bar. Switch between the interior and door views to check placement.
3. Select a part to edit its properties. Use **Fit** to bring the cabinet back into view after zooming.
4. Save the project as a ZIP. Keep the ZIP intact. Use **Open saved ZIP** to reopen it, including on another computer.

## Components and wiring

If the component cards are grey, insert a cabinet or reopen a project first. In **Place a component**, search by name or filter **All parts** by category. Choose a part to place it, drag it into position and double-click for properties. Try the 2-pole breaker, relay, selector or panel controller. Scroll within the list for more parts, including DIN rails and terminal blocks.

| Task | Current capability |
| --- | --- |
| Cabinet layout | Some entries have a front profile only. A 3D body represents physical geometry and does not imply an electrical model. |
| Schematic wiring | In the schematic, choose **Wire**, pick a source terminal, click to add bends and select the destination terminal. Symbols without terminals cannot be wired. |
| Wiring in 3D | A connection needs a schematic association and mapped physical terminal locations on both parts. Placing two components on a rail does not connect them. |
| Circuit simulation | Studio cannot energize the assembled cabinet, simulate relay or breaker operation, or check a complete circuit. The sizing lesson and developer examples are separate calculations. |

## Install in Chrome

Open the product site online in desktop Chrome. Select the install icon in the address bar or use **Save and share → Install page as app**. Choose **Open as window** if offered. Allow the initial download to finish, close the app and reopen it online before relying on offline access.

The installed app opens Studio. The editor and its bundled resources can run offline after setup. Videos may require a connection. To pick up an update, save your work, close all PanelMaster tabs and app windows, then reopen online. If an older shortcut still fails, open Studio in the browser and reinstall from the product site. Keep a backup of your ZIP before removing an installation.

## Saving and privacy

Project saves are local downloads. Check the browser's Downloads list for the file. Anyone with access to that folder can open it. On a shared computer, use a private operating-system account and store the ZIP in a protected folder. The offline cache contains public application files. The app remembers language and theme preferences and does not persist Studio search text.

## Release scope

This is a **development preview**. Account, trial and AI services are disabled. The main interface supports English, German, Yorùbá and Nigerian Pidgin. Some native properties remain in English. A drawing or wiring preview does not certify electrical safety, standards compliance or manufacturing readiness. See [model limits](docs/MODEL_LIMITS.md) and [tested capabilities](PROJECT_STATUS.md).

## Developer checks

Run the independent engineering reference with Python 3.11 or later from the repository root.

```sh
python -m pip install -e .
python -m unittest discover -s tests -v
python -m backend --contact NC
python -m backend --contact NO
python -m backend --format bom
```

The NC example passes. The NO example intentionally exits with code 1 and identifies the inverted input that prevents failover. The BOM command exports CSV. These examples use synthetic data.

For the browser build, follow the [validation workflow](.github/workflows/validate.yml). With the packaged site served at `http://127.0.0.1:4538/`, Playwright installed and desktop Chromium available on Linux, run `node tests/installed_studio.cjs` to check installation, standalone reopening, offline cabinet creation and search privacy in an isolated profile.

This repository contains its own application, build inputs and tests. The native engine and bundled assets retain their licenses and [source records](docs/PROVENANCE.json). No other HB product is required to build or run Studio.
