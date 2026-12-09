import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb, saveItem, createBill, listItems, todaySummary } from "../server/shop.ts";

function setup() {
  const db = openDb(":memory:");
  const soap = saveItem(db, { name: "Soap", price: 3000, stock: 10 });
  const rice = saveItem(db, { name: "Rice", price: 6000, stock: 2 });
  const stock = () => Object.fromEntries(listItems(db).map((i: any) => [i.name, i.stock]));
  const count = (t: string) => (db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as any).n;
  return { db, soap, rice, stock, count };
}
test("saving a bill reduces stock and totals correctly", () => {
  const { db, soap, rice, stock } = setup();
  assert.equal(createBill(db, [{ itemId: soap.id, qty: 3 }, { itemId: rice.id, qty: 2 }]).total, 21000);
  assert.deepEqual(stock(), { Rice: 0, Soap: 7 });
});
test("not enough stock rejects the whole bill and changes nothing", () => {
  const { db, soap, rice, stock, count } = setup();
  assert.throws(() => createBill(db, [{ itemId: soap.id, qty: 3 }, { itemId: rice.id, qty: 3 }]), /Not enough stock for Rice/);
  assert.deepEqual(stock(), { Rice: 2, Soap: 10 });
  assert.equal(count("bills"), 0);
  assert.equal(count("bill_lines"), 0);
});
test("repeated lines are checked against their combined quantity", () => {
  const { db, rice, stock } = setup();
  assert.throws(() => createBill(db, [{ itemId: rice.id, qty: 2 }, { itemId: rice.id, qty: 1 }]), /Not enough/);
  assert.equal(stock().Rice, 2);
});
test("zero, negative and fractional quantities are rejected", () => {
  const { db, soap, stock } = setup();
  for (const qty of [-1, 0, 1.5]) assert.throws(() => createBill(db, [{ itemId: soap.id, qty }]));
  assert.equal(stock().Soap, 10);
});
test("today follows the India calendar day", () => {
  const { db } = setup();
  const add = db.prepare("INSERT INTO bills(total,created_at) VALUES(?,?)");
  add.run(100, "2026-12-07 18:29:00"); // 7 Dec 23:59 IST
  add.run(200, "2026-12-07 18:31:00"); // 8 Dec 00:01 IST
  assert.equal(todaySummary(db, new Date("2026-12-08T06:00:00Z")).total, 200);
});
