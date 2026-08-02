# Pink Paws Market

Pink Paws Market is a responsive buy-and-sell manager made specifically for Roblox Adopt Me sellers. It tracks inventory, pet traits, eggs and collectibles, listings, sales, trades, buyers, sources, profit, and proof screenshots in one soft pink workspace.

## Included workflows

- Dashboard with listings, inventory value, profit, recent deals, reminders, and category activity
- Card and table inventory views with category, rarity, status, and pet-trait filters
- Category-aware Add Item / Edit Item form with pet-only, egg-only, and general-item fields
- Sales and trade recording with buyer history, profit calculation, payment/trade notes, and proof uploads
- Buyer, source, analytics, report, and business-settings views
- CSV reports plus full JSON backup/import
- Desktop sidebar, mobile drawer, and mobile bottom navigation
- Accessible focus states and reduced-motion support

## Data and uploads

On OpenAI Sites, structured workspace data uses D1 (`DB`) and proof files use R2 (`PROOFS`). The table initializer is idempotent and the checked-in Drizzle migration is in `drizzle/0000_spooky_rocket_raccoon.sql`.

For a standard Node host such as Render, the same API automatically falls back to `.data/` file storage. Set `DATA_DIR` to a persistent mounted path when the host provides one. Without a persistent disk, Render keeps the app fully functional but its local files can reset when the service is replaced or redeployed. JSON backup/export remains available from Settings.

## Local development

Requirements: Node.js 22.13 or newer.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. The first visit seeds realistic sample data so every view can be evaluated immediately.

## Validation

```bash
npm test
npm run lint
npx tsc --noEmit
```

## Render

`render.yaml` contains the build command, start command, Node version, and `/api/health` health check. Render supplies `PORT`, which the production server reads automatically.

For persistent data on Render, add a persistent disk and set `DATA_DIR` to its mount path. This is optional for previews and not required for the service to start.

