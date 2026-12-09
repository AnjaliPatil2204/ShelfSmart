import express, { type ErrorRequestHandler } from "express";
import { openDb, listItems, saveItem, createBill, todaySummary, ShopError } from "./shop.ts";

const db = openDb("shop.db");
const app = express();
app.use(express.json());
app.get("/api/items", (_q, res) => { res.json(listItems(db)); });
app.post("/api/items", (req, res) => { res.status(201).json(saveItem(db, req.body)); });
app.put("/api/items/:id", (req, res) => { res.json(saveItem(db, req.body, Number(req.params.id))); });
app.post("/api/bills", (req, res) => { res.status(201).json(createBill(db, req.body?.lines)); });
app.get("/api/summary", (_q, res) => { res.json(todaySummary(db)); });
app.use(express.static("dist"));
const onError: ErrorRequestHandler = (err, _q, res, _next) => {
  const status = err instanceof ShopError ? err.status : err.status ?? 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? "Something went wrong." : err.message });
};
app.use(onError);
app.listen(3000, () => console.log("ShelfSmart on http://localhost:3000"));
