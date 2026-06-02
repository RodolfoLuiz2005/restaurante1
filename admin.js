const ADMIN_PASSWORD = "987654329";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);
const money = (value) =>
  Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmt = (iso) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

const statusMap = {
  novo: { label: "Novos" },
  preparo: { label: "Em preparo" },
  pronto: { label: "Prontos" },
  entregue: { label: "Entregues" },
};

let dashboardRevenueChart = null;
let monthlyRevenueChart = null;
let salesTypeChart = null;
let lastChartsSignature = "";
let lastSalesTypeSignature = "";
let currentView = "dashboard";
let selectedImageData = "";
let editingProductId = null;

function getOrders() {
  return JSON.parse(localStorage.getItem("rl_orders") || "[]");
}

function saveOrders(orders) {
  localStorage.setItem("rl_orders", JSON.stringify(orders));
  renderAll();
}

function getMenu() {
  return JSON.parse(localStorage.getItem("rl_menu") || "[]");
}

function saveMenu(menu) {
  localStorage.setItem("rl_menu", JSON.stringify(menu));
  renderAll();
}

function getFinanceResetAt() {
  return localStorage.getItem(`rl_finance_reset_${currentMonthKey()}`) || "";
}

function currentMonthKey() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
}

function isCurrentMonth(iso) {
  return iso?.slice(0, 7) === currentMonthKey();
}

function isToday(iso) {
  return new Date(iso).toDateString() === new Date().toDateString();
}

function getMonthOrders() {
  return getOrders().filter((order) => isCurrentMonth(order.createdAt));
}

function getFinancialMonthOrders() {
  const resetAt = getFinanceResetAt();
  return getMonthOrders().filter((order) => !resetAt || new Date(order.createdAt) > new Date(resetAt));
}

function getTodayOrders() {
  return getOrders().filter((order) => isToday(order.createdAt));
}

function getMonthRevenue() {
  return getFinancialMonthOrders().reduce((sum, order) => sum + Number(order.total || 0), 0);
}

function getValidSalesOrders() {
  return getFinancialMonthOrders().filter((order) => {
    const total = Number(order.total || 0);
    const type = order.customer?.type;
    return (
      Array.isArray(order.items) &&
      order.items.length > 0 &&
      Number.isFinite(total) &&
      total > 0 &&
      (type === "restaurante" || type === "delivery") &&
      order.status !== "cancelado"
    );
  });
}

function getSalesTypeCounts() {
  const orders = getValidSalesOrders();
  return {
    restaurantCount: orders.filter((order) => order.customer?.type === "restaurante").length,
    deliveryCount: orders.filter((order) => order.customer?.type === "delivery").length,
  };
}

function getTopProductRows(limit = 5) {
  const counts = {};
  getFinancialMonthOrders().forEach((order) => {
    (order.items || []).forEach((item) => {
      counts[item.name] = (counts[item.name] || 0) + Number(item.qty || 0);
    });
  });
  return Object.entries(counts)
    .sort((first, second) => second[1] - first[1])
    .slice(0, limit);
}

