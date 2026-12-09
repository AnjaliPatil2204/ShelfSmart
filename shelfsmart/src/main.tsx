import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

type Item = { id: number; name: string; price: number; stock: number };
const rupees = (paise: number) => "₹" + (paise / 100).toFixed(2);
async function api(url: string, method = "GET", body?: unknown) {
  const res = await fetch("/api" + url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
const blank = { id: 0, name: "", price: "", stock: "" };

function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [summary, setSummary] = useState<{ total: number; lowStock: Item[] }>({ total: 0, lowStock: [] });
  const [form, setForm] = useState(blank);
  const [cart, setCart] = useState<Record<number, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"Billing" | "Inventory" | "Today">("Billing");
  const [search, setSearch] = useState("");
  const load = async () => { setItems(await api("/items")); setSummary(await api("/summary")); };
  useEffect(() => { load().catch(e => setMessage(e.message)); }, []);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    try { setMessage(await action()); } catch (e) { setMessage((e as Error).message); }
    await load().catch(() => {});
    setBusy(false);
  }
  const saveItem = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const body = { name: form.name, price: Math.round(Number(form.price) * 100), stock: Number(form.stock) };
      await api(form.id ? `/items/${form.id}` : "/items", form.id ? "PUT" : "POST", body);
      setForm(blank);
      return "Item saved.";
    });
  };
  const lines = items.filter(i => Number(cart[i.id])).map(i => ({ itemId: i.id, qty: Number(cart[i.id]), price: i.price }));
  const saveBill = () => run(async () => {
    const bill = await api("/bills", "POST", { lines });
    setCart({});
    return `Bill ${bill.id} saved: ${rupees(bill.total)}.`;
  });
  const field = (key: "name" | "price" | "stock", label: string, type: string, step?: string) => (
    <label>{label}<input required type={type} step={step} min="0" value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>
  );

  const shown = items.filter(i => i.name.toLowerCase().includes(search.trim().toLowerCase()));
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const badge = (n: number) => <span className={"badge " + (n === 0 ? "out" : n <= 5 ? "low" : "")}>{n === 0 ? "Out of stock" : `${n} in stock`}</span>;

  return (
    <>
      <header>
        <h1>ShelfSmart</h1>
        <nav>{(["Billing", "Inventory", "Today"] as const).map(t => (
          <button key={t} aria-current={tab === t ? "page" : undefined} onClick={() => { setTab(t); setMessage(""); }}>{t}</button>
        ))}</nav>
      </header>
      <main>
        <p role="status">{message}</p>
        {tab !== "Today" && <input className="search" type="search" aria-label="Search items" placeholder="Search items" value={search} onChange={e => setSearch(e.target.value)} />}

        {tab === "Billing" && <div className="split">
          <section>
            <h2>Items</h2>
            {shown.map(i => (
              <div className="row" key={i.id}>
                <div><strong>{i.name}</strong><small>{rupees(i.price)}</small></div>
                {badge(i.stock)}
                <input aria-label={`Quantity of ${i.name}`} type="number" min="0" step="1" placeholder="Qty" value={cart[i.id] ?? ""} onChange={e => setCart({ ...cart, [i.id]: e.target.value })} />
              </div>
            ))}
            {!shown.length && <p>{items.length ? "No items match your search." : "No items yet. Add one in Inventory."}</p>}
          </section>
          <section className="receipt">
            <h2>Current bill</h2>
            {items.filter(i => Number(cart[i.id])).map(i => (
              <div className="row" key={i.id}>
                <div><strong>{i.name}</strong><small>{cart[i.id]} × {rupees(i.price)}</small>
                  {Number(cart[i.id]) > i.stock && <small className="warn">Only {i.stock} in stock</small>}</div>
                <span>{rupees(i.price * Number(cart[i.id]))}</span>
                <button aria-label={`Remove ${i.name}`} onClick={() => setCart({ ...cart, [i.id]: "" })}>Remove</button>
              </div>
            ))}
            {!lines.length && <p>Enter a quantity to start a bill.</p>}
            <div className="total"><span>Total</span><strong>{rupees(total)}</strong></div>
            <button className="primary" disabled={busy || !lines.length} onClick={saveBill}>Save bill</button>
          </section>
        </div>}

        {tab === "Inventory" && <div className="split">
          <section>
            <h2>Inventory</h2>
            {shown.map(i => (
              <div className="row" key={i.id}>
                <div><strong>{i.name}</strong><small>{rupees(i.price)}</small></div>
                {badge(i.stock)}
                <button onClick={() => setForm({ id: i.id, name: i.name, price: String(i.price / 100), stock: String(i.stock) })}>Edit</button>
              </div>
            ))}
            {!shown.length && <p>No items to show.</p>}
          </section>
          <section>
            <h2>{form.id ? "Edit item" : "Add item"}</h2>
            <form onSubmit={saveItem}>
              {field("name", "Name", "text")}
              {field("price", "Price (₹)", "number", "0.01")}
              {field("stock", "Stock", "number", "1")}
              <button className="primary" disabled={busy}>Save item</button>
              {form.id > 0 && <button type="button" onClick={() => setForm(blank)}>Cancel</button>}
            </form>
          </section>
        </div>}

        {tab === "Today" && <div className="split">
          <section>
            <h2>Sales today</h2>
            <p className="big">{rupees(summary.total)}</p>
          </section>
          <section>
            <h2>Lowest stock</h2>
            {summary.lowStock.map(i => <div className="row" key={i.id}><strong>{i.name}</strong>{badge(i.stock)}</div>)}
            {!summary.lowStock.length && <p>No items yet.</p>}
          </section>
        </div>}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
