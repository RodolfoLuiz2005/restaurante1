const ADMIN_PASSWORD = "987654329";
const money = (value) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

const defaultMenu = [
  {
    id: crypto.randomUUID(),
    category: "Café da Manhã",
    name: "Café Nordestino",
    desc: "Cuscuz, ovos mexidos, queijo coalho e café coado.",
    price: 29.9,
    img: "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: crypto.randomUUID(),
    category: "Café da Manhã",
    name: "Tapioca Recheada",
    desc: "Tapioca com frango cremoso, queijo e salada fresca.",
    price: 22.9,
    img: "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: crypto.randomUUID(),
    category: "Almoço",
    name: "Bife à Parmegiana",
    desc: "Bife empanado, molho artesanal, queijo e arroz da casa.",
    price: 54.9,
    img: "https://images.unsplash.com/photo-1633436375795-12b3b339712f?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: crypto.randomUUID(),
    category: "Almoço",
    name: "Picanha na Chapa",
    desc: "Picanha grelhada com arroz, farofa, vinagrete e fritas.",
    price: 89.9,
    img: "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: crypto.randomUUID(),
    category: "Jantar",
    name: "Massa da Casa",
    desc: "Massa cremosa com molho especial, ervas e parmesão.",
    price: 47.9,
    img: "https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: crypto.randomUUID(),
    category: "Jantar",
    name: "Risoto Premium",
    desc: "Risoto cremoso com cogumelos e toque de manteiga.",
    price: 59.9,
    img: "https://images.unsplash.com/photo-1476124369491-e7addf5db371?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: crypto.randomUUID(),
    category: "Bebidas",
    name: "Guaraná Lata",
    desc: "Guaraná gelado 350ml.",
    price: 7.9,
    img: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: crypto.randomUUID(),
    category: "Bebidas",
    name: "Suco Natural",
    desc: "Suco natural da fruta, feito na hora.",
    price: 12.9,
    img: "https://images.unsplash.com/photo-1622597467836-f3285f2131b8?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: crypto.randomUUID(),
    category: "sobremesa",
    name: "Pudim de Leite",
    desc: "Pudim cremoso com calda de caramelo.",
    price: 15.9,
    img: "https://images.unsplash.com/photo-1568084680029-7c2e3a5c4a0d?auto=format&fit=crop&w=900&q=80",
  },
];

function getMenu() {
  const saved = JSON.parse(localStorage.getItem("rl_menu") || "null");
  if (saved?.length) return saved;
  localStorage.setItem("rl_menu", JSON.stringify(defaultMenu));
  return defaultMenu;
}

function getOrders() {
  return JSON.parse(localStorage.getItem("rl_orders") || "[]");
}

function createOrderId(orders) {
  let id = "";
  do {
    id = `#RL${Date.now().toString(36).slice(-5).toUpperCase()}${Math.floor(100 + Math.random() * 900)}`;
  } while (orders.some((order) => order.id === id));
  return id;
}

function setOrders(orders) {
  localStorage.setItem("rl_orders", JSON.stringify(orders));
  window.dispatchEvent(new Event("rl-data-updated"));
}

let state = {
  menu: getMenu(),
  activeCategory: "Café da Manhã",
  customer: JSON.parse(localStorage.getItem("rl_customer") || "null"),
  cart: JSON.parse(localStorage.getItem("rl_cart") || "[]"),
};

function toast(message) {
  const box = $("#toast");
  box.textContent = message;
  box.classList.toggle("order-success", message.toLowerCase().includes("pedido enviado"));
  box.classList.add("show");
  setTimeout(() => box.classList.remove("show"), 2300);
}

function pulseFloatingCart() {
  const floatingCart = $("#openCart");
  floatingCart.classList.remove("cart-bump");
  void floatingCart.offsetWidth;
  floatingCart.classList.add("cart-bump");
  setTimeout(() => floatingCart.classList.remove("cart-bump"), 1100);
}

function saveCart() {
  localStorage.setItem("rl_cart", JSON.stringify(state.cart));
  renderCart();
}

function renderTabs() {
  const categories = [...new Set(state.menu.map((item) => item.category))];
  if (!categories.includes(state.activeCategory))
    state.activeCategory = categories[0] || "Café da Manhã";
  $("#menuTabs").innerHTML = categories
    .map(
      (category) =>
        `<button class="tab ${category === state.activeCategory ? "active" : ""}" data-category="${category}">${category}</button>`,
    )
    .join("");
  $$(".tab").forEach((btn) =>
    btn.addEventListener("click", () => {
      state.activeCategory = btn.dataset.category;
      renderTabs();
      renderMenu();
    }),
  );
}

function renderMenu() {
  const items = state.menu.filter(
    (item) => item.category === state.activeCategory,
  );
  $("#menuGrid").innerHTML =
    items
      .map(
    (item) => `
    <article class="menu-card">
      <img src="${item.img || "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80"}" alt="${item.name}">
      <div class="menu-body">
        <h3>${item.name}</h3>
        <p>${item.desc}</p>
        <div class="menu-bottom">
          <span class="price">${money(item.price)}</span>
          <button class="add-btn" data-id="${item.id}" aria-label="Adicionar ${item.name}">+</button>
        </div>
      </div>
    </article>
  `,
      )
      .join("") || "<p>Nenhum item cadastrado nesta categoria.</p>";

  $$(".add-btn").forEach((btn) =>
    btn.addEventListener("click", () => addToCart(btn.dataset.id)),
  );
}