function ensureSeedData() {
  if (getMenu().length) return;
  const seed = [
    { id: crypto.randomUUID(), category: "Café da Manhã", name: "Café Nordestino", desc: "Cuscuz, ovos mexidos, queijo coalho e café coado.", price: 29.9, img: "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=900&q=80" },
    { id: crypto.randomUUID(), category: "Almoço", name: "Bife à Parmegiana", desc: "Bife empanado, molho artesanal, queijo e arroz da casa.", price: 54.9, img: "https://images.unsplash.com/photo-1633436375795-12b3b339712f?auto=format&fit=crop&w=900&q=80" },
    { id: crypto.randomUUID(), category: "Jantar", name: "Massa da Casa", desc: "Massa cremosa com molho especial, ervas e parmesão.", price: 47.9, img: "https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=900&q=80" },
    { id: crypto.randomUUID(), category: "Bebidas", name: "Guaraná Lata", desc: "Guaraná gelado 350ml.", price: 7.9, img: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=900&q=80" },
  ];
  saveMenu(seed);
}

function requireLogin() {
  if (sessionStorage.getItem("rl_admin_logged") !== "true") return;
  $("#loginScreen").classList.add("hidden");
  $("#adminApp").classList.remove("hidden");
}

function setView(view) {
  currentView = view;
  $$(".view").forEach((element) => element.classList.add("hidden"));
  $$(".nav-link").forEach((element) =>
    element.classList.toggle("active", element.dataset.view === view),
  );
  const titles = {
    dashboard: "Dashboard",
    menu: "Cardápio diário",
    finance: "Financeiro",
    history: "Auditoria",
  };
  $("#pageTitle").textContent = titles[view];
  $(`#${view}View`).classList.remove("hidden");
  renderAll();
}

function renderMetrics() {
  const monthOrders = getMonthOrders();
  const financialOrders = getFinancialMonthOrders();
  const todayOrders = getTodayOrders();
  const revenue = getMonthRevenue();
  const resetAt = getFinanceResetAt();
  const financialTodayOrders = todayOrders.filter(
    (order) => !resetAt || new Date(order.createdAt) > new Date(resetAt),
  );
  const todayRevenue = financialTodayOrders.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const avg = financialOrders.length ? revenue / financialOrders.length : 0;

  $("#monthOrderCount").textContent = monthOrders.length;
  $("#monthRevenue").textContent = money(revenue);
  $("#monthOrders").textContent = `${monthOrders.length} pedidos`;
  $("#todayOrders").textContent = todayOrders.length;
  $("#avgTicket").textContent = money(avg);
  $("#financeMonthTotal").textContent = money(revenue);
  $("#financeTodayTotal").textContent = money(todayRevenue);
  $("#financeOrderCount").textContent = financialOrders.length;
  $("#financeAvgTicket").textContent = money(avg);
}

function groupRevenueByDay() {
  const totalDays = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const data = Array.from({ length: totalDays }, (_, index) => ({
    day: String(index + 1).padStart(2, "0"),
    total: 0,
  }));
  getMonthOrders().forEach((order) => {
    const dayIndex = new Date(order.createdAt).getDate() - 1;
    data[dayIndex].total += Number(order.total || 0);
  });
  return data;
}

function renderCharts() {
  if (!window.Chart) return;
  const revenue = groupRevenueByDay();
  const { restaurantCount, deliveryCount } = getSalesTypeCounts();
  const labels = revenue.map((item) => item.day);
  const revenueData = revenue.map((item) => item.total);
  const chartsSignature = JSON.stringify({
    labels,
    revenueData,
    view: currentView,
  });
  const lineOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: "#fff2dc" } } },
    scales: {
      x: { ticks: { color: "#c9a984" }, grid: { color: "rgba(255,242,220,.08)" } },
      y: { ticks: { color: "#c9a984" }, grid: { color: "rgba(255,242,220,.08)" } },
    },
  };
  const lineDataset = {
    label: "Renda diária",
    data: revenueData,
    tension: 0.35,
    fill: true,
    borderColor: "#d69655",
    backgroundColor: "rgba(214,150,85,.18)",
  };

  if (currentView === "dashboard") {
    renderSalesTypeChart(restaurantCount, deliveryCount);
  }

  if (chartsSignature === lastChartsSignature) {
    [dashboardRevenueChart, monthlyRevenueChart, salesTypeChart].forEach((chart) => chart?.resize());
    return;
  }

  lastChartsSignature = chartsSignature;

  if (currentView === "dashboard") {
    dashboardRevenueChart = renderLineChart(dashboardRevenueChart, $("#revenueChart"), labels, lineDataset, lineOptions);
  }

  if (currentView === "finance") {
    monthlyRevenueChart = renderLineChart(monthlyRevenueChart, $("#financeChart"), labels, { ...lineDataset }, lineOptions);
  }
}

