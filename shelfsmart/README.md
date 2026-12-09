# ShelfSmart
Billing and stock app for one shop. React + TypeScript, Express, SQLite.

## Run (needs Node 22.13 or newer)
    git clone <your-repo-url> shelfsmart
    cd shelfsmart
    npm install
    npm start

Open http://localhost:3000. Tests: `npm test`.

## The stock rule
`createBill` in `server/shop.ts` runs in one SQLite transaction. Each stock update only succeeds if enough stock remains; any failure rolls back the bill, its lines and all stock changes.

## Decisions and limits
- Money is stored as integer paise.
- Bill lines keep the price at the time of sale.
- "Today" is the India (IST) calendar day.
- No login, item deletion or bill history.
- Editing an item sets stock to the typed value, so a sale made while the form is open can be overwritten.
- SQLite support is Node's built-in `node:sqlite`, which may print an experimental warning.
