"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { demoWorkspace } from "@/app/lib/demo-data";
import {
  categories,
  itemStatuses,
  rarities,
  type AppView,
  type Category,
  type InventoryItem,
  type Transaction,
  type WorkspaceData,
} from "@/app/lib/types";

const navigation: { id: AppView; label: string; icon: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: "⌂" },
  { id: "inventory", label: "Inventory", icon: "◇" },
  { id: "sales", label: "Sales / Trades", icon: "↗" },
  { id: "buyers", label: "Buyers", icon: "♡" },
  { id: "sources", label: "Sources", icon: "♧" },
  { id: "analytics", label: "Analytics", icon: "⌁" },
  { id: "reports", label: "Reports", icon: "▤" },
  { id: "settings", label: "Settings", icon: "⚙" },
];

const mobileNavigation: { id: AppView | "add"; label: string; icon: string }[] = [
  { id: "dashboard", label: "Home", icon: "⌂" },
  { id: "inventory", label: "Items", icon: "◇" },
  { id: "add", label: "Add", icon: "+" },
  { id: "sales", label: "Sales", icon: "↗" },
  { id: "analytics", label: "Insights", icon: "⌁" },
];

const categoryIcons: Record<Category, string> = {
  Pets: "🐾",
  Eggs: "🥚",
  Vehicles: "🚗",
  Strollers: "♧",
  Toys: "✦",
  "Pet Wear": "♕",
  "Gifts / Boxes": "🎁",
  "Food / Potions": "♡",
  Miscellaneous: "◇",
};

const subtypes: Record<Category, string[]> = {
  Pets: ["Regular Pet", "Event Pet", "Farm Pet", "Exotic Pet", "Neon Pet", "Mega Pet"],
  Eggs: ["Nursery Egg", "Retired Egg", "Gumball Egg", "Event Egg", "Gift Egg"],
  Vehicles: ["Personal Vehicle", "Multi-seat Vehicle", "Event Vehicle", "Limited Vehicle"],
  Strollers: ["Single Stroller", "Multi-seat Stroller", "Event Stroller", "Limited Stroller"],
  Toys: ["Interactive Toy", "Plush", "Throw Toy", "Pogo", "Event Toy"],
  "Pet Wear": ["Headwear", "Face Accessory", "Back Accessory", "Neckwear", "Shoes"],
  "Gifts / Boxes": ["Gift", "Mystery Box", "Event Box", "Vehicle Box"],
  "Food / Potions": ["Pet Potion", "Food", "Drink", "Event Consumable"],
  Miscellaneous: ["Decor", "Bundle", "Collectible", "Other"],
};

const emptyItem = (): InventoryItem => ({
  id: "",
  category: "Pets",
  subtype: "Regular Pet",
  name: "",
  rarity: "Legendary",
  quantity: 1,
  acquisitionCost: 0,
  targetPrice: 0,
  minPrice: 0,
  source: "",
  status: "In Stock",
  notes: "",
  variant: "",
  age: "Newborn",
  fly: false,
  ride: false,
  neon: false,
  mega: false,
  noPotion: false,
  favorite: false,
  limited: false,
  availability: "Available",
  proofName: "",
  proofUrl: "",
  createdAt: new Date().toISOString().slice(0, 10),
});

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function statusClass(status: string) {
  return status.toLowerCase().replaceAll(" ", "-").replace("/", "-");
}

function formatDate(value: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(`${value}T00:00:00`),
  );
}