function renderLineChart(chartInstance, canvas, labels, dataset, options) {
  if (!canvas || !canvas.offsetParent) return chartInstance;
  if (chartInstance) {
    chartInstance.data.labels = labels;
    chartInstance.data.datasets[0].data = dataset.data;
    chartInstance.update("none");
    chartInstance.resize();
    return chartInstance;
  }
  const existingChart = Chart.getChart(canvas);
  if (existingChart) {
    existingChart.destroy();
  }
  return new Chart(canvas, {
    type: "line",
    data: { labels, datasets: [dataset] },
    options,
  });
}

function renderSalesTypeChart(restaurantCount, deliveryCount) {
  const canvas = $("#typeChart");
  const emptyMessage = $("#salesTypeEmpty");
  if (!canvas || !canvas.offsetParent) return;

  const safeRestaurantCount = Number.isFinite(restaurantCount) ? restaurantCount : 0;
  const safeDeliveryCount = Number.isFinite(deliveryCount) ? deliveryCount : 0;
  const hasSales = safeRestaurantCount + safeDeliveryCount > 0;
  const salesTypeSignature = JSON.stringify([safeRestaurantCount, safeDeliveryCount]);

  emptyMessage.classList.toggle("hidden", hasSales);

  if (salesTypeSignature === lastSalesTypeSignature && salesTypeChart) {
    salesTypeChart.resize();
    return;
  }
  lastSalesTypeSignature = salesTypeSignature;

  if (salesTypeChart) {
    salesTypeChart.destroy();
  }

  const existingChart = Chart.getChart(canvas);
  if (existingChart) {
    existingChart.destroy();
  }

  salesTypeChart = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels: ["Restaurante", "Delivery"],
      datasets: [{
        data: [safeRestaurantCount, safeDeliveryCount],
        backgroundColor: ["#d69655", "#7891a5"],
        borderColor: "rgba(255,242,220,.12)",
        borderWidth: 2,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: "#fff2dc" } } },
    },
  });
}

function renderTopProducts() {
  const rows = getTopProductRows();
  $("#topProducts").innerHTML = rows.length
    ? rows
        .map(
          ([name, qty], index) =>
            `<div class="rank-row"><span>${index + 1}. ${name}</span><strong>${qty}</strong></div>`,
        )
        .join("")
    : "<p>Nenhuma venda neste mês.</p>";
}

function renderStatusSummary() {
  const orders = getMonthOrders();
  $("#statusSummary").innerHTML = Object.entries(statusMap)
    .map(([status, meta]) => {
      const count = orders.filter((order) => order.status === status).length;
      return `<div class="status-row"><span>${meta.label}</span><strong>${count}</strong></div>`;
    })
    .join("");
}

function renderLatestOrders() {
  const orders = getOrders()
    .slice()
    .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))
    .slice(0, 6);
  $("#latestOrders").innerHTML = orders.length
    ? orders
        .map((order) => {
          const location =
            order.customer?.type === "delivery"
              ? "Delivery"
              : `Mesa ${order.customer?.table || "-"}`;
          return `<button class="latest-row" data-id="${order.id}">
            <strong>${order.id} • ${order.customer?.name || "Cliente"}</strong>
            <p>${location} • ${statusMap[order.status]?.label || order.status} • ${money(order.total)}</p>
            <small>${fmt(order.createdAt)}</small>
          </button>`;
        })
        .join("")
    : "<p>Nenhum pedido recebido ainda.</p>";
  $$(".latest-row").forEach((button) =>
    button.addEventListener("click", () => openHistory(button.dataset.id)),
  );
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

function renderAudit() {
  const entries = [];
  getOrders().forEach((order) =>
    (order.history || []).forEach((item) => entries.push({ order: order.id, ...item })),
  );
  entries.sort((first, second) => new Date(second.at) - new Date(first.at));
  $("#auditList").innerHTML = entries.length
    ? entries
        .map(
          (item) =>
            `<div class="audit-row"><strong>${fmt(item.at)}</strong><span>${item.order} — ${item.note}</span><small>${item.by || "Sistema"}</small></div>`,
        )
        .join("")
    : "<p>Nenhuma alteração registrada.</p>";
}

