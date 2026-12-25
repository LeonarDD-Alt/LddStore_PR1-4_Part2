document.addEventListener("DOMContentLoaded", () => {
  const TOKEN_KEY = "ldd_token";
  const checkoutBtn = document.getElementById("checkout-btn");
  const statusEl = document.getElementById("cart-status");
  const countEl = document.getElementById("cart-count");
  const totalEl = document.getElementById("cart-total");

  function setStatus(message, type = "info", linkHref = null, linkText = null) {
    if (!statusEl) return;
    statusEl.className = `form-status ${type}`;
    statusEl.classList.remove("hidden");
    statusEl.textContent = message;
    if (linkHref && linkText) {
      const space = document.createTextNode(" ");
      const link = document.createElement("a");
      link.href = linkHref;
      link.textContent = linkText;
      statusEl.append(space, link);
    }
  }

  function collectItems() {
    return Array.from(document.querySelectorAll(".cart-item"))
      .map((card) => ({
        product_id: Number(card.dataset.productId),
        quantity: Number(card.dataset.quantity || 1),
      }))
      .filter((item) => item.product_id > 0 && item.quantity > 0);
  }

  function updateSummary(items) {
    const totalQty = items.reduce((acc, item) => acc + item.quantity, 0);
    const totalRub = Array.from(document.querySelectorAll(".cart-item")).reduce((sum, card) => {
      const qty = Number(card.dataset.quantity || 1);
      const priceEl = card.querySelector(".price");
      const base = Number(priceEl?.dataset.basePrice || 0);
      return sum + base * qty;
    }, 0);

    if (countEl) countEl.textContent = `Товаров: ${totalQty} шт.`;
    if (totalEl) totalEl.textContent = `${totalRub.toLocaleString("ru-RU")} ₽`;
  }

  const initialItems = collectItems();
  updateSummary(initialItems);

  checkoutBtn?.addEventListener("click", async () => {
    const items = collectItems();
    if (items.length === 0) {
      setStatus("Корзина пуста.", "error");
      return;
    }

    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setStatus("Чтобы оформить заказ, войдите в аккаунт.", "error", "profile.html", "Перейти в профиль");
      return;
    }

    checkoutBtn.disabled = true;
    setStatus("Отправка заказа на сервер…", "info");

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ items }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        setStatus("Сессия недействительна. Войдите снова.", "error", "profile.html", "Перейти в профиль");
        return;
      }

      if (!res.ok) {
        setStatus(data.detail || "Не удалось оформить заказ.", "error");
        return;
      }

      setStatus(
        `Заказ #${data.id} оформлен на сумму ${Number(data.total_rub).toLocaleString("ru-RU")} ₽.`,
        "success",
        "profile.html",
        "Посмотреть в профиле"
      );
    } catch {
      setStatus("Ошибка сети при оформлении заказа. Проверьте запуск FastAPI.", "error");
    } finally {
      checkoutBtn.disabled = false;
    }
  });
});