const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);
const money = (value) =>
  Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmt = (iso) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

const statusMap = {
  novo: { label: "Novos", next: "preparo", nextLabel: "Enviar preparo" },
  preparo: { label: "Em preparo", next: "pronto", nextLabel: "Marcar pronto" },
  pronto: { label: "Prontos", next: "entregue", nextLabel: "Finalizar" },
  entregue: { label: "Entregues", next: null, nextLabel: "Entregue" },
};

let knownOrderIds = new Set();
let highlightedOrderIds = new Set();
let movedOrderIds = new Set();
let firstRender = true;
let audioReady = false;

function getOrders() {
  return JSON.parse(localStorage.getItem("rl_orders") || "[]");
}

function saveOrders(orders) {
  localStorage.setItem("rl_orders", JSON.stringify(orders));
  window.dispatchEvent(new Event("rl-orders-updated"));
  renderKanban();
}

function orderLocation(order) {
  if (order.customer?.type === "delivery") {
    const address = order.customer.address || {};
    const reference = address.reference ? ` • Ref.: ${address.reference}` : "";
    const phone = order.customer.phone ? ` • Tel.: ${order.customer.phone}` : "";
    return `Delivery • ${address.street || ""}, ${address.number || ""}${reference}${phone}`;
  }
  return `Mesa ${order.customer?.table || "-"} • Restaurante`;
}

function getFilteredOrders() {
  const statusFilter = $("#statusFilter").value;
  const tableFilter = $("#tableFilter").value.trim().toLowerCase();
  const typeFilter = $("#typeFilter").value;
  const search = $("#searchFilter").value.trim().toLowerCase();

  return getOrders()
    .filter((order) => {
      const food = (order.items || []).map((item) => item.name).join(" ").toLowerCase();
      const table = String(order.customer?.table || "").toLowerCase();
      const customer = (order.customer?.name || "").toLowerCase();
      const id = (order.id || "").toLowerCase();
      const phone = (order.customer?.phone || "").toLowerCase();
      const address = [
        order.customer?.address?.street,
        order.customer?.address?.number,
        order.customer?.address?.reference,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const matchesStatus = statusFilter === "todos" || order.status === statusFilter;
      const matchesType = typeFilter === "todos" || order.customer?.type === typeFilter;
      const matchesTable = !tableFilter || table.includes(tableFilter);
      const matchesSearch =
        !search ||
        id.includes(search) ||
        customer.includes(search) ||
        table.includes(search) ||
        phone.includes(search) ||
        address.includes(search) ||
        food.includes(search);
      return matchesStatus && matchesType && matchesTable && matchesSearch;
    })
    .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt));
}

function detectNewOrders() {
  const currentIds = new Set(getOrders().map((order) => order.id));
  const newIds = [...currentIds].filter((id) => !knownOrderIds.has(id));
  knownOrderIds = currentIds;

  if (firstRender) {
    firstRender = false;
    return;
  }
  if (!newIds.length) return;

  newIds.forEach((id) => highlightedOrderIds.add(id));
  $("#liveIndicator").classList.add("alert");
  $("#liveIndicator").textContent = "Novo pedido";
  playNotification();
  setTimeout(() => {
    newIds.forEach((id) => highlightedOrderIds.delete(id));
    $("#liveIndicator").classList.remove("alert");
    $("#liveIndicator").textContent = "Tempo real";
    renderKanban();
  }, 8500);
}

function playNotification() {
  if (!audioReady || !window.AudioContext) return;
  const audioContext = new AudioContext();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.frequency.value = 880;
  gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.12, audioContext.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.28);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.3);
}

function renderKanban() {
  detectNewOrders();
  const filteredOrders = getFilteredOrders();
  const statusFilter = $("#statusFilter").value;
  const columns =
    statusFilter === "todos"
      ? Object.keys(statusMap)
      : Object.keys(statusMap).filter((status) => status === statusFilter);

  $("#kanban").innerHTML = columns
    .map((status) => {
      const orders = filteredOrders.filter((order) => order.status === status);
      return `<section class="column">
        <h2>${statusMap[status].label}<span>${orders.length}</span></h2>
        ${orders.map(orderCard).join("") || '<p class="empty">Sem pedidos.</p>'}
      </section>`;
    })
    .join("");

  $$(".next-status").forEach((button) =>
    button.addEventListener("click", () => updateStatus(button.dataset.id)),
  );
  $$(".history-btn").forEach((button) =>
    button.addEventListener("click", () => openHistory(button.dataset.id)),
  );
  $("#lastUpdate").textContent = `Atualizado em ${new Date().toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function orderCard(order) {
  const next = statusMap[order.status]?.next;
  const statusLabel = statusMap[order.status]?.label || order.status;
  const isNew = highlightedOrderIds.has(order.id) ? " new-order" : "";
  const isMoving = movedOrderIds.has(order.id) ? " status-moving" : "";
  return `<article class="order-card${isNew}${isMoving}">
    <header>
      <strong>${order.id}</strong>
      <small>${fmt(order.createdAt)}</small>
    </header>
    <div class="order-meta">
      <p><strong>${order.customer?.name || "Cliente"}</strong></p>
      <small>${orderLocation(order)}</small>
      <small>Status: ${statusLabel}</small>
    </div>
    <div class="order-items">${(order.items || [])
      .map((item) => `<small>${item.qty}x ${item.name} — ${money(item.price * item.qty)}</small>`)
      .join("")}</div>
    <div class="order-total"><span>Total</span><strong>${money(order.total)}</strong></div>
    <div class="card-actions">
      <button class="history-btn" data-id="${order.id}">Histórico</button>
      ${
        next
          ? `<button class="next-status" data-id="${order.id}">${statusMap[order.status].nextLabel}</button>`
          : "<button disabled>Finalizado</button>"
      }
    </div>
  </article>`;
}

function updateStatus(id) {
  const orders = getOrders();
  const order = orders.find((item) => item.id === id);
  if (!order) return;
  const next = statusMap[order.status]?.next;
  if (!next) return;

  const now = new Date().toISOString();
  order.status = next;
  order.updatedAt = now;
  order.history = order.history || [];
  order.history.push({
    at: now,
    status: next,
    by: "Balcão",
    note: `Status alterado para ${statusMap[next].label}`,
  });
  movedOrderIds.add(id);
  saveOrders(orders);
  setTimeout(() => {
    movedOrderIds.delete(id);
    renderKanban();
  }, 700);
}

function openHistory(id) {
  const order = getOrders().find((item) => item.id === id);
  if (!order) return;
  $("#modalTitle").textContent = `Histórico do pedido ${id}`;
  $("#orderHistory").innerHTML = `<div class="timeline">${(order.history || [])
    .map(
      (item) =>
        `<article><strong>${fmt(item.at)}</strong><p>${item.note}</p><small>Status: ${statusMap[item.status]?.label || item.status} • Responsável: ${item.by || "Sistema"}</small></article>`,
    )
    .join("")}</div>`;
  $("#historyModal").classList.remove("hidden");
}

["statusFilter", "tableFilter", "typeFilter", "searchFilter"].forEach((id) =>
  $(`#${id}`).addEventListener("input", renderKanban),
);

document.addEventListener(
  "pointerdown",
  () => {
    audioReady = true;
  },
  { once: true },
);
$("#closeModal").addEventListener("click", () => $("#historyModal").classList.add("hidden"));
window.addEventListener("storage", renderKanban);
window.addEventListener("rl-orders-updated", renderKanban);
setInterval(renderKanban, 2500);
renderKanban();