function renderMenuAdmin() {
  const menu = getMenu();
  $("#adminMenuList").innerHTML =
    menu
      .map(
        (item) =>
          `<div class="menu-admin-item"><img src="${item.img || "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=400&q=80"}" alt=""><div><strong>${item.name}</strong><br><small>${item.category} • ${money(Number(item.price))}</small><p>${item.desc}</p></div><div class="menu-item-actions"><button class="edit-product" data-id="${item.id}">Editar</button><button class="remove-product" data-id="${item.id}">Remover</button></div></div>`,
      )
      .join("") || "<p>Nenhum item cadastrado.</p>";
  $$(".edit-product").forEach((button) =>
    button.addEventListener("click", () => {
      const item = menu.find((product) => product.id === button.dataset.id);
      if (!item) return;
      setMenuFormMode(item);
      $("#menuForm").scrollIntoView({ behavior: "smooth", block: "start" });
    }),
  );
  $$(".remove-product").forEach((button) =>
    button.addEventListener("click", () => {
      if (!confirm("Remover este item do cardápio?")) return;
      saveMenu(menu.filter((item) => item.id !== button.dataset.id));
      if (editingProductId === button.dataset.id) setMenuFormMode();
    }),
  );
}

function resetImagePreview() {
  selectedImageData = "";
  $("#imagePreview").innerHTML = "<span>Prévia</span>";
}

function setMenuFormMode(item = null) {
  editingProductId = item?.id || null;
  $("#productName").value = item?.name || "";
  $("#productCategory").value = item?.category || "Café da Manhã";
  $("#productPrice").value = item?.price ?? "";
  $("#productDesc").value = item?.desc || "";
  $("#productSubmitBtn").textContent = item ? "Salvar alterações" : "Adicionar item";
  $("#cancelEditBtn").classList.toggle("hidden", !item);
  selectedImageData = "";

  if (item?.img) {
    $("#imagePreview").innerHTML = `<img src="${item.img}" alt="Imagem atual do prato">`;
  } else {
    resetImagePreview();
  }
}

function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const maxSize = 1200;
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      };
      image.onerror = reject;
      image.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function handleImageUpload(event) {
  const file = event.target.files?.[0];
  if (!file) {
    resetImagePreview();
    return;
  }
  if (!file.type.startsWith("image/")) {
    alert("Selecione um arquivo de imagem.");
    event.target.value = "";
    resetImagePreview();
    return;
  }
  selectedImageData = await resizeImage(file);
  $("#imagePreview").innerHTML = `<img src="${selectedImageData}" alt="Prévia da imagem selecionada">`;
}

