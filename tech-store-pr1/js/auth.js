const TOKEN_KEY = "ldd_token";

function getToken() { return localStorage.getItem(TOKEN_KEY); }
function setToken(t) { localStorage.setItem(TOKEN_KEY, t); }
function clearToken() { localStorage.removeItem(TOKEN_KEY); }

async function loadPrivateArea() {
  const token = getToken();
  const authForms = document.getElementById("auth-forms");
  const accountArea = document.getElementById("account-area");
  if (!token) {
    authForms?.classList.remove("hidden");
    accountArea?.classList.add("hidden");
    return;
  }
  const meRes = await fetch("/api/me", { headers: { Authorization: `Bearer ${token}` } });
  if (!meRes.ok) { clearToken(); return loadPrivateArea(); }
  const me = await meRes.json();
  document.getElementById("profile-info").textContent = `${me.name} (${me.email})`;

  const ordersRes = await fetch("/api/orders/my", { headers: { Authorization: `Bearer ${token}` } });
  const orders = ordersRes.ok ? await ordersRes.json() : [];
  const list = document.getElementById("orders-list");
  list.innerHTML = orders.length
    ? orders.map((o) => `<li>Заказ #${o.id} — ${o.total_rub.toLocaleString("ru-RU")} ₽ (${o.status})</li>`).join("")
    : "<li>Заказов пока нет.</li>";

  authForms?.classList.add("hidden");
  accountArea?.classList.remove("hidden");
}

document.addEventListener("DOMContentLoaded", () => {
  loadPrivateArea();

  document.getElementById("login-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("login-error");
    errEl.textContent = "";
    const fd = new FormData(e.target);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") }),
    });
    const data = await res.json();
    if (!res.ok) { errEl.textContent = data.detail || "Ошибка входа"; return; }
    setToken(data.token);
    await loadPrivateArea();
  });

  document.getElementById("register-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("register-error");
    errEl.textContent = "";
    const fd = new FormData(e.target);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: fd.get("name"), email: fd.get("email"), password: fd.get("password") }),
    });
    const data = await res.json();
    if (!res.ok) { errEl.textContent = data.detail || "Ошибка регистрации"; return; }
    setToken(data.token);
    await loadPrivateArea();
  });

  document.getElementById("logout-btn")?.addEventListener("click", async () => {
    const token = getToken();
    if (token) await fetch("/api/auth/logout", { method: "POST", headers: { Authorization: `Bearer ${token}` } });
    clearToken();
    await loadPrivateArea();
  });
});