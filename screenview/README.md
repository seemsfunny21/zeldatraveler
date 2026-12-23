# Screenview — Zelda Traveler visual audit

This directory stores repeatable screenshots of the application's visible screens.

## Layout

- `mobile/` — phone-sized viewport captures, grouped by Chronicle, Map, Inventory, Missions, Settings, Popups, Battles and Overview.
- `desktop/` — desktop viewport captures with the same grouping.
- `mobile/` and `desktop/` — populated directly with the generated screenshots, grouped by screen category. The generated images are published to the dedicated `screenview` branch and also attached to the workflow run as an artifact.
- `manifest.json` — index of every captured screenshot, viewport and any browser page errors.
- `README.md` — scope and operating notes.

The audit uses a mocked test player and local browser storage. It does not connect to a real account and deliberately avoids reset, purchase, import/export, Health Connect permission, logout, and battle actions. It captures the five primary tabs, their scroll positions, all visible Settings submenus, Guide category filters, and item-detail overlays exposed by the UI.

A browser viewport is not a physical Android device. The mobile screenshots are responsive browser captures; final device-only behavior (Android WebView, Health Connect and native keyboard) still requires a real phone.

To run: GitHub Actions → **Zelda Traveler validation** → **Run workflow** → enable **Run the full Screenview visual audit**.
