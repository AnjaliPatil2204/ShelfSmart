import { DatabaseSync } from "node:sqlite";

export class ShopError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

// Money is integer paise.
export function openDb(path: string) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY, name TEXT NOT NULL,
      price INTEGER NOT NULL CHECK(price >= 0), stock INTEGER NOT NULL CHECK(stock >= 0));
    CREATE TABLE IF NOT EXISTS bills(id INTEGER PRIMARY KEY, total INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS bill_lines(bill_id INTEGER NOT NULL REFERENCES bills(id),
      item_id INTEGER NOT NULL REFERENCES items(id), qty INTEGER NOT NULL, price INTEGER NOT NULL);
  `);
  return db;
}

const isCount = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;
export const listItems = (db: DatabaseSync) => db.prepare("SELECT * FROM items ORDER BY name").all();

export function saveItem(db: DatabaseSync, input: any, id?: number) {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const { price, stock } = input ?? {};
  if (!name || !isCount(price) || !isCount(stock))
    throw new ShopError("Enter a name, a price of 0 or more, and a whole-number stock of 0 or more.");
  if (id === undefined) {
    const r = db.prepare("INSERT INTO items(name,price,stock) VALUES(?,?,?)").run(name, price, stock);
    return { id: Number(r.lastInsertRowid), name, price, stock };
  }
  const r = db.prepare("UPDATE items SET name=?, price=?, stock=? WHERE id=?").run(name, price, stock, id);
  if (!r.changes) throw new ShopError("Item not found.", 404);
  return { id, name, price, stock };
}

export function createBill(db: DatabaseSync, lines: unknown) {
  if (!Array.isArray(lines) || lines.length === 0) throw new ShopError("Add at least one item.");
  // Merge repeated items so the combined quantity is checked.
  const wanted = new Map<number, number>();
  for (const l of lines) {
    if (!isCount(l?.itemId) || !isCount(l?.qty) || l.qty === 0)
      throw new ShopError("Each line needs an item and a quantity of 1 or more.");
    wanted.set(l.itemId, (wanted.get(l.itemId) ?? 0) + l.qty);
  }
  // One transaction: every line is applied or none is.
  db.exec("BEGIN IMMEDIATE");
  try {
    const billId = Number(db.prepare("INSERT INTO bills(total) VALUES(0)").run().lastInsertRowid);
    let total = 0;
    for (const [itemId, qty] of wanted) {
      const item = db.prepare("SELECT name, price, stock FROM items WHERE id=?").get(itemId) as any;
      if (!item) throw new ShopError("Item not found.", 404);
      const r = db.prepare("UPDATE items SET stock=stock-? WHERE id=? AND stock>=?").run(qty, itemId, qty);
      if (!r.changes)
        throw new ShopError(`Not enough stock for ${item.name}: ${item.stock} left, ${qty} requested.`, 409);
      db.prepare("INSERT INTO bill_lines VALUES(?,?,?,?)").run(billId, itemId, qty, item.price);
      total += item.price * qty;
    }
    db.prepare("UPDATE bills SET total=? WHERE id=?").run(total, billId);
    db.exec("COMMIT");
    return { id: billId, total };
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

// Stored in UTC; "today" is the India day.
export function todaySummary(db: DatabaseSync, now = new Date()) {
  const { total } = db.prepare(`SELECT COALESCE(SUM(total),0) AS total FROM bills
    WHERE date(created_at,'+330 minutes') = date(?,'+330 minutes')`).get(now.toISOString()) as any;
  return { total: total as number, lowStock: db.prepare("SELECT * FROM items ORDER BY stock, name LIMIT 5").all() };
}
