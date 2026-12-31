const STORAGE_KEY = "expense-tracker-transactions-v1";
const categories = {
  expense: ["Food", "Transport", "Shopping", "Bills", "Health", "Entertainment", "Housing", "Other"],
  income: ["Salary", "Freelance", "Investment", "Gift", "Other"]
};
const $ = (id) => document.getElementById(id);
let transactions = loadTransactions();
let editingId = null;

function loadTransactions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter(t => t && typeof t.id === "string" && Number.isFinite(Number(t.amount))) : [];
  } catch { return []; }
}
function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)); }
function money(value) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(value);
}
function today() { return new Date().toISOString().slice(0, 10); }
function updateCategories(selected) {
  const options = categories[$("type").value];
  $("category").innerHTML = options.map(c => `<option value="${c}">${c}</option>`).join("");
  if (selected && options.includes(selected)) $("category").value = selected;
}
function filteredTransactions() {
  const month = $("monthFilter").value;
  const type = $("typeFilter").value;
  return transactions.filter(t => (!month || t.date.startsWith(month)) && (type === "all" || t.type === type))
    .sort((a,b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}
function render() {
  const list = filteredTransactions();
  const income = list.filter(t => t.type === "income").reduce((s,t) => s + Number(t.amount), 0);
  const expenses = list.filter(t => t.type === "expense").reduce((s,t) => s + Number(t.amount), 0);
  $("income").textContent = money(income);
  $("expenses").textContent = money(expenses);
  $("balance").textContent = money(income - expenses);
  $("transactionList").innerHTML = list.map(t => `
    <tr>
      <td>${escapeHtml(t.description)}</td><td>${escapeHtml(t.category)}</td><td>${escapeHtml(t.date)}</td>
      <td class="amount-${t.type}">${t.type === "income" ? "+" : "−"}${money(Number(t.amount))}</td>
      <td><div class="row-actions"><button class="text-button" data-edit="${t.id}" type="button">Edit</button><button class="text-button delete" data-delete="${t.id}" type="button">Delete</button></div></td>
    </tr>`).join("");
  $("emptyState").hidden = list.length > 0;
  renderChart(list.filter(t => t.type === "expense"));
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function renderChart(expenses) {
  const totals = {};
  expenses.forEach(t => totals[t.category] = (totals[t.category] || 0) + Number(t.amount));
  const entries = Object.entries(totals).sort((a,b) => b[1] - a[1]);
  const max = entries[0]?.[1] || 1;
  $("chart").innerHTML = entries.length ? entries.map(([name,total]) => `
    <div class="chart-row"><span>${escapeHtml(name)}</span><div class="chart-track"><div class="chart-fill" style="width:${(total/max)*100}%"></div></div><span class="chart-value">${money(total)}</span></div>`).join("") : '<p class="empty">Add expenses to see your breakdown.</p>';
}
function resetForm() {
  editingId = null;
  $("transactionForm").reset();
  $("date").value = today();
  $("type").value = "expense";
  updateCategories();
  $("formTitle").textContent = "Add transaction";
  $("saveBtn").textContent = "Add transaction";
  $("cancelEdit").hidden = true;
}
$("type").addEventListener("change", () => updateCategories());
$("transactionForm").addEventListener("submit", event => {
  event.preventDefault();
  const description = $("description").value.trim();
  const amount = Number($("amount").value);
  const date = $("date").value;
  if (!description || !Number.isFinite(amount) || amount <= 0 || !date) return;
  const record = { id: editingId || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), description, amount, type: $("type").value, category: $("category").value, date, createdAt: Date.now() };
  if (editingId) {
    const index = transactions.findIndex(t => t.id === editingId);
    if (index !== -1) record.createdAt = transactions[index].createdAt;
    if (index !== -1) transactions[index] = record;
  } else transactions.push(record);
  save(); resetForm(); render();
});
$("cancelEdit").addEventListener("click", resetForm);
$("transactionList").addEventListener("click", event => {
  const editId = event.target.dataset.edit;
  const deleteId = event.target.dataset.delete;
  if (editId) {
    const t = transactions.find(item => item.id === editId);
    if (!t) return;
    editingId = t.id;
    $("description").value = t.description;
    $("amount").value = t.amount;
    $("type").value = t.type;
    updateCategories(t.category);
    $("date").value = t.date;
    $("formTitle").textContent = "Edit transaction";
    $("saveBtn").textContent = "Save changes";
    $("cancelEdit").hidden = false;
    $("description").focus();
  }
  if (deleteId && confirm("Delete this transaction?")) {
    transactions = transactions.filter(t => t.id !== deleteId);
    save();
    if (editingId === deleteId) resetForm();
    render();
  }
});
$("monthFilter").addEventListener("change", render);
$("typeFilter").addEventListener("change", render);
$("exportBtn").addEventListener("click", () => {
  const rows = [["Description","Type","Category","Date","Amount"], ...filteredTransactions().map(t => [t.description,t.type,t.category,t.date,t.amount])];
  const csv = rows.map(row => row.map(value => '"' + String(value).replace(/"/g,'""') + '"').join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], {type:"text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = "expense-tracker.csv"; link.click();
  URL.revokeObjectURL(url);
});
$("date").value = today();
updateCategories();
render();