const cart = new Map();
let products = [];

const money = value => `Bs ${Number(value).toFixed(2)}`;

async function loadProducts() {
  const grid = document.getElementById("productGrid");
  try {
    const response = await fetch("/api/products");
    if (!response.ok) throw new Error("No se pudieron cargar los productos.");
    products = await response.json();
    grid.innerHTML = products.map(p => `
      <article class="product-card">
        <div class="product-art">${p.image || "🧊"}</div>
        <div class="product-info">
          <h3>${escapeHtml(p.name)}</h3>
          <p>${escapeHtml(p.description || "")}</p>
          <div class="product-bottom">
            <span class="price">${money(p.price)} <small>/ ${escapeHtml(p.unit)}</small></span>
            <button class="add-btn" data-add="${p.id}">+ Agregar</button>
          </div>
        </div>
      </article>`).join("");
  } catch (error) {
    grid.textContent = error.message;
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[char]));
}

function renderCart() {
  const container = document.getElementById("cartItems");
  const entries = [...cart.entries()];
  if (!entries.length) container.textContent = "Aún no agregaste productos.";
  else container.innerHTML = entries.map(([id, quantity]) => {
    const p = products.find(item => item.id === id);
    return `<div class="cart-row"><span>${escapeHtml(p.name)} × ${quantity}</span><span>${money(p.price * quantity)} <button type="button" data-remove="${id}" aria-label="Quitar producto">×</button></span></div>`;
  }).join("");
  const total = entries.reduce((sum, [id, qty]) => sum + products.find(p => p.id === id).price * qty, 0);
  document.getElementById("cartTotal").textContent = money(total);
}

document.addEventListener("click", event => {
  const add = event.target.closest("[data-add]");
  const remove = event.target.closest("[data-remove]");
  if (add) {
    const id = Number(add.dataset.add);
    cart.set(id, (cart.get(id) || 0) + 1);
    renderCart();
    document.getElementById("pedido").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  if (remove) {
    const id = Number(remove.dataset.remove);
    const quantity = cart.get(id) || 0;
    if (quantity <= 1) cart.delete(id); else cart.set(id, quantity - 1);
    renderCart();
  }
});

document.getElementById("orderForm").addEventListener("submit", async event => {
  event.preventDefault();
  const message = document.getElementById("formMessage");
  const form = new FormData(event.currentTarget);
  const items = [...cart.entries()].map(([productId, quantity]) => ({ productId, quantity }));
  if (!items.length) {
    message.textContent = "Agrega al menos un producto antes de enviar.";
    return;
  }
  const payload = {
    customer: {
      name: form.get("name"),
      phone: form.get("phone"),
      address: form.get("address"),
      notes: form.get("notes")
    },
    items
  };
  const submit = event.currentTarget.querySelector("button[type=submit]");
  submit.disabled = true;
  submit.textContent = "Enviando...";
  try {
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "No se pudo registrar el pedido.");
    message.textContent = `¡Pedido #${result.orderId} registrado! Total: ${money(result.total)}. Nos comunicaremos contigo para confirmar.`;
    event.currentTarget.reset();
    cart.clear();
    renderCart();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    submit.disabled = false;
    submit.innerHTML = 'Enviar pedido <span>→</span>';
  }
});

document.getElementById("menuToggle").addEventListener("click", () => document.getElementById("nav").classList.toggle("open"));
document.querySelectorAll(".nav-link, .nav-cta").forEach(link => link.addEventListener("click", () => document.getElementById("nav").classList.remove("open")));
document.getElementById("year").textContent = new Date().getFullYear();

async function checkSystemStatus() {
  const indicator = document.getElementById("systemStatus");
  const text = indicator?.querySelector(".system-status-text");
  if (!indicator || !text) return;

  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    const health = await response.json();
    if (!response.ok || health.status !== "ok") throw new Error("El sistema no responde.");

    indicator.className = "system-status online";
    text.textContent = "Sistema iniciado";
  } catch {
    indicator.className = "system-status offline";
    text.textContent = "Sistema detenido";
  }
}

checkSystemStatus();
setInterval(checkSystemStatus, 10000);
loadProducts();