function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function escapeCsv(value: string | number | boolean) {
  const text = String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export default function PinkPawsApp() {
  const [data, setData] = useState<WorkspaceData>(demoWorkspace);
  const [view, setView] = useState<AppView>("dashboard");
  const [itemModal, setItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [transactionModal, setTransactionModal] = useState<"Sale" | "Trade" | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [remoteReady, setRemoteReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"loading" | "saved" | "saving" | "local" | "error">("loading");
  const [toast, setToast] = useState("");
  const lastSaved = useRef("");

  useEffect(() => {
    let active = true;
    fetch("/api/workspace")
      .then(async (response) => {
        if (!response.ok) throw new Error("Workspace unavailable");
        return (await response.json()) as { data: WorkspaceData };
      })
      .then((result) => {
        if (!active) return;
        setData(result.data);
        lastSaved.current = JSON.stringify(result.data);
        setRemoteReady(true);
        setSyncStatus("saved");
      })
      .catch(() => {
        if (!active) return;
        setSyncStatus("local");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!remoteReady) return;
    const serialized = JSON.stringify(data);
    if (serialized === lastSaved.current) return;
    setSyncStatus("saving");
    const timer = window.setTimeout(() => {
      fetch("/api/workspace", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data }),
      })
        .then((response) => {
          if (!response.ok) throw new Error("Save failed");
          lastSaved.current = serialized;
          setSyncStatus("saved");
        })
        .catch(() => setSyncStatus("error"));
    }, 650);
    return () => window.clearTimeout(timer);
  }, [data, remoteReady]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const currencyMark = data.settings.currency === "PHP" ? "₱" : data.settings.currency === "USD" ? "$" : "R$";
  const money = (value: number) => `${currencyMark}${Math.round(value).toLocaleString()}`;

  const metrics = useMemo(() => {
    const activeItems = data.items.filter((item) => !["Sold", "Traded"].includes(item.status));
    return {
      inventoryCount: activeItems.reduce((sum, item) => sum + item.quantity, 0),
      activeListings: activeItems.filter((item) => item.status === "Listed").length,
      sold: data.transactions.length,
      profit: data.transactions.reduce((sum, transaction) => sum + transaction.profit, 0),
      inventoryValue: activeItems.reduce((sum, item) => sum + item.targetPrice * item.quantity, 0),
      reserved: activeItems.filter((item) => item.status === "Reserved"),
    };
  }, [data]);

  const showToast = (message: string) => setToast(message);

  const navigate = (nextView: AppView) => {
    setView(nextView);
    setMobileMenu(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openNewItem = () => {
    setEditingItem(null);
    setItemModal(true);
  };

  const saveItem = (item: InventoryItem) => {
    setData((current) => ({
      ...current,
      items: editingItem
        ? current.items.map((existing) => (existing.id === item.id ? item : existing))
        : [{ ...item, id: crypto.randomUUID() }, ...current.items],
    }));
    setItemModal(false);
    setEditingItem(null);
    showToast(editingItem ? "Item updated beautifully." : "Your new listing is ready!");
  };

  const recordTransaction = (transaction: Transaction) => {
    setData((current) => {
      const existingBuyer = current.buyers.find(
        (buyer) => `${buyer.name} ${buyer.handle}`.toLowerCase().includes(transaction.buyer.toLowerCase()),
      );
      const buyers = existingBuyer
        ? current.buyers.map((buyer) =>
            buyer.id === existingBuyer.id
              ? {
                  ...buyer,
                  totalSpent: buyer.totalSpent + transaction.price,
                  orders: buyer.orders + 1,
                  lastPurchase: transaction.date,
                  status: buyer.orders >= 1 ? "Repeat" as const : buyer.status,
                }
              : buyer,
          )
        : [
            {
              id: crypto.randomUUID(),
              name: transaction.buyer.split("/")[0].trim(),
              handle: transaction.buyer.includes("/") ? transaction.buyer.split("/")[1].trim() : "",
              totalSpent: transaction.price,
              orders: 1,
              lastPurchase: transaction.date,
              status: "New" as const,
              notes: "Added automatically from a transaction.",
            },
            ...current.buyers,
          ];
      return {
        ...current,
        transactions: [{ ...transaction, id: crypto.randomUUID() }, ...current.transactions],
        buyers,
        items: current.items.map((item) =>
          item.id === transaction.itemId
            ? { ...item, status: transaction.type === "Sale" ? "Sold" as const : "Traded" as const }
            : item,
        ),
      };
    });
    setTransactionModal(null);
    showToast(`${transaction.type} recorded with proof and profit.`);
  };

  async function uploadProof(file: File) {
    const formData = new FormData();
    formData.set("file", file);
    const response = await fetch("/api/proofs", { method: "POST", body: formData });
    if (!response.ok) {
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(result.error || "Proof upload failed.");
    }
    return (await response.json()) as { name: string; url: string };
  }

  return (
    <div className="app-shell">
      <aside className={cx("sidebar", mobileMenu && "sidebar-open")} aria-label="Main navigation">
        <div className="brand-block">
          <div className="brand-mark" aria-hidden="true"><span>♡</span></div>
          <div>
            <strong>{data.settings.businessName}</strong>
            <span>Adopt Me seller hub</span>
          </div>
          <button className="mobile-close" onClick={() => setMobileMenu(false)} aria-label="Close menu">×</button>
        </div>

        <div className="owner-card">
          <div className="avatar">{data.settings.ownerName.slice(0, 1).toUpperCase() || "A"}</div>
          <div><strong>{data.settings.ownerName || "Shop owner"}</strong><span>Dream shop owner</span></div>
          <span className="owner-sparkle">✦</span>
        </div>

        <nav className="nav-list">
          <span className="nav-label">MY MARKET</span>
          {navigation.slice(0, 5).map((item) => (
            <button key={item.id} className={cx("nav-item", view === item.id && "active")} onClick={() => navigate(item.id)}>
              <span className="nav-icon">{item.icon}</span>{item.label}
              {item.id === "inventory" && <span className="nav-count">{metrics.inventoryCount}</span>}
            </button>
          ))}
          <span className="nav-label nav-label-spaced">GROW & ORGANIZE</span>
          {navigation.slice(5).map((item) => (
            <button key={item.id} className={cx("nav-item", view === item.id && "active")} onClick={() => navigate(item.id)}>
              <span className="nav-icon">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-tip">
          <span className="tip-icon">✦</span>
          <strong>Sweet seller tip</strong>
          <p>Add a proof to every deal—it keeps your vouches tidy and builds buyer trust.</p>
        </div>
        <div className="sync-line"><span className={cx("sync-dot", syncStatus)} />{syncStatus === "saved" ? "All changes saved" : syncStatus === "saving" ? "Saving changes…" : syncStatus === "loading" ? "Opening your shop…" : syncStatus === "local" ? "Preview mode" : "Save needs attention"}</div>
      </aside>
      {mobileMenu && <button className="sidebar-overlay" aria-label="Close navigation" onClick={() => setMobileMenu(false)} />}

      <main className="main-content">
        <header className="topbar">
          <button className="menu-button" onClick={() => setMobileMenu(true)} aria-label="Open menu">☰</button>
          <button className="global-search" onClick={() => navigate("inventory")}>
            <span>⌕</span><span>Search pets, eggs, buyers…</span><kbd>⌘ K</kbd>
          </button>
          <div className="topbar-actions">
            <button className="icon-button" aria-label="Notifications">♢<span className="notification-dot" /></button>
            <button className="primary-button small" onClick={openNewItem}><span>＋</span>Add item</button>
          </div>
        </header>

        <div className="page-wrap">
          {view === "dashboard" && (
            <DashboardView
              data={data}
              money={money}
              metrics={metrics}
              onAddItem={openNewItem}
              onSale={() => setTransactionModal("Sale")}
              onTrade={() => setTransactionModal("Trade")}
              onProof={() => setTransactionModal("Sale")}
              onNavigate={navigate}
            />
          )}
          {view === "inventory" && (
            <InventoryView
              data={data}
              money={money}
              onAdd={openNewItem}
              onEdit={(item) => { setEditingItem(item); setItemModal(true); }}
              onStatus={(id, status) => {
                setData((current) => ({ ...current, items: current.items.map((item) => item.id === id ? { ...item, status } : item) }));
                showToast(`Item moved to ${status}.`);
              }}
            />
          )}
          {view === "sales" && <SalesView data={data} money={money} onRecord={setTransactionModal} />}
          {view === "buyers" && <BuyersView data={data} money={money} onRecord={() => setTransactionModal("Sale")} />}
          {view === "sources" && <SourcesView data={data} money={money} onAdd={openNewItem} />}
          {view === "analytics" && <AnalyticsView data={data} money={money} metrics={metrics} />}
          {view === "reports" && <ReportsView data={data} money={money} showToast={showToast} />}
          {view === "settings" && (
            <SettingsView
              data={data}
              setData={setData}
              showToast={showToast}
            />
          )}
        </div>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {mobileNavigation.map((item) => (
          <button
            key={item.id}
            className={cx(item.id === "add" && "mobile-add", item.id !== "add" && view === item.id && "active")}
            onClick={() => item.id === "add" ? openNewItem() : navigate(item.id)}
          >
            <span>{item.icon}</span><small>{item.label}</small>
          </button>
        ))}
      </nav>

      {itemModal && (
        <ItemFormModal
          item={editingItem || emptyItem()}
          sources={data.sources.map((source) => source.name)}
          onClose={() => { setItemModal(false); setEditingItem(null); }}
          onSave={saveItem}
          uploadProof={uploadProof}
        />
      )}
      {transactionModal && (
        <TransactionModal
          type={transactionModal}
          items={data.items}
          buyers={data.buyers.map((buyer) => `${buyer.name}${buyer.handle ? ` / ${buyer.handle}` : ""}`)}
          onClose={() => setTransactionModal(null)}
          onSave={recordTransaction}
          uploadProof={uploadProof}
          money={money}
        />
      )}
      {toast && <div className="toast" role="status"><span>♡</span>{toast}</div>}
    </div>
  );
}

type DashboardMetrics = {
  inventoryCount: number;
  activeListings: number;
  sold: number;
  profit: number;
  inventoryValue: number;
  reserved: InventoryItem[];
};

function DashboardView({
  data,
  money,
  metrics,
  onAddItem,
  onSale,
  onTrade,
  onProof,
  onNavigate,
}: {
  data: WorkspaceData;
  money: (value: number) => string;
  metrics: DashboardMetrics;
  onAddItem: () => void;
  onSale: () => void;
  onTrade: () => void;
  onProof: () => void;
  onNavigate: (view: AppView) => void;
}) {
  const categoryTotals = categories
    .map((category) => ({ category, count: data.items.filter((item) => item.category === category).reduce((sum, item) => sum + item.quantity, 0) }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const maxCategory = Math.max(...categoryTotals.map((entry) => entry.count), 1);
  const valuable = [...data.items].filter((item) => !["Sold", "Traded"].includes(item.status)).sort((a, b) => b.targetPrice - a.targetPrice).slice(0, 3);

  return (
    <>
      <section className="welcome-banner">
        <div className="welcome-copy">
          <span className="eyebrow">MONDAY, AUGUST 3</span>
          <h1>Hi {data.settings.ownerName || "lovely"}, your market is blooming <span>♡</span></h1>
          <p>Keep your pet inventory neat, your proofs safe, and every dreamy deal profitable.</p>
          <div className="welcome-actions">
            <button className="primary-button" onClick={onAddItem}>＋ Add your next listing</button>
            <button className="ghost-button" onClick={() => onNavigate("analytics")}>View this month <span>→</span></button>
          </div>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="art-orbit orbit-one">✦</div><div className="art-orbit orbit-two">♡</div>
          <div className="pet-card-art"><span>🐾</span><b>dream<br />inventory</b></div>
          <div className="profit-pill"><small>THIS MONTH</small><strong>+{money(metrics.profit)}</strong></div>
        </div>
      </section>

      <section className="stat-grid" aria-label="Business overview">
        <StatCard label="Active listings" value={String(metrics.activeListings)} note="2 getting lots of views" icon="✦" tone="pink" trend="+12%" />
        <StatCard label="Items in inventory" value={String(metrics.inventoryCount)} note={`${data.items.filter((item) => item.favorite).length} high-demand finds`} icon="◇" tone="lavender" trend="+4" />
        <StatCard label="Deals completed" value={String(metrics.sold)} note="Sales and trades together" icon="↗" tone="peach" trend="+18%" />
        <StatCard label="Total profit" value={money(metrics.profit)} note="Across recorded deals" icon="♡" tone="mint" trend="+22%" />
      </section>

      <section className="quick-actions-section">
        <div className="section-heading"><div><span className="eyebrow">QUICK ACTIONS</span><h2>What would you like to do?</h2></div></div>
        <div className="quick-grid">
          <QuickAction icon="＋" title="Add item" copy="List a new pet or collectible" onClick={onAddItem} tone="pink" />
          <QuickAction icon="↗" title="Record sale" copy="Save price, buyer, and profit" onClick={onSale} tone="lavender" />
          <QuickAction icon="⇄" title="Record trade" copy="Track both sides of a trade" onClick={onTrade} tone="peach" />
          <QuickAction icon="▣" title="Upload proof" copy="Keep screenshots with each deal" onClick={onProof} tone="mint" />
        </div>
      </section>

      <div className="dashboard-columns">
        <section className="panel recent-panel">
          <div className="panel-heading"><div><h2>Recent sales & trades</h2><p>Your latest happy handoffs</p></div><button className="text-button" onClick={() => onNavigate("sales")}>View all →</button></div>
          <div className="activity-list">
            {data.transactions.slice(0, 4).map((transaction) => (
              <div className="activity-row" key={transaction.id}>
                <div className="item-avatar small-avatar">{transaction.type === "Trade" ? "⇄" : "♡"}</div>
                <div className="activity-main"><strong>{transaction.itemName}</strong><span>{transaction.buyer} · {formatDate(transaction.date)}</span></div>
                <span className={cx("type-pill", transaction.type.toLowerCase())}>{transaction.type}</span>
                <div className="activity-money"><strong>{money(transaction.price)}</strong><span>+{money(transaction.profit)} profit</span></div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel category-panel">
          <div className="panel-heading"><div><h2>Popular categories</h2><p>What fills your shop right now</p></div><button className="icon-button mini" onClick={() => onNavigate("analytics")}>↗</button></div>
          <div className="category-bars">
            {categoryTotals.map((entry) => (
              <div className="category-bar-row" key={entry.category}>
                <span className="category-symbol">{categoryIcons[entry.category]}</span>
                <div><div className="bar-label"><strong>{entry.category}</strong><span>{entry.count}</span></div><div className="bar-track"><span style={{ width: `${(entry.count / maxCategory) * 100}%` }} /></div></div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="dashboard-columns bottom-columns">
        <section className="panel">
          <div className="panel-heading"><div><h2>Most valuable inventory</h2><p>Your sweetest high-value finds</p></div><button className="text-button" onClick={() => onNavigate("inventory")}>Open inventory →</button></div>
          <div className="valuable-grid">
            {valuable.map((item) => (
              <button className="valuable-card" key={item.id} onClick={() => onNavigate("inventory")}>
                <span className="valuable-icon">{categoryIcons[item.category]}</span>
                <span><strong>{item.name}</strong><small>{item.rarity} · {item.status}</small></span>
                <b>{money(item.targetPrice)}</b>
              </button>
            ))}
          </div>
        </section>
        <section className="panel attention-panel">
          <div className="panel-heading"><div><h2>Needs a little attention</h2><p>Gentle reminders for today</p></div><span className="attention-count">{metrics.reserved.length + 1}</span></div>
          <div className="reminder-list">
            {metrics.reserved.slice(0, 2).map((item) => <div className="reminder" key={item.id}><span>⏱</span><div><strong>Follow up on {item.name}</strong><small>Reservation is waiting for a buyer reply</small></div></div>)}
            <div className="reminder"><span>◇</span><div><strong>Ride Potion stock is moving</strong><small>Reorder when only two are left</small></div></div>
          </div>
        </section>
      </div>
    </>
  );
}

function StatCard({ label, value, note, icon, tone, trend }: { label: string; value: string; note: string; icon: string; tone: string; trend: string }) {
  return <article className="stat-card"><div className={cx("stat-icon", tone)}>{icon}</div><div className="stat-top"><span>{label}</span><span className="trend-pill">{trend}</span></div><strong>{value}</strong><p>{note}</p></article>;
}

function QuickAction({ icon, title, copy, onClick, tone }: { icon: string; title: string; copy: string; onClick: () => void; tone: string }) {
  return <button className="quick-card" onClick={onClick}><span className={cx("quick-icon", tone)}>{icon}</span><span><strong>{title}</strong><small>{copy}</small></span><b>›</b></button>;
}

function InventoryView({ data, money, onAdd, onEdit, onStatus }: { data: WorkspaceData; money: (value: number) => string; onAdd: () => void; onEdit: (item: InventoryItem) => void; onStatus: (id: string, status: InventoryItem["status"]) => void }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All categories");
  const [rarity, setRarity] = useState("All rarities");
  const [status, setStatus] = useState("Active only");
  const [feature, setFeature] = useState("Any feature");
  const [layout, setLayout] = useState<"grid" | "list">("grid");

  const filtered = useMemo(() => data.items.filter((item) => {
    if (search && !`${item.name} ${item.category} ${item.source}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (category !== "All categories" && item.category !== category) return false;
    if (rarity !== "All rarities" && item.rarity !== rarity) return false;
    if (status === "Active only" && ["Sold", "Traded"].includes(item.status)) return false;
    if (status !== "Active only" && status !== "Any status" && item.status !== status) return false;
    if (feature === "Fly" && !item.fly) return false;
    if (feature === "Ride" && !item.ride) return false;
    if (feature === "Neon" && !item.neon) return false;
    if (feature === "Mega" && !item.mega) return false;
    if (feature === "Favorites" && !item.favorite) return false;
    return true;
  }), [data.items, search, category, rarity, status, feature]);

  const clearFilters = () => { setSearch(""); setCategory("All categories"); setRarity("All rarities"); setStatus("Active only"); setFeature("Any feature"); };

  return (
    <>
      <PageHeading eyebrow="MY INVENTORY" title="Your dreamy collection" copy="Keep every pet, potion, and collectible ready for its next buyer.">
        <button className="primary-button" onClick={onAdd}>＋ Add item</button>
      </PageHeading>
      <section className="inventory-toolbar panel">
        <label className="search-field"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by item, source, or category" /></label>
        <div className="filter-row">
          <Select value={category} onChange={setCategory} options={["All categories", ...categories]} />
          <Select value={rarity} onChange={setRarity} options={["All rarities", ...rarities]} />
          <Select value={status} onChange={setStatus} options={["Active only", "Any status", ...itemStatuses]} />
          <Select value={feature} onChange={setFeature} options={["Any feature", "Fly", "Ride", "Neon", "Mega", "Favorites"]} />
          <button className="clear-button" onClick={clearFilters}>Reset</button>
        </div>
      </section>
      <div className="inventory-summary-row"><p><strong>{filtered.length}</strong> lovely items found</p><div className="layout-switch"><button className={layout === "grid" ? "active" : ""} onClick={() => setLayout("grid")} aria-label="Card view">▦</button><button className={layout === "list" ? "active" : ""} onClick={() => setLayout("list")} aria-label="List view">☷</button></div></div>

      {filtered.length === 0 ? (
        <EmptyState icon="♡" title="No little treasures here yet" copy="Try clearing a filter or add the next item to your dream inventory." action="Add an item" onClick={onAdd} />
      ) : layout === "grid" ? (
        <div className={cx("inventory-grid", data.settings.compactCards && "compact")}>{filtered.map((item) => <InventoryCard key={item.id} item={item} money={money} onEdit={onEdit} onStatus={onStatus} />)}</div>
      ) : (
        <div className="table-shell panel"><table><thead><tr><th>Item</th><th>Category</th><th>Traits</th><th>Cost</th><th>Target</th><th>Status</th><th /></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}><td><div className="table-item"><span>{categoryIcons[item.category]}</span><div><strong>{item.name}</strong><small>{item.rarity || item.subtype}</small></div></div></td><td>{item.category}</td><td><TraitList item={item} /></td><td>{money(item.acquisitionCost)}</td><td><strong>{money(item.targetPrice)}</strong></td><td><span className={cx("status-pill", statusClass(item.status))}>{item.status}</span></td><td><button className="row-action" onClick={() => onEdit(item)}>Edit</button></td></tr>)}</tbody></table></div>
      )}
    </>
  );
}

function InventoryCard({ item, money, onEdit, onStatus }: { item: InventoryItem; money: (value: number) => string; onEdit: (item: InventoryItem) => void; onStatus: (id: string, status: InventoryItem["status"]) => void }) {
  return (
    <article className="inventory-card">
      <div className={cx("inventory-visual", `category-${categories.indexOf(item.category) % 5}`)}>
        <span className="inventory-emoji">{categoryIcons[item.category]}</span>
        <span className={cx("status-pill", statusClass(item.status))}>{item.status}</span>
        {item.favorite && <span className="favorite-badge">♥</span>}
        <span className="quantity-badge">×{item.quantity}</span>
      </div>
      <div className="inventory-card-body">
        <div className="inventory-card-title"><div><span>{item.category} · {item.rarity}</span><h3>{item.name}</h3></div><button onClick={() => onEdit(item)} aria-label={`Edit ${item.name}`}>•••</button></div>
        <TraitList item={item} />
        <div className="price-pair"><div><span>Acquired</span><strong>{money(item.acquisitionCost)}</strong></div><div><span>Target price</span><strong>{money(item.targetPrice)}</strong></div></div>
        <div className="profit-preview"><span>Potential profit</span><strong>+{money((item.targetPrice - item.acquisitionCost) * item.quantity)}</strong></div>
        <div className="card-footer"><span>From {item.source || "your collection"}</span><select aria-label={`Change status for ${item.name}`} value={item.status} onChange={(event) => onStatus(item.id, event.target.value as InventoryItem["status"])}>{itemStatuses.map((option) => <option key={option}>{option}</option>)}</select></div>
      </div>
    </article>
  );
}

function TraitList({ item }: { item: InventoryItem }) {
  const traits = item.category === "Pets"
    ? [item.fly && "F", item.ride && "R", item.neon && "Neon", item.mega && "Mega", item.noPotion && "No Potion", item.age].filter(Boolean) as string[]
    : [item.variant, item.limited && "Limited", item.availability].filter(Boolean) as string[];
  return <div className="trait-list">{traits.slice(0, 4).map((trait) => <span key={trait}>{trait}</span>)}{traits.length === 0 && <span className="muted-trait">{item.subtype}</span>}</div>;
}

function SalesView({ data, money, onRecord }: { data: WorkspaceData; money: (value: number) => string; onRecord: (type: "Sale" | "Trade") => void }) {
  const [filter, setFilter] = useState<"All" | "Sale" | "Trade">("All");
  const shown = filter === "All" ? data.transactions : data.transactions.filter((transaction) => transaction.type === filter);
  const revenue = data.transactions.reduce((sum, transaction) => sum + transaction.price, 0);
  const profit = data.transactions.reduce((sum, transaction) => sum + transaction.profit, 0);
  const margin = revenue ? Math.round((profit / revenue) * 100) : 0;

  return <>
    <PageHeading eyebrow="SALES & TRADES" title="Every happy handoff, together" copy="Track completed deals, profit, payment notes, and proof screenshots."><button className="ghost-button" onClick={() => onRecord("Trade")}>⇄ Record trade</button><button className="primary-button" onClick={() => onRecord("Sale")}>＋ Record sale</button></PageHeading>
    <section className="mini-stat-grid"><MiniStat label="Total revenue" value={money(revenue)} note={`${data.transactions.length} completed deals`} /><MiniStat label="Net profit" value={money(profit)} note={`${margin}% average margin`} /><MiniStat label="Average order" value={money(revenue / Math.max(data.transactions.length, 1))} note="Across sales and trades" /><MiniStat label="Proofs saved" value={String(data.transactions.filter((transaction) => transaction.proofName).length)} note="Vouches & screenshots" /></section>
    <section className="panel transaction-panel">
      <div className="panel-heading"><div><h2>Transaction history</h2><p>A clear record of your marketplace wins</p></div><div className="pill-tabs">{(["All", "Sale", "Trade"] as const).map((type) => <button key={type} className={filter === type ? "active" : ""} onClick={() => setFilter(type)}>{type}{type === "All" ? " deals" : "s"}</button>)}</div></div>
      <div className="transaction-list">{shown.map((transaction) => <article className="transaction-row" key={transaction.id}><div className={cx("transaction-mark", transaction.type.toLowerCase())}>{transaction.type === "Sale" ? "↗" : "⇄"}</div><div className="transaction-item"><strong>{transaction.itemName}</strong><span>{transaction.buyer}</span></div><div className="transaction-detail"><span>Date</span><strong>{formatDate(transaction.date)}</strong></div><div className="transaction-detail"><span>Method</span><strong>{transaction.method}</strong></div><div className="transaction-detail proof-detail"><span>Proof</span><strong>{transaction.proofName ? "Saved ✓" : "Not added"}</strong></div><div className="transaction-total"><strong>{money(transaction.price)}</strong><span>+{money(transaction.profit)} profit</span></div></article>)}</div>
    </section>
  </>;
}

function BuyersView({ data, money, onRecord }: { data: WorkspaceData; money: (value: number) => string; onRecord: () => void }) {
  const [search, setSearch] = useState("");
  const shown = data.buyers.filter((buyer) => `${buyer.name} ${buyer.handle}`.toLowerCase().includes(search.toLowerCase()));
  return <>
    <PageHeading eyebrow="CUSTOMERS & BUYERS" title="Your lovely buyer circle" copy="Remember repeat buyers, wishlists, notes, and every transaction together."><button className="primary-button" onClick={onRecord}>＋ Record buyer sale</button></PageHeading>
    <section className="panel simple-toolbar"><label className="search-field"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search buyers or Roblox handles" /></label><span>{shown.length} buyers</span></section>
    <div className="people-grid">{shown.map((buyer, index) => {
      const transactions = data.transactions.filter((transaction) => transaction.buyer.toLowerCase().includes(buyer.name.toLowerCase()));
      return <article className="person-card" key={buyer.id}><div className="person-top"><div className={cx("person-avatar", `avatar-${index % 4}`)}>{buyer.name.slice(0, 1)}</div><span className={cx("buyer-status", buyer.status.toLowerCase())}>{buyer.status}</span></div><h3>{buyer.name}</h3><a>{buyer.handle}</a><p>{buyer.notes}</p><div className="person-metrics"><div><span>Total spent</span><strong>{money(buyer.totalSpent)}</strong></div><div><span>Orders</span><strong>{buyer.orders}</strong></div></div><div className="person-footer"><span>Last order {formatDate(buyer.lastPurchase)}</span><strong>{transactions[0]?.itemName || "No linked item"}</strong></div></article>;
    })}</div>
  </>;
}

function SourcesView({ data, money, onAdd }: { data: WorkspaceData; money: (value: number) => string; onAdd: () => void }) {
  return <>
    <PageHeading eyebrow="SOURCES & TRADERS" title="Know where every treasure came from" copy="Keep trusted sellers, traders, costs, and source notes easy to find."><button className="primary-button" onClick={onAdd}>＋ Add sourced item</button></PageHeading>
    <div className="source-grid">{data.sources.map((source, index) => <article className="source-card" key={source.id}><div className="source-header"><div className={cx("source-logo", `avatar-${index % 4}`)}>✦</div><span className="source-type">{source.type}</span></div><h3>{source.name}</h3><p>{source.notes}</p><div className="rating">{"★".repeat(source.rating)}{"☆".repeat(5 - source.rating)}</div><div className="source-metrics"><div><span>Items sourced</span><strong>{source.items}</strong></div><div><span>Total spent</span><strong>{money(source.totalSpent)}</strong></div></div><div className="source-footer">Last deal · {formatDate(source.lastDeal)}</div></article>)}</div>
  </>;
}

function AnalyticsView({ data, money, metrics }: { data: WorkspaceData; money: (value: number) => string; metrics: DashboardMetrics }) {
  const categoryData = categories.map((category) => ({ label: category, count: data.items.filter((item) => item.category === category).length })).filter((entry) => entry.count);
  const maxCategory = Math.max(...categoryData.map((entry) => entry.count), 1);
  const rarityData = rarities.map((rarity) => ({ label: rarity, count: data.items.filter((item) => item.category === "Pets" && item.rarity === rarity).length }));
  const maxProfit = Math.max(...data.transactions.slice(0, 6).map((transaction) => transaction.profit), 1);
  const bestCategory = categoryData.sort((a, b) => b.count - a.count)[0]?.label || "Pets";
  return <>
    <PageHeading eyebrow="SHOP ANALYTICS" title="See what makes your market sparkle" copy="Turn your listings, sales, and trades into calm, useful business insights."><div className="date-chip">Last 30 days⌄</div></PageHeading>
    <section className="mini-stat-grid"><MiniStat label="Sales & trade value" value={money(data.transactions.reduce((sum, transaction) => sum + transaction.price, 0))} note="Recorded lifetime value" /><MiniStat label="Average profit" value={money(metrics.profit / Math.max(data.transactions.length, 1))} note="Per completed deal" /><MiniStat label="Listed inventory value" value={money(metrics.inventoryValue)} note={`${metrics.activeListings} active listings`} /><MiniStat label="Best category" value={bestCategory} note="By inventory activity" /></section>
    <div className="analytics-grid">
      <section className="panel chart-panel wide"><div className="panel-heading"><div><h2>Profit by recent deal</h2><p>Your latest six wins at a glance</p></div><span className="soft-badge">+22% growth</span></div><div className="column-chart">{[...data.transactions].slice(0, 6).reverse().map((transaction) => <div className="column" key={transaction.id}><span className="column-value">{money(transaction.profit)}</span><div style={{ height: `${Math.max((transaction.profit / maxProfit) * 100, 12)}%` }} /><small>{transaction.itemName.split(" ")[0]}</small></div>)}</div></section>
      <section className="panel chart-panel"><div className="panel-heading"><div><h2>Inventory mix</h2><p>Items by category</p></div></div><div className="horizontal-chart">{categoryData.map((entry) => <div key={entry.label}><div><span>{categoryIcons[entry.label as Category]} {entry.label}</span><strong>{entry.count}</strong></div><div className="bar-track"><span style={{ width: `${entry.count / maxCategory * 100}%` }} /></div></div>)}</div></section>
      <section className="panel chart-panel"><div className="panel-heading"><div><h2>Sold pets by rarity</h2><p>Where buyer attention lands</p></div></div><div className="rarity-stack">{rarityData.map((entry, index) => <div key={entry.label}><span className={`rarity-dot rarity-${index}`} /><span>{entry.label}</span><strong>{entry.count}</strong></div>)}</div><div className="insight-note"><span>✦</span><p><strong>Sweet spot:</strong> Legendary and rare pets carry most of your current value.</p></div></section>
    </div>
  </>;
}

function ReportsView({ data, money, showToast }: { data: WorkspaceData; money: (value: number) => string; showToast: (message: string) => void }) {
  const exports = [
    { title: "Inventory report", copy: "Every item, trait, price, source, and status", icon: "◇", action: () => {
      const header = ["Item", "Category", "Subtype", "Rarity", "Quantity", "Cost", "Target", "Minimum", "Status", "Source", "Traits"];
      const rows = data.items.map((item) => [item.name, item.category, item.subtype, item.rarity, item.quantity, item.acquisitionCost, item.targetPrice, item.minPrice, item.status, item.source, [item.fly && "Fly", item.ride && "Ride", item.neon && "Neon", item.mega && "Mega", item.limited && "Limited"].filter(Boolean).join(" / ")]);
      downloadFile("pink-paws-inventory.csv", [header, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n"), "text/csv");
    } },
    { title: "Sales & trades report", copy: "Buyer, date, method, amount, profit, and notes", icon: "↗", action: () => {
      const header = ["Type", "Item", "Buyer", "Date", "Method", "Value", "Cost", "Profit", "Proof", "Notes"];
      const rows = data.transactions.map((transaction) => [transaction.type, transaction.itemName, transaction.buyer, transaction.date, transaction.method, transaction.price, transaction.cost, transaction.profit, transaction.proofName, transaction.notes]);
      downloadFile("pink-paws-transactions.csv", [header, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n"), "text/csv");
    } },
    { title: "Profit summary", copy: "A clean deal-by-deal margin breakdown", icon: "♡", action: () => {
      const header = ["Date", "Item", "Sale or trade value", "Acquisition cost", "Profit"];
      const rows = data.transactions.map((transaction) => [transaction.date, transaction.itemName, transaction.price, transaction.cost, transaction.profit]);
      downloadFile("pink-paws-profit.csv", [header, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n"), "text/csv");
    } },
    { title: "Proof history", copy: "An index of every saved screenshot and vouch", icon: "▣", action: () => {
      const header = ["Type", "Item", "Buyer", "Date", "Proof file", "Proof URL"];
      const rows = data.transactions.filter((transaction) => transaction.proofName).map((transaction) => [transaction.type, transaction.itemName, transaction.buyer, transaction.date, transaction.proofName, transaction.proofUrl]);
      downloadFile("pink-paws-proofs.csv", [header, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n"), "text/csv");
    } },
  ];
  const profit = data.transactions.reduce((sum, transaction) => sum + transaction.profit, 0);
  return <>
    <PageHeading eyebrow="REPORTS & EXPORTS" title="Beautifully organized business records" copy="Download clean summaries for inventory, sales, profit, and proof history." />
    <section className="report-hero"><div><span className="eyebrow">MARKET SNAPSHOT</span><h2>{data.settings.businessName}</h2><p>{data.items.length} inventory records · {data.transactions.length} completed deals · {data.buyers.length} buyers</p></div><div><small>TOTAL RECORDED PROFIT</small><strong>{money(profit)}</strong><span>Across {data.transactions.length} deals</span></div></section>
    <div className="report-grid">{exports.map((report, index) => <article className="report-card" key={report.title}><span className={cx("report-icon", `report-${index}`)}>{report.icon}</span><h3>{report.title}</h3><p>{report.copy}</p><button className="ghost-button" onClick={() => { report.action(); showToast(`${report.title} downloaded.`); }}>Download CSV <span>↓</span></button></article>)}</div>
    <section className="panel report-summary"><div><h2>Category summary</h2><p>Current item count and target value by collection</p></div><div className="summary-rows">{categories.map((category) => { const items = data.items.filter((item) => item.category === category); if (!items.length) return null; return <div key={category}><span className="category-symbol">{categoryIcons[category]}</span><strong>{category}</strong><span>{items.reduce((sum, item) => sum + item.quantity, 0)} items</span><b>{money(items.reduce((sum, item) => sum + item.targetPrice * item.quantity, 0))}</b></div>; })}</div></section>
  </>;
}

function SettingsView({ data, setData, showToast }: { data: WorkspaceData; setData: React.Dispatch<React.SetStateAction<WorkspaceData>>; showToast: (message: string) => void }) {
  const [settings, setSettings] = useState(data.settings);
  const importRef = useRef<HTMLInputElement>(null);
  const save = () => { setData((current) => ({ ...current, settings })); showToast("Your shop settings are saved."); };
  const importBackup = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as WorkspaceData;
        if (!Array.isArray(parsed.items) || !Array.isArray(parsed.transactions)) throw new Error();
        setData(parsed); setSettings(parsed.settings); showToast("Backup imported successfully.");
      } catch { showToast("That backup file could not be read."); }
    };
    reader.readAsText(file);
  };
  return <>
    <PageHeading eyebrow="SHOP SETTINGS" title="Make your seller hub feel like yours" copy="Update your market name, display preferences, reminders, and backup data." />
    <div className="settings-layout">
      <section className="panel settings-panel"><div className="settings-heading"><span className="settings-icon">♡</span><div><h2>Business profile</h2><p>The name and owner shown around your dashboard</p></div></div><div className="form-grid"><Field label="Business name"><input value={settings.businessName} onChange={(event) => setSettings({ ...settings, businessName: event.target.value })} /></Field><Field label="Owner display name"><input value={settings.ownerName} onChange={(event) => setSettings({ ...settings, ownerName: event.target.value })} /></Field><Field label="Currency"><select value={settings.currency} onChange={(event) => setSettings({ ...settings, currency: event.target.value as typeof settings.currency })}><option>PHP</option><option>USD</option><option>Robux</option></select></Field></div></section>
      <section className="panel settings-panel"><div className="settings-heading"><span className="settings-icon lavender">◇</span><div><h2>Workspace preferences</h2><p>Small touches for your daily workflow</p></div></div><SettingToggle checked={settings.compactCards} onChange={(checked) => setSettings({ ...settings, compactCards: checked })} title="Compact inventory cards" copy="Show a little more inventory on each screen." /><SettingToggle checked={settings.followUpReminders} onChange={(checked) => setSettings({ ...settings, followUpReminders: checked })} title="Buyer follow-up reminders" copy="Keep reservation and repeat-buyer nudges visible." /></section>
      <section className="panel settings-panel"><div className="settings-heading"><span className="settings-icon peach">▣</span><div><h2>Data & backups</h2><p>Take your business records with you anytime</p></div></div><div className="backup-actions"><button className="ghost-button" onClick={() => downloadFile("pink-paws-backup.json", JSON.stringify(data, null, 2), "application/json")}>↓ Export full backup</button><button className="ghost-button" onClick={() => importRef.current?.click()}>↑ Import backup</button><input ref={importRef} type="file" accept="application/json" hidden onChange={(event) => importBackup(event.target.files?.[0])} /></div><p className="helper">Proof images stay in secure proof storage; the backup includes their links and filenames.</p></section>
      <button className="primary-button settings-save" onClick={save}>Save changes</button>
    </div>
  </>;
}

function PageHeading({ eyebrow, title, copy, children }: { eyebrow: string; title: string; copy: string; children?: React.ReactNode }) {
  return <header className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{copy}</p></div>{children && <div className="page-actions">{children}</div>}</header>;
}

function MiniStat({ label, value, note }: { label: string; value: string; note: string }) {
  return <article className="mini-stat"><span>{label}</span><strong>{value}</strong><p>{note}</p></article>;
}

function EmptyState({ icon, title, copy, action, onClick }: { icon: string; title: string; copy: string; action: string; onClick: () => void }) {
  return <div className="empty-state"><span>{icon}</span><h2>{title}</h2><p>{copy}</p><button className="primary-button" onClick={onClick}>＋ {action}</button></div>;
}

function Select({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: readonly string[] }) {
  return <label className="mini-select"><select value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option}>{option}</option>)}</select><span>⌄</span></label>;
}

function Field({ label, hint, children, wide }: { label: string; hint?: string; children: React.ReactNode; wide?: boolean }) {
  return <label className={cx("field", wide && "wide")}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function SettingToggle({ checked, onChange, title, copy }: { checked: boolean; onChange: (value: boolean) => void; title: string; copy: string }) {
  return <label className="setting-toggle"><div><strong>{title}</strong><span>{copy}</span></div><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><i /></label>;
}

function ItemFormModal({ item, sources, onClose, onSave, uploadProof }: { item: InventoryItem; sources: string[]; onClose: () => void; onSave: (item: InventoryItem) => void; uploadProof: (file: File) => Promise<{ name: string; url: string }> }) {
  const [draft, setDraft] = useState(item);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const isPet = draft.category === "Pets";
  const isEgg = draft.category === "Eggs";
  const genericVariant = !isPet && !isEgg;

  const update = <K extends keyof InventoryItem>(key: K, value: InventoryItem[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const changeCategory = (category: Category) => setDraft((current) => ({ ...current, category, subtype: subtypes[category][0], age: category === "Pets" ? current.age || "Newborn" : "", availability: category === "Eggs" ? "Available" : "", fly: false, ride: false, neon: false, mega: false, noPotion: false }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim()) return setError("Give this item its exact Adopt Me name.");
    if (draft.quantity < 1) return setError("Quantity must be at least one.");
    if (draft.targetPrice < draft.minPrice) return setError("Target price should be equal to or above your minimum price.");
    setSaving(true); setError("");
    try {
      let proof = { name: draft.proofName, url: draft.proofUrl };
      if (file) proof = await uploadProof(file);
      onSave({ ...draft, name: draft.name.trim(), proofName: proof.name, proofUrl: proof.url });
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "The proof could not be uploaded.");
      setSaving(false);
    }
  };

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal item-modal" role="dialog" aria-modal="true" aria-labelledby="item-form-title"><header className="modal-header"><div><span className="eyebrow">{item.id ? "EDIT LISTING" : "NEW INVENTORY ITEM"}</span><h2 id="item-form-title">{item.id ? "Polish your listing" : "Add your next cute listing"}</h2><p>Only the fields that make sense for this category will appear.</p></div><button onClick={onClose} aria-label="Close form">×</button></header><form onSubmit={submit}>
    <div className="form-section"><div className="form-section-title"><span>1</span><div><h3>What are you adding?</h3><p>Start with the broad category, then type the exact name.</p></div></div><div className="form-grid"><Field label="Category"><select value={draft.category} onChange={(event) => changeCategory(event.target.value as Category)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></Field><Field label="Subtype / item type"><select value={draft.subtype} onChange={(event) => update("subtype", event.target.value)}>{subtypes[draft.category].map((option) => <option key={option}>{option}</option>)}</select></Field><Field label={isEgg ? "Egg name" : isPet ? "Pet name" : "Exact item name"} hint="Type the name exactly as buyers know it." wide><input autoFocus value={draft.name} onChange={(event) => update("name", event.target.value)} placeholder={isPet ? "e.g. Frost Fury" : isEgg ? "e.g. Aussie Egg" : "e.g. Choo Choo Train"} /></Field><Field label="Rarity"><select value={draft.rarity} onChange={(event) => update("rarity", event.target.value as InventoryItem["rarity"])}>{rarities.map((rarity) => <option key={rarity}>{rarity}</option>)}</select></Field><Field label="Quantity"><input type="number" min="1" value={draft.quantity} onChange={(event) => update("quantity", Number(event.target.value))} /></Field></div></div>

    {isPet && <div className="form-section tinted-section"><div className="form-section-title"><span>2</span><div><h3>Pet details</h3><p>Choose only the traits this pet really has.</p></div></div><div className="form-grid"><Field label="Age / growth stage"><select value={draft.age} onChange={(event) => update("age", event.target.value)}>{["Newborn", "Junior", "Pre-Teen", "Teen", "Post-Teen", "Full Grown"].map((age) => <option key={age}>{age}</option>)}</select></Field><Field label="Family / event (optional)"><input value={draft.variant} onChange={(event) => update("variant", event.target.value)} placeholder="e.g. Winter 2020" /></Field></div><div className="toggle-grid"><TraitToggle label="Fly" checked={draft.fly} onChange={(value) => update("fly", value)} /><TraitToggle label="Ride" checked={draft.ride} onChange={(value) => update("ride", value)} /><TraitToggle label="Neon" checked={draft.neon} onChange={(value) => { update("neon", value); if (value) update("mega", false); }} /><TraitToggle label="Mega Neon" checked={draft.mega} onChange={(value) => { update("mega", value); if (value) update("neon", false); }} /><TraitToggle label="No Potion" checked={draft.noPotion} onChange={(value) => { update("noPotion", value); if (value) { update("fly", false); update("ride", false); } }} /><TraitToggle label="High demand" checked={draft.favorite} onChange={(value) => update("favorite", value)} /></div></div>}

    {isEgg && <div className="form-section tinted-section"><div className="form-section-title"><span>2</span><div><h3>Egg availability</h3><p>Keep retired and event eggs easy to spot.</p></div></div><div className="form-grid"><Field label="Availability"><select value={draft.availability} onChange={(event) => update("availability", event.target.value)}><option>Available</option><option>Retired</option><option>Event only</option><option>No longer obtainable</option></select></Field><Field label="Collection / event (optional)"><input value={draft.variant} onChange={(event) => update("variant", event.target.value)} placeholder="e.g. Aussie Egg update" /></Field></div><TraitToggle label="Limited or event egg" checked={draft.limited} onChange={(value) => update("limited", value)} wide /></div>}

    {genericVariant && <div className="form-section tinted-section"><div className="form-section-title"><span>2</span><div><h3>{draft.category} details</h3><p>Add a variant only when it helps buyers tell the item apart.</p></div></div><div className="form-grid"><Field label="Variant (optional)"><input value={draft.variant} onChange={(event) => update("variant", event.target.value)} placeholder="Color, release, or edition" /></Field><div className="field"><span>Collection status</span><TraitToggle label="Limited / event item" checked={draft.limited} onChange={(value) => update("limited", value)} wide /></div></div></div>}

    <div className="form-section"><div className="form-section-title"><span>3</span><div><h3>Pricing & source</h3><p>Set your comfortable range and keep the original source attached.</p></div></div><div className="form-grid three-cols"><Field label="Acquisition cost"><div className="money-input"><span>¤</span><input type="number" min="0" step="0.01" value={draft.acquisitionCost || ""} onChange={(event) => update("acquisitionCost", Number(event.target.value))} /></div></Field><Field label="Target sell price"><div className="money-input"><span>¤</span><input type="number" min="0" step="0.01" value={draft.targetPrice || ""} onChange={(event) => update("targetPrice", Number(event.target.value))} /></div></Field><Field label="Minimum price"><div className="money-input"><span>¤</span><input type="number" min="0" step="0.01" value={draft.minPrice || ""} onChange={(event) => update("minPrice", Number(event.target.value))} /></div></Field><Field label="Source / trader"><input list="source-options" value={draft.source} onChange={(event) => update("source", event.target.value)} placeholder="Who did you get it from?" /><datalist id="source-options">{sources.map((source) => <option key={source}>{source}</option>)}</datalist></Field><Field label="Listing status"><select value={draft.status} onChange={(event) => update("status", event.target.value as InventoryItem["status"])}>{itemStatuses.map((status) => <option key={status}>{status}</option>)}</select></Field></div></div>

    <div className="form-section"><div className="form-section-title"><span>4</span><div><h3>Notes & proof</h3><p>Save trade-value context or a screenshot for peace of mind.</p></div></div><div className="form-grid"><Field label="Notes / trade value" wide><textarea rows={3} value={draft.notes} onChange={(event) => update("notes", event.target.value)} placeholder="Demand, condition, agreed value, buyer interest…" /></Field><label className="upload-zone wide"><input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(event) => setFile(event.target.files?.[0] || null)} /><span className="upload-icon">▣</span><strong>{file?.name || draft.proofName || "Add listing photo or proof"}</strong><small>PNG, JPG, WebP, or PDF · up to 10 MB</small></label></div></div>
    {error && <div className="form-error" role="alert">♡ {error}</div>}
    <footer className="modal-footer"><button type="button" className="ghost-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? "Saving your listing…" : item.id ? "Save changes" : "Add to inventory"}</button></footer>
  </form></section></div>;
}

function TraitToggle({ label, checked, onChange, wide }: { label: string; checked: boolean; onChange: (checked: boolean) => void; wide?: boolean }) {
  return <label className={cx("trait-toggle", checked && "checked", wide && "wide-toggle")}><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><span>{checked ? "✓" : ""}</span><strong>{label}</strong></label>;
}

function TransactionModal({ type, items, buyers, onClose, onSave, uploadProof, money }: { type: "Sale" | "Trade"; items: InventoryItem[]; buyers: string[]; onClose: () => void; onSave: (transaction: Transaction) => void; uploadProof: (file: File) => Promise<{ name: string; url: string }>; money: (value: number) => string }) {
  const available = items.filter((item) => !["Sold", "Traded"].includes(item.status));
  const first = available[0];
  const [itemId, setItemId] = useState(first?.id || "");
  const selected = items.find((item) => item.id === itemId);
  const [buyer, setBuyer] = useState("");
  const [price, setPrice] = useState(first?.targetPrice || 0);
  const [cost, setCost] = useState(first?.acquisitionCost || 0);
  const [method, setMethod] = useState(type === "Trade" ? "Adopt Me trade" : "GCash");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const profit = price - cost;
  const chooseItem = (id: string) => { const item = items.find((candidate) => candidate.id === id); setItemId(id); setPrice(item?.targetPrice || 0); setCost(item?.acquisitionCost || 0); };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected) return setError("Choose an inventory item first.");
    if (!buyer.trim()) return setError("Add the buyer or trader name.");
    setSaving(true); setError("");
    try {
      const proof = file ? await uploadProof(file) : { name: "", url: "" };
      onSave({ id: "", type, itemId, itemName: selected.name, buyer: buyer.trim(), price, cost, profit, method, date, notes, proofName: proof.name, proofUrl: proof.url });
    } catch (uploadError) { setError(uploadError instanceof Error ? uploadError.message : "Proof upload failed."); setSaving(false); }
  };
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal transaction-modal" role="dialog" aria-modal="true"><header className="modal-header"><div><span className="eyebrow">{type.toUpperCase()}</span><h2>Record a {type.toLowerCase()}</h2><p>Save the buyer, value, profit, notes, and transaction proof together.</p></div><button onClick={onClose} aria-label="Close form">×</button></header><form onSubmit={submit}><div className="form-grid"><Field label="Inventory item" wide><select value={itemId} onChange={(event) => chooseItem(event.target.value)}>{available.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.status}</option>)}</select></Field><Field label={type === "Sale" ? "Buyer name / handle" : "Trader name / handle"} wide><input list="buyer-options" autoFocus value={buyer} onChange={(event) => setBuyer(event.target.value)} placeholder="e.g. Mia / @miaberry" /><datalist id="buyer-options">{buyers.map((name) => <option key={name}>{name}</option>)}</datalist></Field><Field label={type === "Sale" ? "Sold price" : "Estimated trade value"}><input type="number" min="0" value={price || ""} onChange={(event) => setPrice(Number(event.target.value))} /></Field><Field label="Original cost"><input type="number" min="0" value={cost || ""} onChange={(event) => setCost(Number(event.target.value))} /></Field><Field label="Method / payment"><select value={method} onChange={(event) => setMethod(event.target.value)}><option>GCash</option><option>PayPal</option><option>Bank transfer</option><option>Robux</option><option>Adopt Me trade</option><option>Other</option></select></Field><Field label="Transaction date"><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field><Field label={type === "Trade" ? "Trade notes" : "Payment notes"} wide><textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={type === "Trade" ? "What did you receive? Add value details and anything agreed." : "Delivery, payment, or vouch details…"} /></Field><label className="upload-zone wide"><input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(event) => setFile(event.target.files?.[0] || null)} /><span className="upload-icon">▣</span><strong>{file?.name || "Upload transaction proof"}</strong><small>Trade window, payment screenshot, or buyer vouch</small></label></div><div className="profit-callout"><div><span>Estimated profit</span><strong className={profit < 0 ? "negative" : ""}>{profit >= 0 ? "+" : ""}{money(profit)}</strong></div><p>{type === "Trade" ? "Based on the value you entered for the items received." : "Sold price minus the item’s acquisition cost."}</p></div>{error && <div className="form-error">♡ {error}</div>}<footer className="modal-footer"><button type="button" className="ghost-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={saving || !available.length}>{saving ? "Saving proof…" : `Record ${type.toLowerCase()}`}</button></footer></form></section></div>;
}