function addToCart(id) {
  const item = state.menu.find((product) => product.id === id);
  if (!item) return;
  const existing = state.cart.find((product) => product.id === id);
  if (existing) existing.qty += 1;
  else state.cart.push({ ...item, qty: 1 });
  saveCart();
  $("#cartDrawer").classList.add("open");
  pulseFloatingCart();
  toast("Item adicionado ao carrinho.");
}

function renderCart() {
  const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
  const total = state.cart.reduce(
    (sum, item) => sum + item.qty * item.price,
    0,
  );
  $("#cartCount").textContent = totalQty;
  $("#floatingCount").textContent = totalQty;
  $("#cartTotal").textContent = money(total);

  $("#cartItems").innerHTML = state.cart.length
    ? state.cart
        .map(
          (item) => `
    <div class="cart-item">
      <div>
        <strong>${item.name}</strong><br>
        <small>${money(item.price)} cada</small>
      </div>
      <div class="qty-controls">
        <button data-action="minus" data-id="${item.id}">−</button>
        <strong>${item.qty}</strong>
        <button data-action="plus" data-id="${item.id}">+</button>
      </div>
    </div>
  `,
        )
        .join("")
    : "<p>Seu carrinho está vazio.</p>";

  $$(".qty-controls button").forEach((btn) =>
    btn.addEventListener("click", () => {
      const product = state.cart.find((item) => item.id === btn.dataset.id);
      if (!product) return;
      if (btn.dataset.action === "plus") product.qty += 1;
      if (btn.dataset.action === "minus") product.qty -= 1;
      state.cart = state.cart.filter((item) => item.qty > 0);
      saveCart();
    }),
  );
}

function setDeliveryVisibility() {
  const type = $("#orderType").value;
  $(".delivery-fields").classList.toggle("hidden", type !== "delivery");
  $(".table-field").classList.toggle("hidden", type === "delivery");
}

function fillCustomerForm() {
  if (!state.customer) return;
  $("#customerName").value = state.customer.name || "";
  $("#peopleCount").value = state.customer.people || 1;
  $("#orderType").value = state.customer.type || "restaurante";
  $("#tableNumber").value = state.customer.table || "";
  $("#customerPhone").value = state.customer.phone || "";
  $("#street").value = state.customer.address?.street || "";
  $("#houseNumber").value = state.customer.address?.number || "";
  $("#reference").value = state.customer.address?.reference || "";
  setDeliveryVisibility();
}

$("#orderType").addEventListener("change", setDeliveryVisibility);
$("#customerForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const type = $("#orderType").value;
  const customer = {
    name: $("#customerName").value.trim(),
    people: Number($("#peopleCount").value),
    type,
    phone: type === "delivery" ? $("#customerPhone").value.trim() : "",
    table: type === "restaurante" ? $("#tableNumber").value.trim() : "",
    address:
      type === "delivery"
        ? {
            street: $("#street").value.trim(),
            number: $("#houseNumber").value.trim(),
            reference: $("#reference").value.trim(),
          }
        : null,
  };
  if (type === "restaurante" && !customer.table)
    return toast("Informe o número da mesa.");
  if (
    type === "delivery" &&
    (!customer.phone ||
      !customer.address.street ||
      !customer.address.number ||
      !customer.address.reference)
  )
    return toast("Informe telefone, endereço, número e referência.");
  state.customer = customer;
  localStorage.setItem("rl_customer", JSON.stringify(customer));
  toast("Dados salvos. Agora escolha o cardápio.");
  location.hash = "#cardapio";
});

$("#openCart").addEventListener("click", () =>
  $("#cartDrawer").classList.add("open"),
);
$("#closeCart").addEventListener("click", () =>
  $("#cartDrawer").classList.remove("open"),
);
$("#finishOrder").addEventListener("click", () => {
  if (!state.customer) return toast("Salve seus dados antes de finalizar.");
  if (!state.cart.length) return toast("Adicione pelo menos um item.");
  const orders = getOrders();
  const total = state.cart.reduce(
    (sum, item) => sum + item.qty * item.price,
    0,
  );
  const now = new Date().toISOString();
  const order = {
    id: createOrderId(orders),
    createdAt: now,
    updatedAt: now,
    status: "novo",
    customer: state.customer,
    items: state.cart,
    total,
    history: [
      {
        at: now,
        status: "novo",
        by: state.customer.name,
        note: "Pedido criado pelo cliente",
      },
    ],
  };
  orders.unshift(order);
  setOrders(orders);
  state.cart = [];
  saveCart();
  $("#cartDrawer").classList.remove("open");
  toast("Pedido enviado para o painel de pedidos!");
});

window.addEventListener("storage", () => {
  state.menu = getMenu();
  renderTabs();
  renderMenu();
});

fillCustomerForm();
setDeliveryVisibility();
renderTabs();
renderMenu();
renderCart();
