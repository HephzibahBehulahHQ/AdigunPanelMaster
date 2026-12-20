# AdigunPanelMaster

[Open Studio](https://adigunpanelmaster.hephzibahbehulah.com/#studio) · [Product site](https://adigunpanelmaster.hephzibahbehulah.com/) · [Release status](PROJECT_STATUS.md)

AdigunPanelMaster is a browser-based electrical cabinet editor from HB Elektroniker. Design a cabinet, place parts on rails or doors, and inspect the assembly in 3D. The Studio uses the native PanelMaster CAD engine compiled to WebAssembly.

## Account verification

The [opt-in account test](https://adigunpanelmaster.hephzibahbehulah.com/account-preview.html#studio) uses real email and storage. Use test addresses and a sample project. [Verification instructions](docs/PANEL_ACCOUNT_VERIFICATION.md) cover saving, reopening and switching accounts. Real two-address checks remain pending. The main Studio retains its file workflow.

## Start a cabinet

1. Open **Studio → New project**. Pick a cabinet and set its dimensions in millimetres.
2. Choose the starter parts and insert the cabinet. Use the bottom **Components** button for wiring. For other native CAD tools and door faces, choose **Native CAD library**. In live 3D the bottom button opens that library directly. Switch between the interior and door views to check placement.
3. Select a part to edit its properties. Use **Fit** to bring the cabinet back into view after zooming.
4. Save the project as a ZIP. Keep the ZIP intact. Use **Open saved ZIP** to reopen it, including on another computer.

## Try a working 24 V control circuit

1. In a fresh Studio, choose **Cabinets & parts → Insert wired cabinet** for the editable 800 × 1200 mm example. To start from scratch, select one of ten presets across six cabinet styles, set dimensions and starter options, then choose **Insert cabinet**. In an existing 2D project click **Components** on the bottom bar.
2. Select **Run**, press **Start** and release it. The relay holds itself on through its auxiliary contact, keeping the pilot lamp lit. Press **Stop** to interrupt the coil or open the two-pole breaker. Closing the breaker alone does not restart the circuit.
3. Choose **End** to edit. Click a device to see terminal labels. Click two cyan terminals to connect them. The editor recalculates a right-angle path around supported part footprints and prefers duct centre lines. Check any unrouted connections. Use the wheel to zoom, or use **+**, **−** and **Fit**.
4. Choose a wire on the drawing or in **Connections**. Edit colour and conductor area and choose **Apply**. The arrows undo and redo wiring changes. Select a rail and add a supported device, or drag a device near a rail to mount it.
5. Choose **ZIP ↓**. Reopen the ZIP in a fresh Studio, then reopen the 24 V view. Simulation restarts unpowered. The circuit is stored alongside the native CAD files and uses the same part IDs. Older editors may reject ZIPs containing circuit data.

## Try single-phase and three-phase AC

1. Open **Cabinets & parts** in an empty Studio. Set the top-left mode to **3φ AC** before choosing **Insert wired cabinet**. This creates a 400 V line-to-line, 50 Hz example with a holding relay and three independently switched phase-to-neutral lamps. For the simpler example, choose **1φ AC** for 230 V line-to-neutral. Changing mode on an existing design preserves its wiring. Disconnect L2 and L3 before returning to fewer phases.
2. Select **Run → Start**. Read active power (W), reactive power (var), power factor and RMS phase and neutral currents in Properties. Open a one-pole breaker to disconnect one branch. Press **Stop** to release the holding relay. Probe L2 and L3 for 400 V, or any phase and N for approximately 231 V.
3. Choose **End** to edit supply voltage and frequency. Select a relay, pilot lamp or controller. The AC exercise represents each as a series load. Edit resistance (Ω), inductance (mH), capacitance (µF, zero omits the capacitor) and relay pickup (V min). Click **Apply**. ZIP saving includes the source and per-device model settings. The 24 V DC exercise keeps its original switching model.
4. The example impedances are editable teaching values. The controller represents its input load only. The meter is an ideal differential voltmeter. A wired DC LED blocks AC operation. A dash means an undefined reading. Orange identifies a node above neutral potential in the model, including nodes with no load current.

### Motor, overload and fault study

Create a fresh **3φ AC → Insert wired cabinet** project. In **Properties → Motor & fault study**, U, V and W are the external motor leads on three distinct terminal blocks. The starter connects them after three load relays. For your own cabinet choose three outputs and the NC stop input for overload dropout. Use **Apply**. The motor is outside the enclosure and its leads are marked on the terminal strip.

- Select **Run → Start** and advance by **+0.1 s**, **+1 s** or **+10 s**. The clock moves only on these steps. The example reaches roughly 1,476 rpm after one second at 400 V and 50 Hz. Swap two leads to reverse rotation.
- Select **Lock shaft** and advance ten seconds. An overload opens the simulated motor branch and the assigned normally closed contact. Unlock the shaft, remove the feed and advance time until the heat indicator is below 50%. Reset and press Start again. Ending simulation starts a fresh cold test next time.
- For prospective AC fault current, enter the **total loop** resistance R and reactance X in ohms, including source and all path impedances. Run and probe two distinct supply-connected nodes. The estimate is the open-circuit RMS voltage difference divided by √(R² + X²). The sample 400 V and 0.08 + j0.04 Ω give 4.472 kA. Change R and X for the actual loop. The editor does not infer impedance from route length. Zero impedance, floating probes and unsupported paths give a dash.
- Enter a manufacturer, model and data sheet reference with the actual parameters for a motor or AC load. Named relay, lamp and controller models can be copied to another device of the same kind in the project. Apply and save the ZIP. A user-entered reference is not manufacturer validation. The 766 WAGO records include 715 with ratings and 51 without ratings. Source dimensions and ratings do not verify terminal positions, protection or suitability.

**Motor assumptions.** The balanced induction equivalent uses per-phase star values, a magnetizing branch parallel to the slip-dependent series branch, and electromagnetic torque from air-gap power. Inputs are pole count p, stator and referred rotor resistance, leakage and magnetizing inductance, inertia J, opposing load torque T, rated current In and thermal time constant τ. Viscous friction is 0.002 N·m·s/rad. Mechanical integration uses steps of at most 1 ms. The illustrative thermal state approaches (I/In)² with time constant τ, trips at 1.44 and permits reset below 0.72. This is not a vendor trip curve. The motor requires a conductive path to all three distinct supply phases. Losing one phase removes modeled drive torque and permits coasting. Single-phasing currents, saturation, field transients and starting voltage sag are outside this model.

**Model limits.** The AC solver uses one ideal sinusoidal source, complex RMS node voltages, ideal wires, ideal switch contacts and a maximum of 128 unknown nodes. It detects shorts between source nodes and non-settling relay states. It excludes electromagnetic transients, network-wide short-circuit studies, certified protection curves, protective device coordination, nonlinear loads and ground-fault analysis. Device ratings, contact assignments and insulation requirements must be independently checked before any physical build. The rendered device faces are original illustrations made with `scripts/render_control_faces.py`. They represent the model type and do not identify a certified manufacturer part.

### Open-door view and catalogue checks

In **Cabinets & parts → Insert wired cabinet**, toggle **Angled door** to switch between the rendered 800 × 1200 mm enclosure and the flat editing view. The camera changes while the same editable parts and wires stay in the project. Other cabinet sizes use the flat view. The door, enclosure and part faces are original illustrations. Open **Components → Check dimensions** before adding a terminal, or select a placed terminal in Properties.

The [local evidence snapshot](frontend/bridge/wago-evidence.json) compares each exact order code against WAGO's public product metadata, for example [2000-1209](https://www.wago.com/global/p/2000-1209). Of 766 records, 762 have a matching SKU and distinct GTIN. Four have no current match. Of the 762, 555 lack a comparable dimension triple in the extracted text. All 207 comparable widths and heights agree. One depth agrees and 206 differ. Check the mounting datum and the applicable drawing before relying on any clearance. The original CAD values remain unchanged.

Run `python scripts/check_wago_sources.py` for a new comparison with an empty local cache in `.work/wago92`. Review changes against the source records and run `node tests/control-circuit.cjs`. Studio uses only bundled data. Identity and dimensional comparisons do not verify pin numbering, device behaviour, protective operation or installation suitability.

### Terminal blocks and measurements

Use the **Properties** device list to reach a narrow part at any zoom. Pick its numbered terminal, choose a second device and press its destination terminal. Each terminal lists its connected ends and conductor sizes. Select a cable to change its endpoints, colour or cross-section. Click empty canvas to cancel a pending connection. In **Run**, the same buttons act as meter probes.

For a reproducible check, wire terminal 1 of a 2000-1209 to DC supply +. Run the circuit and measure terminal 2 against supply 0. Expect 24 V. Disconnect the wire and the isolated block has no defined voltage. The wired starter uses 2106-1201 feed-throughs for its lamp and motor paths. Dimensions come from the catalogue. The continuity model uses the saved clamp groupings.

Search by WAGO order code or finish, choose a record, and click **+ WAGO**. Select a rail first for rail placement. The 766 local records are terminal-block variants. The exercise groups numbered clamps by catalogue topology, numbering consecutive clamps on each isolated level. Click a block to access even closely spaced terminals from Properties. Edit X and Y in millimetres and choose **Move**. In **Run**, select two terminals to measure their signed DC or RMS AC voltage difference. A dash means the voltage is undetermined.

**Engineering scope.** The 24 V DC mode is an ideal, single-source switching exercise. It propagates positive and return continuity, evaluates relay contacts, and flags direct shorts. It does not calculate current, overload trips, component ratings or protection coordination. Terminal labels describe the exercise, not manufacturer pinouts. Colours and areas are drawing attributes. Routes are 2D suggestions without bend radius, duct fill, service loops or clearance certification. The example uses some spare devices. Its control graph is independent of the existing schematic and 3D mapping tools.

## Components and wiring

If the component cards are grey, insert a cabinet or reopen a project first. In **Place a component**, search by name or filter **All parts** by category. Choose a part to place it, drag it into position and double-click for properties. Try the 2-pole breaker, relay, selector or panel controller. Scroll within the list for more parts, including DIN rails and terminal blocks.

| Task | Current capability |
| --- | --- |
| Cabinet layout | Some entries have a front profile only. A 3D body represents physical geometry and does not imply an electrical model. |
| Schematic wiring | In the schematic, choose **Wire**, pick a source terminal, click to add bends and select the destination terminal. Symbols without terminals cannot be wired. |
| Wiring in 3D | A connection needs a schematic association and mapped physical terminal locations on both parts. Placing two components on a rail does not connect them. |
| Circuit simulation | The Components view supports ideal 24 V control logic and sinusoidal AC calculations for the devices described above. The schematic, general 3D models and separate sizing lesson do not run a full electrical circuit simulation. |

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
