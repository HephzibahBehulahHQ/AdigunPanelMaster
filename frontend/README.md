# Product frontend

The locally owned HB landing and fixed Studio shell are implemented here. Serve the repository root with `python -m http.server 8765 --bind 127.0.0.1`, then visit `/frontend/`. The public package uses the root route `/#studio`.

The landing sizing lesson computes the documented balanced three-phase steady-load formula and discrete candidate rating. The four shell languages and light/dark preferences persist locally. Account, Trial and BOT dropdowns are present; their backend actions are deliberately disabled. Search is pending.

Compile actual native CAD with `python scripts/build_native.py --fetch-sdk --platform web` in a provisioned Emscripten environment. Generated native assets are not committed. The explicit derivative main adapter schedules the original frame body with Emscripten, resolves local resources and suppresses the upstream startup mark. Original vendor sources remain unchanged. The C bridge loads a real native cabinet example and exports measured native geometry in millimetres. This geometry JSON is not a native assembly save format or a vendor manufacturing BOM.

Run `node tests/browser.cjs` with Playwright available for shell checks. Set PANELMASTER_EXPECT_NATIVE=1 to require native startup, example geometry and an actual browser download. `scripts/package_site.py` packages a hash-checked candidate; it does not publish. No complete Studio, full translation, service, format-roundtrip or release acceptance is implied by these foundations.
