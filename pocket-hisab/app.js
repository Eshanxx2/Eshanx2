"use strict";

// পকেট হিসাব — আয়-খরচের খাতা। সব তথ্য ব্রাউজারের localStorage-এ থাকে।

const STORAGE_KEY = "pocket-hisab-transactions-v1";

const CATEGORIES = {
  expense: ["খাবার", "বাজার", "যাতায়াত", "মোবাইল রিচার্জ", "পড়াশোনা", "বিনোদন", "চিকিৎসা", "অন্যান্য"],
  income: ["বেতন", "ফ্রিল্যান্সিং", "ইউটিউব", "ব্যবসা", "উপহার", "অন্যান্য"],
};

const els = {
  balance: document.getElementById("balance"),
  monthIncome: document.getElementById("monthIncome"),
  monthExpense: document.getElementById("monthExpense"),
  form: document.getElementById("txForm"),
  type: document.getElementById("type"),
  amount: document.getElementById("amount"),
  category: document.getElementById("category"),
  date: document.getElementById("date"),
  note: document.getElementById("note"),
  search: document.getElementById("search"),
  filterType: document.getElementById("filterType"),
  list: document.getElementById("txList"),
  emptyList: document.getElementById("emptyList"),
  categoryBars: document.getElementById("categoryBars"),
  exportBtn: document.getElementById("exportBtn"),
  sampleBtn: document.getElementById("sampleBtn"),
  clearBtn: document.getElementById("clearBtn"),
};

function loadTransactions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let transactions = loadTransactions();

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function formatTaka(n) {
  return "৳" + Math.round(n).toLocaleString("en-IN");
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function fillCategories() {
  const cats = CATEGORIES[els.type.value] || [];
  els.category.innerHTML = cats.map((c) => `<option value="${c}">${c}</option>`).join("");
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function render() {
  const now = new Date();
  const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  let balance = 0, monthIncome = 0, monthExpense = 0;
  const byCategory = {};
  for (const tx of transactions) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === "income") {
      balance += amt;
      if (tx.date.startsWith(monthPrefix)) monthIncome += amt;
    } else {
      balance -= amt;
      if (tx.date.startsWith(monthPrefix)) {
        monthExpense += amt;
        byCategory[tx.category] = (byCategory[tx.category] || 0) + amt;
      }
    }
  }
  els.balance.textContent = formatTaka(balance);
  els.monthIncome.textContent = formatTaka(monthIncome);
  els.monthExpense.textContent = formatTaka(monthExpense);

  // ক্যাটাগরি অনুযায়ী খরচের বার
  const entries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  if (!entries.length) {
    els.categoryBars.innerHTML = '<p class="empty">এই মাসে এখনো কোনো খরচ যোগ করা হয়নি।</p>';
  } else {
    const max = entries[0][1];
    els.categoryBars.innerHTML = entries.map(([cat, amt]) => `
      <div class="bar-row">
        <span>${escapeHtml(cat)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.max(4, (amt / max) * 100)}%"></div></div>
        <span>${formatTaka(amt)}</span>
      </div>`).join("");
  }

  // তালিকা (খোঁজা + ফিল্টারসহ, নতুন আগে)
  const q = els.search.value.trim().toLowerCase();
  const ft = els.filterType.value;
  const visible = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    .filter((tx) => ft === "all" || tx.type === ft)
    .filter((tx) => !q || tx.note.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q));

  els.list.innerHTML = visible.map((tx) => `
    <li>
      <div>
        <div>${escapeHtml(tx.note || tx.category)}</div>
        <div class="tx-meta">${escapeHtml(tx.category)} • ${escapeHtml(tx.date)}</div>
      </div>
      <span class="tx-amount ${tx.type}">${tx.type === "income" ? "+" : "−"}${formatTaka(tx.amount)}</span>
      <button class="del" data-id="${tx.id}" title="মুছে ফেলো">🗑️</button>
    </li>`).join("");
  els.emptyList.style.display = visible.length ? "none" : "block";
}

els.type.addEventListener("change", fillCategories);
els.search.addEventListener("input", render);
els.filterType.addEventListener("change", render);

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  const amount = Number(els.amount.value);
  if (!amount || amount <= 0) return;
  transactions.push({
    id: Date.now(),
    type: els.type.value,
    amount,
    category: els.category.value,
    date: els.date.value || todayISO(),
    note: els.note.value.trim(),
  });
  saveTransactions();
  els.amount.value = "";
  els.note.value = "";
  render();
});

els.list.addEventListener("click", (e) => {
  const btn = e.target.closest(".del");
  if (!btn) return;
  transactions = transactions.filter((tx) => tx.id !== Number(btn.dataset.id));
  saveTransactions();
  render();
});

els.exportBtn.addEventListener("click", () => {
  const rows = [["date", "type", "category", "amount", "note"]];
  for (const tx of transactions) {
    rows.push([tx.date, tx.type, tx.category, tx.amount, `"${String(tx.note).replace(/"/g, '""')}"`]);
  }
  const blob = new Blob(["\ufeff" + rows.map((r) => r.join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "pocket-hisab.csv";
  a.click();
  URL.revokeObjectURL(a.href);
});

els.sampleBtn.addEventListener("click", () => {
  const t = todayISO();
  transactions.push(
    { id: Date.now() + 1, type: "income", amount: 5000, category: "ইউটিউব", date: t, note: "চ্যানেল থেকে আয়" },
    { id: Date.now() + 2, type: "expense", amount: 650, category: "বাজার", date: t, note: "সাপ্তাহিক বাজার" },
    { id: Date.now() + 3, type: "expense", amount: 200, category: "মোবাইল রিচার্জ", date: t, note: "ইন্টারনেট প্যাক" },
    { id: Date.now() + 4, type: "expense", amount: 120, category: "যাতায়াত", date: t, note: "রিকশা ভাড়া" },
  );
  saveTransactions();
  render();
});

els.clearBtn.addEventListener("click", () => {
  if (!transactions.length) return;
  if (confirm("সব হিসাব মুছে ফেলবে? এটা ফেরত আনা যাবে না।")) {
    transactions = [];
    saveTransactions();
    render();
  }
});

els.date.value = todayISO();
fillCategories();
render();
