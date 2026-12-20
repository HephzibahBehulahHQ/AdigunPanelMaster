# PanelMaster opt-in account verification

Only the PanelMaster account namespace is in scope. The existing six private tables and v2 function predate this change. The historical DRAFT migration is a reference. Never reapply it to the existing database. The additive workspace migration adds private profiles and binary ZIP projects behind an active product ticket. The staging function uses the same PanelMaster namespace and existing provider configuration as v2, so testing creates real product accounts and records. Use dedicated test addresses. The staging function uses a separate function suffix and an explicit browser-origin allowlist. It accepts the product origin and http://127.0.0.1:4877. A personal Cloud preview also requires registering the exact authenticated HTTPS origin with the staging function. Production origin checks remain unchanged. The default Studio keeps its file workflow.

## Owner email rehearsal

Once published, use the [PanelMaster account test](https://adigunpanelmaster.hephzibahbehulah.com/account-preview.html#studio) in both tabs. The dialog opens automatically. This unlisted page is publicly reachable and uses the real email service. Use two dedicated test addresses and a disposable project. The installed app and normal Studio do not load this test. For a local rehearsal, use [loopback sign-in](http://127.0.0.1:4877/?account#studio) in both tabs instead.

To restart the static preview, run `python scripts/panel_account_preview.py` from this branch. It serves only local app assets on the loopback address and does not receive or log account submissions. The browser sends account requests directly to the staging function over HTTPS. Do not send anyone passwords or email codes.

1. Choose **Create account** and register using address A and a password of at least 12 characters. Verify using your registration email code. Confirm the form returns to sign-in. Re-enter the credentials and use the fresh sign-in code. Provider cooldowns may delay the second email.
2. Update the display name and picture. Insert a wired cabinet. Save it under a name to **This browser**, **Device file** and **Private cloud**. Check destination-specific confirmations. A plain download request is unconfirmed until the file is checked on disk. Reopen each copy and check the cabinet, parts, wire endpoints and dimensions. Rename the browser and cloud copies and reopen both.
3. Open another tab in the same rehearsal browser and sign into A. Sign out from the first tab. Check both tabs have cleared their native drawing and account data. Register and sign into B and confirm there is no A project, recent item, drawing, recovery content or avatar. Sign out and check A can still reopen its own files. Files explicitly saved on the computer remain available to that computer's users.
4. Reset the password with a new code. Sign back in with the updated password and a fresh sign-in code. Confirm profile and projects persist. Record only pass/fail, build revision and non-sensitive errors.

## Optional personal Cloud preview

The Cloud runtime can start the static launcher using the restart-on-wake helper and `scripts/panel_account_preview.py --cloud`. The app serves only the published file manifest and five account assets. It rejects any host other than the local address and one explicitly configured preview host. The server receives no account submissions. Configure the environment's personal HTTP preview on port 4877, then use its exact hostname as `CODEX_PREVIEW_HOST` and register its HTTPS origin on the staging function before opening `/?account#studio`. Never use a wildcard or save a personal hostname in project files.

## Automated checks

- `node --test tests/product-account-*.mjs` runs the transport and provider contract tests.
- `node tests/panel-workspace-postgres.mjs` uses an isolated PostgreSQL instance with `@electric-sql/pglite@0.6.3`. Install that package into an isolated test directory with the script and run from the project root. Fixtures create their own empty auth tables. Never run fixture SQL against hosted databases.
- Start `python -m http.server 4876 --bind 127.0.0.1` from the checkout, then run `node tests/panel-account-browser.cjs` with Playwright and Chromium installed. This drives the actual compiled native editor with simulated email and remote storage.
- `node scripts/preview_panel_accounts.cjs --check` checks the running static server and read-only staging guest status in a separate headless browser, without starting a lease or sending an email.

## Release boundary

The normal frontend-only receipt cannot authorize account activation. Keep this PR in draft until real two-account evidence is recorded, the owner-scoped release review is complete and all required checks pass. Use the existing publisher only after promoting the reviewed server code, updating service declarations and verifying the enabled package. Preserve public lessons. Browser archives are encrypted with an account-specific key available after verified sign-in. Coordinate any server account-secret rotation with a vault migration. Only projects supported by the native ZIP exporter can be saved. Cloud archives must fit the native ZIP and provider limits. The client verifies stored bytes before reporting success.