function generateFinancePdf() {
  const pdfLib = window.jspdf?.jsPDF;
  if (!pdfLib) {
    alert("Biblioteca de PDF ainda não carregou. Tente novamente em alguns segundos.");
    return;
  }
  const doc = new pdfLib();
  const monthOrders = getFinancialMonthOrders();
  const todayOrders = getTodayOrders();
  const resetAt = getFinanceResetAt();
  const monthRevenue = getMonthRevenue();
  const todayRevenue = todayOrders
    .filter((order) => !resetAt || new Date(order.createdAt) > new Date(resetAt))
    .reduce((sum, order) => sum + Number(order.total || 0), 0);
  const avg = monthOrders.length ? monthRevenue / monthOrders.length : 0;
  const topRows = getTopProductRows(8);
  const generatedAt = new Date().toLocaleString("pt-BR", { dateStyle: "full", timeStyle: "short" });

  doc.setTextColor(36, 16, 6);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("RL Restaurante", 14, 18);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Resumo financeiro gerado em ${generatedAt}`, 14, 26);

  const summary = [
    ["Total vendido no mês", money(monthRevenue)],
    ["Total vendido no dia", money(todayRevenue)],
    ["Quantidade de pedidos", String(monthOrders.length)],
    ["Ticket médio", money(avg)],
  ];
  let y = 42;
  doc.setFontSize(12);
  summary.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold");
    doc.text(label, 14, y);
    doc.setFont("helvetica", "normal");
    doc.text(value, 86, y);
    y += 10;
  });

  y += 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("Pedidos por status", 14, y);
  y += 10;
  Object.entries(statusMap).forEach(([status, meta]) => {
    const count = monthOrders.filter((order) => order.status === status).length;
    doc.setFont("helvetica", "normal");
    doc.text(meta.label, 14, y);
    doc.text(String(count), 86, y);
    y += 8;
  });

  y += 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("Principais produtos vendidos", 14, y);
  y += 10;
  doc.setFontSize(11);
  if (!topRows.length) {
    doc.setFont("helvetica", "normal");
    doc.text("Sem produtos vendidos no mês atual.", 14, y);
  } else {
    topRows.forEach(([name, qty], index) => {
      doc.setFont("helvetica", "normal");
      doc.text(`${index + 1}. ${name}`, 14, y);
      doc.text(`${qty} un.`, 170, y, { align: "right" });
      y += 8;
    });
  }

  doc.save(`financeiro-rl-${currentMonthKey()}.pdf`);
}

$("#loginForm").addEventListener("submit", (event) => {
  event.preventDefault();
  if ($("#adminPassword").value === ADMIN_PASSWORD) {
    sessionStorage.setItem("rl_admin_logged", "true");
    $("#loginScreen").classList.add("hidden");
    $("#adminApp").classList.remove("hidden");
    renderAll();
  } else {
    alert("Senha incorreta.");
  }
});

$$(".nav-link").forEach((link) =>
  link.addEventListener("click", (event) => {
    event.preventDefault();
    setView(link.dataset.view);
  }),
);

$("#productImageFile").addEventListener("change", handleImageUpload);

$("#menuForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const menu = getMenu();
  const existingItem = menu.find((item) => item.id === editingProductId);
  const product = {
    id: editingProductId || crypto.randomUUID(),
    name: $("#productName").value.trim(),
    category: $("#productCategory").value,
    price: Number($("#productPrice").value),
    img:
      selectedImageData ||
      existingItem?.img ||
      "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80",
    desc: $("#productDesc").value.trim(),
  };

  if (editingProductId) {
    saveMenu(menu.map((item) => (item.id === editingProductId ? product : item)));
  } else {
    menu.unshift(product);
    saveMenu(menu);
  }
  event.target.reset();
  setMenuFormMode();
});

$("#cancelEditBtn").addEventListener("click", () => {
  $("#menuForm").reset();
  setMenuFormMode();
});

$("#resetMonthlyBtn").addEventListener("click", () => {
  const password = prompt("Digite a senha do administrador para resetar o rendimento mensal:");
  if (password !== ADMIN_PASSWORD) return alert("Senha incorreta.");
  if (!confirm("Isso zerará o rendimento financeiro do mês atual sem apagar pedidos ou produtos. Continuar?")) return;
  localStorage.setItem(`rl_finance_reset_${currentMonthKey()}`, new Date().toISOString());
  lastChartsSignature = "";
  renderAll();
  alert("Rendimento mensal redefinido.");
});

$("#downloadPdfBtn").addEventListener("click", generateFinancePdf);
$("#closeModal").addEventListener("click", () => $("#historyModal").classList.add("hidden"));

function renderAll() {
  if (sessionStorage.getItem("rl_admin_logged") !== "true") return;
  renderMetrics();
  renderMenuAdmin();
  renderTopProducts();
  renderStatusSummary();
  renderLatestOrders();
  renderAudit();
  renderCharts();
}

window.addEventListener("storage", renderAll);
setInterval(renderAll, 2500);
ensureSeedData();
requireLogin();
renderAll();
