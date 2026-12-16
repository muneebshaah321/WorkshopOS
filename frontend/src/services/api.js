import {
  ensureMockDataSeeded,
  getItems,
  saveItems,
  getItemById,
  addItem,
  updateItem,
  deleteItem,
  getAllFleetVehicles,
  saveFleetVehicle,
  deleteFleetVehicle,
  KEYS,
  DEFAULT_USER,
  DEFAULT_SUPER_ADMIN
} from "./mockStorage";
import { parsePhone, DEFAULT_COUNTRY } from "../data/geoData";

// Always initialize local mock database on boot
ensureMockDataSeeded();

/** Helper to simulate short async latency (10-30ms) */
const delay = (ms = 15) => new Promise((resolve) => setTimeout(resolve, ms));

/** Helper to normalize endpoint path */
function normalizePath(url) {
  let path = String(url || "").trim();
  // Strip origin or base URL if present
  path = path.replace(/^https?:\/\/[^/]+/i, "");
  path = path.replace(/^\/?api\/?/, "/");
  if (!path.startsWith("/")) path = "/" + path;
  return path.split("?")[0];
}

/** Helper to extract query parameters from URL or config */
function extractParams(url, config) {
  const params = { ...(config?.params || {}) };
  if (url && url.includes("?")) {
    const qs = url.split("?")[1];
    const sp = new URLSearchParams(qs);
    for (const [k, v] of sp.entries()) {
      if (params[k] === undefined) params[k] = v;
    }
  }
  return params;
}

/** Helper to wrap API responses in Axios-compatible format */
function createResponse(data, status = 200) {
  return {
    data,
    status,
    statusText: status >= 200 && status < 300 ? "OK" : "Error",
    headers: { "content-type": "application/json" },
    config: {},
  };
}

/* =========================================================
   VEHICLE TRACKING (check-in / service / handover)

   Vehicles live inside their client record. These helpers merge
   tracking fields (shopStatus, entryAt, exitAt) into the embedded
   vehicle without touching its other data.
   ========================================================= */
const SHOP_STATUS = {
  IN_SHOP: "In Shop",
  IN_SERVICE: "In Service",
  READY: "Ready for Pickup",
  CHECKED_OUT: "Checked Out",
};

function setVehicleShopFields(fleetId, patch) {
  if (!fleetId) return null;
  const clients = getItems(KEYS.CLIENTS);
  for (const c of clients) {
    const list = Array.isArray(c.vehicles) ? c.vehicles : [];
    const idx = list.findIndex((v) => String(v._id || v.id) === String(fleetId));
    if (idx > -1) {
      list[idx] = { ...list[idx], ...patch, updatedAt: new Date().toISOString() };
      saveItems(KEYS.CLIENTS, clients);
      return list[idx];
    }
  }
  return null;
}

/** Vehicle checks in when a work order is raised for it */
function vehicleCheckIn(fleetId) {
  if (!fleetId) return;
  const clients = getItems(KEYS.CLIENTS);
  for (const c of clients) {
    const list = Array.isArray(c.vehicles) ? c.vehicles : [];
    const v = list.find((x) => String(x._id || x.id) === String(fleetId));
    if (v) {
      // Already in the shop on an active visit — keep the original entry time
      if ([SHOP_STATUS.IN_SHOP, SHOP_STATUS.IN_SERVICE].includes(v.shopStatus) && v.entryAt) return;
      setVehicleShopFields(fleetId, { shopStatus: SHOP_STATUS.IN_SHOP, entryAt: new Date().toISOString(), exitAt: null });
      return;
    }
  }
}

/** Estimate approved → workshop actively working on the vehicle */
function vehicleInService(fleetId) {
  setVehicleShopFields(fleetId, { shopStatus: SHOP_STATUS.IN_SERVICE });
}

/** All jobs done → waiting for the customer to collect */
function vehicleReadyForPickup(fleetId) {
  setVehicleShopFields(fleetId, { shopStatus: SHOP_STATUS.READY });
}

/** Gate pass completed → vehicle left the workshop */
function vehicleCheckOut(fleetId) {
  if (!fleetId) return;
  setVehicleShopFields(fleetId, { shopStatus: SHOP_STATUS.CHECKED_OUT, exitAt: new Date().toISOString() });
}

/** Main Mock Handler */
async function handleMockRequest(method, url, requestBody = null, config = {}) {
  await delay(15);
  const path = normalizePath(url);
  const params = extractParams(url, config);

  // ---------------- AUTH ENDPOINTS ----------------
  if (path === "/auth/login" || path === "/admin/auth/login") {
    const email = requestBody?.email || "owner@workshopos.com";
    const isSuper = email.includes("superadmin") || path.startsWith("/admin");
    const user = isSuper ? DEFAULT_SUPER_ADMIN : {
      ...DEFAULT_USER,
      email: email.trim().toLowerCase(),
    };
    return createResponse({
      token: `mock_jwt_token_${Date.now()}`,
      user,
      admin: user,
      access: {
        accessType: "subscription",
        isValid: true,
        expiresAt: "2028-12-31T23:59:59.000Z",
      },
    });
  }

  if (path === "/auth/signup/send-code" || path === "/auth/forgot-password/send-code" || path === "/auth/forgot-password") {
    return createResponse({ message: "Verification code sent to your email." });
  }

  if (path === "/auth/signup/confirm-code" || path === "/auth/forgot-password/confirm-code") {
    return createResponse({ verificationToken: `mock_verify_token_${Date.now()}` });
  }

  if (path === "/auth/signup") {
    const newUser = {
      _id: `usr_${Date.now()}`,
      id: `usr_${Date.now()}`,
      name: requestBody?.name || "Workshop Owner",
      email: requestBody?.email || "owner@workshopos.com",
      role: "owner",
      company: {
        _id: `comp_${Date.now()}`,
        name: "My Workshop",
        workshopName: "My Workshop OS",
        status: "active",
        plan: "Pro",
      },
      permissions: {},
    };
    return createResponse({
      token: `mock_jwt_token_${Date.now()}`,
      user: newUser,
      access: {
        accessType: "subscription",
        isValid: true,
        expiresAt: "2028-12-31T23:59:59.000Z",
      },
    });
  }

  if (path === "/auth/forgot-password/reset" || path === "/auth/reset-password") {
    return createResponse({
      token: `mock_jwt_token_${Date.now()}`,
      user: DEFAULT_USER,
      message: "Password reset successful.",
    });
  }

  if (path === "/auth/me" || path === "/admin/auth/me") {
    let savedUser = null;
    try {
      const raw = localStorage.getItem("workshop_user");
      if (raw) savedUser = JSON.parse(raw);
    } catch (_) {}
    return createResponse({
      user: savedUser || DEFAULT_USER,
      admin: DEFAULT_SUPER_ADMIN,
      access: {
        accessType: "subscription",
        isValid: true,
        expiresAt: "2028-12-31T23:59:59.000Z",
        trialExpiresAt: null,
      },
    });
  }

  if (path === "/auth/logout" || path === "/admin/auth/logout") {
    return createResponse({ success: true, message: "Logged out." });
  }

  // ---------------- SUBSCRIPTIONS ----------------
  if (path === "/subscriptions/me") {
    return createResponse({
      // Legacy flat fields (kept for older consumers)
      plan: "Pro",
      status: "active",
      type: "subscription",
      isTrial: false,
      expiresAt: "2028-12-31T23:59:59.000Z",
      timeRemainingMs: 86400000000,
      userLimit: 15,
      activeUsers: 3,
      price: 99,
      currency: "USD",
      companyName: "Apex Auto Care",
      // Structured shape expected by Billing page + Dashboard subscription card
      access: { accessType: "subscription", trialExpiresAt: null },
      subscription: { seats: 15, status: "active", expiryDate: "2028-12-31T23:59:59.000Z", durationMonths: 12 },
      usage: { seats: 15, usersUsed: 3 },
    });
  }

  if (path === "/subscriptions/plan") {
    return createResponse({
      name: "Pro Garage",
      price: 99,
      pricePerUser: 99,
      currency: "USD",
      interval: "month",
      features: [
        "Unlimited Clients & Registered Vehicles",
        "Smart Inventory & Stock Movement Alerts",
        "Full Repair & Work Order Management",
        "Invoicing & Estimates",
        "Multi-Technician Time Tracking",
        "Vehicle Gate Passes & Exits",
        "Priority Support",
      ],
    });
  }

  if (path.startsWith("/subscriptions/")) {
    return createResponse({ success: true, message: "Subscription active." });
  }

  // ---------------- DASHBOARD STATS ----------------
  if (path === "/dashboard/stats" || path === "/admin/dashboard/stats") {
    const clients = getItems(KEYS.CLIENTS);
    const fleet = getAllFleetVehicles();
    const models = getItems(KEYS.MODELS);
    const manufacturers = getItems(KEYS.MANUFACTURERS);
    const products = getItems(KEYS.PRODUCTS);
    const repairs = getItems(KEYS.REPAIRS);
    const companies = getItems(KEYS.COMPANIES);
    const users = getItems(KEYS.USERS);
    const invoices = getItems(KEYS.INVOICES);

    const paidInvoices = invoices.filter((i) => i.payment_status === "paid");
    const monthlyRevenue = paidInvoices.reduce((sum, i) => sum + Number(i.paid_amount || i.total_amount || 0), 0);

    return createResponse({
      stats: {
        totalClients: clients.length,
        totalFleet: fleet.length,
        totalVehicles: fleet.length,
        totalProducts: products.length,
        totalRepairs: repairs.length,
        totalCompanies: companies.length,
        totalUsers: users.length,
        activeSubscriptions: 3,
        trialCompanies: 1,
        expiredSubscriptions: 0,
        monthlyRevenue: monthlyRevenue || 12850,
      },
      counts: {
        clients: clients.length,
        fleet: fleet.length,
        models: models.length,
        manufacturers: manufacturers.length,
        products: products.length,
        repairing: repairs.length,
      },
      recentCompanies: companies.slice(0, 5),
      recentSubscriptions: [
        { _id: "sub_1", companyName: "Apex Auto Care", plan: "Pro", amount: 99, date: "2026-10-01", status: "Paid" },
        { _id: "sub_2", companyName: "Precision Motor Works", plan: "Pro", amount: 99, date: "2026-10-15", status: "Paid" },
      ],
      growth: [
        { month: "Jun", companies: 1, revenue: 99 },
        { month: "Jul", companies: 2, revenue: 198 },
        { month: "Aug", companies: 2, revenue: 198 },
        { month: "Sep", companies: 3, revenue: 297 },
        { month: "Oct", companies: 4, revenue: 396 },
      ],
    });
  }

  // ---------------- CLIENTS (CLIENT INFO) ----------------
  if (path === "/clients") {
    if (method === "GET") {
      let list = getItems(KEYS.CLIENTS);
      const search = (params.search || params.q || "").toLowerCase().trim();
      if (search) {
        list = list.filter((c) =>
          c.name?.toLowerCase().includes(search) ||
          c.email?.toLowerCase().includes(search) ||
          c.phone?.toLowerCase().includes(search) ||
          c.city?.toLowerCase().includes(search) ||
          (c.vehicles || []).some((v) =>
            v.registrationNumber?.toLowerCase().includes(search) ||
            v.make?.toLowerCase().includes(search) ||
            v.model?.toLowerCase().includes(search)
          )
        );
      }
      return createResponse({
        clients: list,
        items: list,
        data: list,
        total: list.length,
        pagination: { page: 1, pages: 1, total: list.length, limit: 100 },
      });
    }

    if (method === "POST") {
      const created = addItem(KEYS.CLIENTS, requestBody);
      // Synchronize fleet
      if (Array.isArray(created.vehicles)) {
        created.vehicles.forEach((v) => {
          saveFleetVehicle({ ...v, clientId: created._id, clientName: created.name });
        });
      }
      return createResponse(created, 201);
    }
  }

  const clientMatch = path.match(/^\/clients\/([^/]+)$/);
  if (clientMatch) {
    const id = clientMatch[1];
    if (method === "GET") {
      const found = getItemById(KEYS.CLIENTS, id);
      return found ? createResponse(found) : createResponse({ message: "Client not found" }, 404);
    }
    if (method === "PUT") {
      const updated = updateItem(KEYS.CLIENTS, id, requestBody);
      if (Array.isArray(updated?.vehicles)) {
        updated.vehicles.forEach((v) => {
          saveFleetVehicle({ ...v, clientId: updated._id, clientName: updated.name });
        });
      }
      return createResponse(updated);
    }
    if (method === "DELETE") {
      deleteItem(KEYS.CLIENTS, id);
      return createResponse({ success: true, message: "Client removed." });
    }
  }

  // ---------------- FLEET & VEHICLES ----------------
  if (path === "/fleet" || path === "/fleets") {
    if (method === "GET") {
      let vehicles = getAllFleetVehicles();
      const search = (params.search || params.q || "").toLowerCase().trim();
      if (search) {
        vehicles = vehicles.filter((v) =>
          v.registrationNumber?.toLowerCase().includes(search) ||
          v.make?.toLowerCase().includes(search) ||
          v.model?.toLowerCase().includes(search) ||
          v.clientName?.toLowerCase().includes(search)
        );
      }
      return createResponse({
        fleet: vehicles,
        fleets: vehicles,
        vehicles,
        items: vehicles,
        data: vehicles,
        total: vehicles.length,
        pagination: { page: 1, pages: 1, total: vehicles.length, limit: 100 },
      });
    }

    if (method === "POST") {
      const saved = saveFleetVehicle(requestBody);
      return createResponse(saved, 201);
    }
  }

  const fleetMatch = path.match(/^\/(?:fleet|fleets)\/([^/]+)$/);
  if (fleetMatch) {
    const id = fleetMatch[1];
    if (method === "GET") {
      const all = getAllFleetVehicles();
      const found = all.find((v) => String(v._id || v.id) === String(id));
      return found ? createResponse(found) : createResponse({ message: "Vehicle not found" }, 404);
    }
    if (method === "PUT") {
      const saved = saveFleetVehicle({ ...requestBody, _id: id });
      return createResponse(saved);
    }
    if (method === "DELETE") {
      deleteFleetVehicle(id);
      return createResponse({ success: true, message: "Vehicle deleted." });
    }
  }

  // ---------------- MANUFACTURERS ----------------
  if (path === "/manufacturers") {
    if (method === "GET") {
      let items = getItems(KEYS.MANUFACTURERS);
      const q = (params.search || params.q || "").toLowerCase().trim();
      if (q) items = items.filter((m) => m.name?.toLowerCase().includes(q));
      return createResponse({
        manufacturers: items,
        items,
        data: items,
        total: items.length,
      });
    }
    if (method === "POST") return createResponse(addItem(KEYS.MANUFACTURERS, requestBody), 201);
  }
  const mfrMatch = path.match(/^\/manufacturers\/([^/]+)$/);
  if (mfrMatch) {
    const id = mfrMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.MANUFACTURERS, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.MANUFACTURERS, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.MANUFACTURERS, id) });
  }

  // ---------------- MODELS ----------------
  if (path === "/models") {
    if (method === "GET") {
      let items = getItems(KEYS.MODELS);
      const q = (params.search || params.q || "").toLowerCase().trim();
      if (q) items = items.filter((m) => m.name?.toLowerCase().includes(q));
      return createResponse({ models: items, items, data: items, total: items.length });
    }
    if (method === "POST") return createResponse(addItem(KEYS.MODELS, requestBody), 201);
  }
  const mdlMatch = path.match(/^\/models\/([^/]+)$/);
  if (mdlMatch) {
    const id = mdlMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.MODELS, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.MODELS, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.MODELS, id) });
  }

  // ---------------- PRODUCTS & INVENTORY ----------------
  if (path === "/products") {
    if (method === "GET") {
      let items = getItems(KEYS.PRODUCTS);
      const q = (params.search || params.q || "").toLowerCase().trim();
      if (q) items = items.filter((p) => p.name?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q));
      return createResponse({ products: items, items, data: items, total: items.length });
    }
    if (method === "POST") return createResponse(addItem(KEYS.PRODUCTS, requestBody), 201);
  }
  const prodMatch = path.match(/^\/products\/([^/]+)$/);
  if (prodMatch) {
    const id = prodMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.PRODUCTS, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.PRODUCTS, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.PRODUCTS, id) });
  }

  // Inventory Dashboard
  if (path === "/inventory/dashboard") {
    const products = getItems(KEYS.PRODUCTS);
    const lowStockItems = products.filter((p) => (p.stockQuantity ?? 0) <= (p.minimumStockLevel ?? 5));
    const stats = {
      totalItems: products.reduce((sum, p) => sum + (Number(p.stockQuantity) || 0), 0),
      totalValue: products.reduce((sum, p) => sum + ((Number(p.stockQuantity) || 0) * (Number(p.costPrice) || 0)), 0),
      lowStockCount: products.filter((p) => (p.stockQuantity ?? 0) > 0 && (p.stockQuantity ?? 0) <= (p.minimumStockLevel ?? 5)).length,
      outOfStockCount: products.filter((p) => (p.stockQuantity ?? 0) <= 0).length,
    };
    return createResponse({ success: true, stats, lowStockItems });
  }

  // Inventory Products list
  if (path === "/inventory/products") {
    let products = getItems(KEYS.PRODUCTS);
    const categories = Array.from(new Set(products.map((p) => p.category).filter(Boolean)));
    const q = (params.search || "").toLowerCase().trim();
    if (q) products = products.filter((p) => p.name?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q));
    if (params.category && params.category !== "all") products = products.filter((p) => p.category === params.category);
    if (params.type) products = products.filter((p) => p.type === params.type);

    return createResponse({
      success: true,
      products,
      categories,
      pagination: { page: 1, pages: 1, total: products.length, limit: 100 },
    });
  }

  // Inventory Alerts
  if (path === "/inventory/alerts") {
    const products = getItems(KEYS.PRODUCTS);
    const outOfStock = products.filter((p) => (p.stockQuantity ?? 0) <= 0);
    const lowStock = products.filter((p) => (p.stockQuantity ?? 0) > 0 && (p.stockQuantity ?? 0) <= (p.minimumStockLevel ?? 5));
    return createResponse({
      alerts: { outOfStock, lowStock },
      outOfStock,
      lowStock,
    });
  }

  // Inventory Movements
  if (path === "/inventory/movements") {
    let movements = getItems(KEYS.INVENTORY_MOVEMENTS);
    if (params.productId) movements = movements.filter((m) => String(m.productId) === String(params.productId));
    if (params.type && params.type !== "all") movements = movements.filter((m) => m.type === params.type);
    return createResponse({
      success: true,
      movements,
      pagination: { page: 1, pages: 1, total: movements.length, limit: 50 },
    });
  }

  // Stock In / Out / Adjust
  if (path === "/inventory/stock-in") {
    const { productId, quantity, reason, referenceId } = requestBody || {};
    const prod = getItemById(KEYS.PRODUCTS, productId);
    const prev = prod?.stockQuantity || 0;
    const next = prev + Number(quantity || 0);
    const updatedProd = updateItem(KEYS.PRODUCTS, productId, { stockQuantity: next });
    const mov = addItem(KEYS.INVENTORY_MOVEMENTS, {
      productId,
      productName: prod?.name || "Product",
      type: "STOCK_IN",
      quantity: Number(quantity),
      previousStock: prev,
      newStock: next,
      reason: reason || "Manual stock-in",
      referenceId,
      date: new Date().toISOString(),
    });
    return createResponse({ success: true, product: updatedProd, movement: mov });
  }

  if (path === "/inventory/stock-out") {
    const { productId, quantity, reason, referenceId } = requestBody || {};
    const prod = getItemById(KEYS.PRODUCTS, productId);
    const prev = prod?.stockQuantity || 0;
    const next = Math.max(prev - Number(quantity || 0), 0);
    const updatedProd = updateItem(KEYS.PRODUCTS, productId, { stockQuantity: next });
    const mov = addItem(KEYS.INVENTORY_MOVEMENTS, {
      productId,
      productName: prod?.name || "Product",
      type: "STOCK_OUT",
      quantity: Number(quantity),
      previousStock: prev,
      newStock: next,
      reason: reason || "Manual stock-out",
      referenceId,
      date: new Date().toISOString(),
    });
    return createResponse({ success: true, product: updatedProd, movement: mov });
  }

  if (path === "/inventory/adjust") {
    const { productId, newStockQuantity, reason } = requestBody || {};
    const prod = getItemById(KEYS.PRODUCTS, productId);
    const prev = prod?.stockQuantity || 0;
    const next = Number(newStockQuantity || 0);
    const updatedProd = updateItem(KEYS.PRODUCTS, productId, { stockQuantity: next });
    const mov = addItem(KEYS.INVENTORY_MOVEMENTS, {
      productId,
      productName: prod?.name || "Product",
      type: "ADJUSTMENT",
      quantity: Math.abs(next - prev),
      previousStock: prev,
      newStock: next,
      reason: reason || "Manual inventory count adjustment",
      date: new Date().toISOString(),
    });
    return createResponse({ success: true, product: updatedProd, movement: mov });
  }

  // ---------------- PACKAGES ----------------
  if (path === "/packages") {
    if (method === "GET") {
      const items = getItems(KEYS.PACKAGES);
      return createResponse({ packages: items, items, data: items, total: items.length });
    }
    if (method === "POST") return createResponse(addItem(KEYS.PACKAGES, requestBody), 201);
  }
  const pkgMatch = path.match(/^\/packages\/([^/]+)$/);
  if (pkgMatch) {
    const id = pkgMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.PACKAGES, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.PACKAGES, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.PACKAGES, id) });
  }

  // ---------------- REPAIRING (JOB CARDS) ----------------
  if (path === "/repairing") {
    if (method === "GET") {
      const items = getItems(KEYS.REPAIRS);
      return createResponse({ repairing: items, repairs: items, items, data: items, total: items.length });
    }
    if (method === "POST") {
      const seq = getItems(KEYS.REPAIRS).length + 1;
      const created = addItem(KEYS.REPAIRS, {
        ...requestBody,
        sequence: seq,
        repair_number: `REP-2026-${String(seq).padStart(3, "0")}`,
      });
      return createResponse(created, 201);
    }
  }
  const repMatch = path.match(/^\/repairing\/([^/]+)$/);
  if (repMatch) {
    const id = repMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.REPAIRS, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.REPAIRS, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.REPAIRS, id) });
  }

  // ---------------- WORK ORDERS ----------------
  if (path === "/work-orders") {
    if (method === "GET") {
      const items = getItems(KEYS.WORK_ORDERS);
      return createResponse({ workOrders: items, workorders: items, items, data: items, total: items.length });
    }
    if (method === "POST") {
      const seq = getItems(KEYS.WORK_ORDERS).length + 101;
      const created = addItem(KEYS.WORK_ORDERS, {
        ...requestBody,
        orderNumber: `WO-2026-${seq}`,
      });
      // Vehicle tracking: a raised work order means the vehicle is in the shop
      vehicleCheckIn(created.fleet || created.vehicle?.id);
      return createResponse({ workOrder: created, data: created }, 201);
    }
  }
  const woConsumeMatch = path.match(/^\/work-orders\/([^/]+)\/consume-parts$/);
  if (woConsumeMatch) {
    const parts = requestBody?.parts || [];
    parts.forEach((p) => {
      const prod = getItemById(KEYS.PRODUCTS, p.productId || p.product);
      if (prod) {
        const next = Math.max((prod.stockQuantity || 0) - Number(p.quantity || 1), 0);
        updateItem(KEYS.PRODUCTS, prod._id, { stockQuantity: next });
      }
    });
    return createResponse({ success: true, message: "Parts consumed from inventory." });
  }
  const woMatch = path.match(/^\/work-orders\/([^/]+)$/);
  if (woMatch) {
    const id = woMatch[1];
    if (method === "GET") {
      const wo = getItemById(KEYS.WORK_ORDERS, id);
      return createResponse({ workOrder: wo, data: wo });
    }
    if (method === "PUT") {
      const updated = updateItem(KEYS.WORK_ORDERS, id, requestBody);
      // Vehicle tracking: job finished → vehicle waits for pickup
      if (updated?.status === "Completed") vehicleReadyForPickup(updated.fleet);
      return createResponse(updated);
    }
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.WORK_ORDERS, id) });
  }

  // ---------------- EMPLOYEES / TECHNICIANS ----------------
  if (path === "/employees") {
    if (method === "GET") {
      const items = getItems(KEYS.EMPLOYEES);
      return createResponse({ employees: items, items, data: items, total: items.length });
    }
    if (method === "POST") return createResponse(addItem(KEYS.EMPLOYEES, requestBody), 201);
  }
  const empMatch = path.match(/^\/employees\/([^/]+)$/);
  if (empMatch) {
    const id = empMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.EMPLOYEES, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.EMPLOYEES, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.EMPLOYEES, id) });
  }

  // ---------------- INVOICES ----------------
  if (path === "/invoices") {
    if (method === "GET") {
      const items = getItems(KEYS.INVOICES);
      return createResponse({ invoices: items, items, data: items, total: items.length });
    }
    if (method === "POST") {
      const count = getItems(KEYS.INVOICES).length + 1;
      const created = addItem(KEYS.INVOICES, {
        ...requestBody,
        invoice_number: `INV-2026-${String(count).padStart(3, "0")}`,
        issued_date: requestBody?.issued_date || new Date().toISOString(),
      });
      return createResponse(created, 201);
    }
  }
  const invMatch = path.match(/^\/invoices\/([^/]+)$/);
  if (invMatch) {
    const id = invMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.INVOICES, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.INVOICES, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.INVOICES, id) });
  }

  // ---------------- APPOINTMENTS ----------------
  if (path === "/appointments") {
    if (method === "GET") {
      const items = getItems(KEYS.APPOINTMENTS);
      return createResponse(items);
    }
    if (method === "POST") return createResponse(addItem(KEYS.APPOINTMENTS, requestBody), 201);
  }
  const aptMatch = path.match(/^\/appointments\/([^/]+)$/);
  if (aptMatch) {
    const id = aptMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.APPOINTMENTS, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.APPOINTMENTS, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.APPOINTMENTS, id) });
  }

  // ---------------- INSPECTIONS ----------------
  if (path === "/inspections") {
    if (method === "GET") return createResponse(getItems(KEYS.INSPECTIONS));
    if (method === "POST") return createResponse(addItem(KEYS.INSPECTIONS, requestBody), 201);
  }
  const insMatch = path.match(/^\/inspections\/([^/]+)$/);
  if (insMatch) {
    const id = insMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.INSPECTIONS, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.INSPECTIONS, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.INSPECTIONS, id) });
  }

  // ---------------- ESTIMATES ----------------
  if (path === "/estimates") {
    if (method === "GET") return createResponse(getItems(KEYS.ESTIMATES));
    if (method === "POST") {
      const num = getItems(KEYS.ESTIMATES).length + 43;
      const created = addItem(KEYS.ESTIMATES, { ...requestBody, estimateNumber: `EST-2026-00${num}` });
      return createResponse(created, 201);
    }
  }
  const estApproveMatch = path.match(/^\/estimates\/([^/]+)\/approve$/);
  if (estApproveMatch) {
    const id = estApproveMatch[1];
    const est = updateItem(KEYS.ESTIMATES, id, { status: "Approved", approvedAt: new Date().toISOString() });
    let workOrder = null;
    if (est) {
      const wo = getItems(KEYS.WORK_ORDERS).find((w) => String(w.estimateId) === String(id));
      if (wo && !["Completed", "Cancelled"].includes(wo.status)) {
        workOrder = updateItem(KEYS.WORK_ORDERS, wo._id || wo.id, { status: "In Progress", approvedAt: new Date().toISOString() });
        // Vehicle tracking: approved job → workshop is actively servicing the vehicle
        vehicleInService(wo.fleet);
      }
    }
    return createResponse({ success: true, estimate: est, workOrder });
  }

  const estDeclineMatch = path.match(/^\/estimates\/([^/]+)\/decline$/);
  if (estDeclineMatch) {
    const id = estDeclineMatch[1];
    const est = updateItem(KEYS.ESTIMATES, id, { status: "Declined", declinedAt: new Date().toISOString() });
    let workOrder = null;
    if (est) {
      const wo = getItems(KEYS.WORK_ORDERS).find((w) => String(w.estimateId) === String(id));
      if (wo && wo.status !== "Completed") {
        workOrder = updateItem(KEYS.WORK_ORDERS, wo._id || wo.id, { status: "Cancelled", cancelledReason: "Estimate declined" });
      }
    }
    return createResponse({ success: true, estimate: est, workOrder });
  }

  const estMatch = path.match(/^\/estimates\/([^/]+)$/);
  if (estMatch) {
    const id = estMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.ESTIMATES, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.ESTIMATES, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.ESTIMATES, id) });
  }

  // ---------------- SUPPLIERS ----------------
  if (path === "/suppliers") {
    if (method === "GET") return createResponse(getItems(KEYS.SUPPLIERS));
    if (method === "POST") return createResponse(addItem(KEYS.SUPPLIERS, requestBody), 201);
  }
  const supMatch = path.match(/^\/suppliers\/([^/]+)$/);
  if (supMatch) {
    const id = supMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.SUPPLIERS, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.SUPPLIERS, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.SUPPLIERS, id) });
  }

  // ---------------- PURCHASES ----------------
  if (path === "/purchases") {
    if (method === "GET") return createResponse(getItems(KEYS.PURCHASES));
    if (method === "POST") {
      const count = getItems(KEYS.PURCHASES).length + 14;
      // Normalize lines → items so receiving can update inventory reliably
      const lines = (requestBody.lines || requestBody.items || []).map((l) => {
        const quantity = Number(l.quantity) || 0;
        const unitCost = Number(l.unitCost) || 0;
        return {
          productId: l.productId || l.product || "",
          name: l.name || "Item",
          quantity,
          unitCost,
          total: Math.round(quantity * unitCost * 100) / 100,
        };
      });
      const total = Math.round(lines.reduce((s, l) => s + l.total, 0) * 100) / 100;
      const created = addItem(KEYS.PURCHASES, {
        ...requestBody,
        items: lines,
        lines,
        total,
        status: requestBody.status || "Ordered",
        orderDate: requestBody.orderDate || new Date().toISOString(),
        poNumber: requestBody.poNumber || `PO-2026-00${count}`,
      });
      return createResponse(created, 201);
    }
  }
  const poReceiveMatch = path.match(/^\/purchases\/([^/]+)\/receive$/);
  if (poReceiveMatch) {
    const id = poReceiveMatch[1];
    const po = getItemById(KEYS.PURCHASES, id);
    if (po) {
      updateItem(KEYS.PURCHASES, id, { status: "Received", receivedDate: new Date().toISOString() });
      // Add items into inventory (accept both seed and page schemas)
      (po.items || po.lines || []).forEach((item) => {
        const pid = item.productId || item.product;
        const qty = Number(item.quantity || 0);
        if (!pid || !(qty > 0)) return;
        const prod = getItemById(KEYS.PRODUCTS, pid);
        if (prod) {
          const prodId = prod._id || prod.id;
          const prev = Number(prod.stockQuantity || 0);
          const next = prev + qty;
          updateItem(KEYS.PRODUCTS, prodId, { stockQuantity: next });
          addItem(KEYS.INVENTORY_MOVEMENTS, {
            productId: prodId,
            productName: prod.name || "Product",
            type: "STOCK_IN",
            quantity: qty,
            previousStock: prev,
            newStock: next,
            reason: "Purchase order received",
            referenceId: po.poNumber || po.sequence_number || prodId,
            date: new Date().toISOString(),
          });
        }
      });
    }
    return createResponse({ success: true, message: "Purchase order received and inventory updated." });
  }
  const poMatch = path.match(/^\/purchases\/([^/]+)$/);
  if (poMatch) {
    const id = poMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.PURCHASES, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.PURCHASES, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.PURCHASES, id) });
  }

  // ---------------- REMINDERS ----------------
  if (path === "/reminders") {
    if (method === "GET") return createResponse(getItems(KEYS.REMINDERS));
    if (method === "POST") return createResponse(addItem(KEYS.REMINDERS, requestBody), 201);
  }
  const remNotifyMatch = path.match(/^\/reminders\/([^/]+)\/notify$/);
  if (remNotifyMatch) {
    return createResponse({ success: true, message: "Customer notification sent via SMS/Email." });
  }
  const remMatch = path.match(/^\/reminders\/([^/]+)$/);
  if (remMatch) {
    const id = remMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.REMINDERS, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.REMINDERS, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.REMINDERS, id) });
  }

  // ---------------- TIME TRACKING ----------------
  if (path === "/time-entries") {
    if (method === "GET") return createResponse(getItems(KEYS.TIME_ENTRIES));
    if (method === "POST") return createResponse(addItem(KEYS.TIME_ENTRIES, requestBody), 201);
  }
  const timeMatch = path.match(/^\/time-entries\/([^/]+)$/);
  if (timeMatch) {
    const id = timeMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.TIME_ENTRIES, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.TIME_ENTRIES, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.TIME_ENTRIES, id) });
  }

  // ---------------- VEHICLE EXITS (GATE PASS) ----------------
  if (path === "/vehicle-exits") {
    if (method === "GET") {
      const items = getItems(KEYS.VEHICLE_EXITS);
      return createResponse({ vehicleExits: items, items, data: items, total: items.length });
    }
    if (method === "POST") {
      const num = getItems(KEYS.VEHICLE_EXITS).length + 90;
      const created = addItem(KEYS.VEHICLE_EXITS, { ...requestBody, gatePassNumber: `GP-2026-00${num}` });
      // Vehicle tracking: handover confirmed → vehicle checked out of the workshop
      if (created.fleet && (created.customerHandoverConfirmed || ["Completed", "Delivered", "Checked Out"].includes(created.status))) {
        vehicleCheckOut(created.fleet);
      }
      return createResponse(created, 201);
    }
  }
  const exitMatch = path.match(/^\/vehicle-exits\/([^/]+)$/);
  if (exitMatch) {
    const id = exitMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.VEHICLE_EXITS, id) || {});
    if (method === "PUT") {
      const updated = updateItem(KEYS.VEHICLE_EXITS, id, requestBody);
      if (updated?.fleet && (updated.customerHandoverConfirmed || ["Completed", "Delivered", "Checked Out"].includes(updated.status))) {
        vehicleCheckOut(updated.fleet);
      }
      return createResponse(updated);
    }
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.VEHICLE_EXITS, id) });
  }

  // ---------------- USERS (STAFF & ADMIN) ----------------
  if (path === "/users" || path === "/admin/users") {
    if (method === "GET") {
      const users = getItems(KEYS.USERS);
      return createResponse({
        users,
        items: users,
        data: users,
        pagination: { page: 1, pages: 1, total: users.length, limit: 50 },
      });
    }
    if (method === "POST") {
      const created = addItem(KEYS.USERS, requestBody);
      return createResponse(created, 201);
    }
  }
  const userRoleMatch = path.match(/^\/(?:admin\/)?users\/([^/]+)\/role$/);
  if (userRoleMatch) {
    const id = userRoleMatch[1];
    const updated = updateItem(KEYS.USERS, id, { role: requestBody?.role });
    return createResponse(updated);
  }
  const userStatusMatch = path.match(/^\/(?:admin\/)?users\/([^/]+)\/status$/);
  if (userStatusMatch) {
    const id = userStatusMatch[1];
    const user = getItemById(KEYS.USERS, id);
    const newStatus = user?.status === "active" ? "inactive" : "active";
    const updated = updateItem(KEYS.USERS, id, { status: newStatus });
    return createResponse(updated);
  }
  const userMatch = path.match(/^\/(?:admin\/)?users\/([^/]+)$/);
  if (userMatch) {
    const id = userMatch[1];
    if (method === "GET") return createResponse(getItemById(KEYS.USERS, id) || {});
    if (method === "PUT") return createResponse(updateItem(KEYS.USERS, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.USERS, id) });
  }

  // ---------------- SUPER ADMIN: COMPANIES ----------------
  if (path === "/companies" || path === "/admin/companies") {
    if (method === "GET") {
      let comps = getItems(KEYS.COMPANIES);
      const q = (params.search || "").toLowerCase().trim();
      if (q) comps = comps.filter((c) => c.name?.toLowerCase().includes(q) || c.email?.toLowerCase().includes(q));
      return createResponse({
        companies: comps,
        items: comps,
        data: comps,
        pagination: { page: 1, pages: 1, total: comps.length, limit: 15 },
      });
    }
    if (method === "POST") return createResponse(addItem(KEYS.COMPANIES, requestBody), 201);
  }
  const compSubMatch = path.match(/^\/(?:admin\/)?companies\/([^/]+)\/subscription$/);
  if (compSubMatch) {
    const id = compSubMatch[1];
    const comp = getItemById(KEYS.COMPANIES, id);
    const updated = updateItem(KEYS.COMPANIES, id, {
      subscription: {
        ...(comp?.subscription || {}),
        status: "active",
        expiresAt: "2028-12-31T23:59:59.000Z",
      },
    });
    return createResponse({ success: true, company: updated, message: "Company subscription renewed." });
  }
  const compMatch = path.match(/^\/(?:admin\/)?companies\/([^/]+)$/);
  if (compMatch) {
    const id = compMatch[1];
    if (method === "GET") {
      const comp = getItemById(KEYS.COMPANIES, id);
      return createResponse({ company: comp, data: comp });
    }
    if (method === "PUT") return createResponse(updateItem(KEYS.COMPANIES, id, requestBody));
    if (method === "DELETE") return createResponse({ success: deleteItem(KEYS.COMPANIES, id) });
  }

  // ---------------- SUPER ADMIN: ACTIVITY LOGS ----------------
  if (path === "/activity-logs" || path === "/admin/activity-logs") {
    const logs = getItems(KEYS.ACTIVITY_LOGS);
    return createResponse({
      logs,
      items: logs,
      data: logs,
      pagination: { page: 1, pages: 1, total: logs.length, limit: 50 },
    });
  }

  // Fallback default response
  return createResponse({ success: true, message: "OK", data: [] });
}

/* =========================================================
   .NET BACKEND INTEGRATION — CLIENT INFO MODULE

   Client Info (clients + their vehicles) is persisted in the
   .NET 9 / MySQL backend (WorkshopOS.Api) instead of
   localStorage. Everything else keeps using the local mock
   handlers, and the backend data is mirrored into
   `wos_clients` so the fleet, dashboard and every other
   module keep working unchanged:

   - GET  /clients, /clients/:id      → backend (tracking overlays merged)
   - POST /clients                    → backend (mirror write-through)
   - PUT  /clients/:id                → backend (full-array vehicle sync)
   - DELETE /clients/:id              → backend (mirror cleanup)
   - POST /fleet (vehicle add)        → backend vehicle of its client
   - GET  /fleet                      → mock, derived from the mirror

   One-time import migrates existing localStorage clients into
   the backend, remaps their ids (legacy "client_x" → Guid) and
   rewrites cross-module client references. If the backend is
   unreachable the mock handlers take over transparently.
   ========================================================= */

const BACKEND_BASE = "http://127.0.0.1:5199/api";
const BACKEND_IMPORT_FLAG = "wos_backend_imported";
const CLIENT_ID_MAP_KEY = "wos_client_id_map";
const VEHICLE_ID_MAP_KEY = "wos_vehicle_id_map";
const PHONE_RE = /^\+\d{1,4}[\s\d\-()]{6,20}$/;
const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isGuid = (v) => typeof v === "string" && GUID_RE.test(v);

function loadClientIdMap() {
  try {
    return JSON.parse(localStorage.getItem(CLIENT_ID_MAP_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveClientIdMap(map) {
  try {
    localStorage.setItem(CLIENT_ID_MAP_KEY, JSON.stringify(map));
  } catch {
    /* storage full/blocked — id map is best-effort */
  }
}

function loadVehicleIdMap() {
  try {
    return JSON.parse(localStorage.getItem(VEHICLE_ID_MAP_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveVehicleIdMap(map) {
  try {
    localStorage.setItem(VEHICLE_ID_MAP_KEY, JSON.stringify(map));
  } catch {
    /* best-effort */
  }
}

let backendDownUntil = 0;

/** JSON fetch against the .NET API with Axios-shaped errors. */
async function backendFetch(method, path, body) {
  if (Date.now() < backendDownUntil) {
    const unreachable = new Error("Backend unreachable");
    unreachable.__backendUnreachable = true;
    throw unreachable;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${BACKEND_BASE}${path}`, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (res.status === 204) return null;

    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!res.ok) {
      const message =
        data?.detail ||
        data?.title ||
        (data?.errors ? "Please resolve the highlighted issues before saving." : `Request failed (${res.status}).`);
      const error = new Error(message);
      error.response = { status: res.status, data: { ...data, message } };
      throw error;
    }

    backendDownUntil = 0;
    return data;
  } catch (err) {
    if (err instanceof TypeError || err?.name === "AbortError") {
      backendDownUntil = Date.now() + 30000;
      const unreachable = new Error("Backend unreachable");
      unreachable.__backendUnreachable = true;
      throw unreachable;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- payload normalization (frontend → backend) ---------- */

/** Looks like a mock reference id ("item_123", "mfr_1") rather than a name. */
const looksLikeRefId = (v) => typeof v === "string" && /^(item_|mfr_|mdl_|client_|veh_|usr_)[\w-]*$/i.test(v.trim());

const clip = (value, max) => {
  const s = String(value ?? "").trim();
  return s.slice(0, max);
};

function normalizePhone(phone) {
  let p = String(phone ?? "").trim();
  if (!p) return "+00 000000";
  if (!p.startsWith("+")) p = `+${p}`;
  p = p.replace(/[^\d\s\-()+]/g, "");
  return PHONE_RE.test(p) ? p : "+00 000000";
}

function normalizeEmail(email) {
  const e = String(email ?? "").trim().toLowerCase();
  return /.+@.+\..+/.test(e) ? e : "";
}

function toBackendVehicleInput(v) {
  const reg = clip(v?.registrationNumber ?? v?.plate, 20).toUpperCase();
  const rawMake = String(v?.make ?? "").trim();
  const make = looksLikeRefId(rawMake) ? "" : clip(rawMake, 60);
  const model = clip(v?.model, 80);
  if (!reg && !make && !model) return null;

  const year = clip(v?.year, 4);
  const vin = clip(v?.vin, 17).toUpperCase();

  return {
    id: isGuid(v?._id || v?.id) ? (v._id || v.id) : null,
    registrationNumber: reg,
    make,
    model,
    year: /^\d{4}$/.test(year) ? year : "",
    vin,
    color: clip(v?.color, 40),
    mileage: clip(v?.mileage, 30),
    transmission: clip(v?.transmission, 20),
    fuelType: clip(v?.fuelType, 30),
    notes: clip(v?.notes, 500),
  };
}

function inferCountry(phone) {
  const parsed = parsePhone(phone);
  return parsed?.country?.name || DEFAULT_COUNTRY;
}

function toBackendClientPayload(input) {
  const phone = normalizePhone(input?.phone);
  const vehicles = Array.isArray(input?.vehicles)
    ? input.vehicles.map(toBackendVehicleInput).filter(Boolean)
    : undefined;

  // Blank out VINs duplicated inside the same submission (DB has a unique index).
  if (vehicles) {
    const seen = new Set();
    vehicles.forEach((v) => {
      if (v.vin && seen.has(v.vin)) v.vin = "";
      if (v.vin) seen.add(v.vin);
    });
  }

  return {
    name: clip(input?.name, 100) || "Unnamed Client",
    phone,
    email: normalizeEmail(input?.email),
    country: clip(input?.country, 80) || inferCountry(phone),
    city: clip(input?.city, 80),
    address: clip(input?.address ?? input?.street, 250),
    notes: clip(input?.notes, 500),
    ...(vehicles ? { vehicles } : {}),
  };
}

/* ---------- response shaping (backend → frontend) ---------- */

const OWNED_CLIENT_KEYS = new Set([
  "_id", "id", "name", "email", "phone", "country", "city", "address",
  "notes", "vehicles", "createdAt", "updatedAt", "vehicleCount",
]);

function vehicleOverlay(mirror) {
  const overlay = {};
  (Array.isArray(mirror?.vehicles) ? mirror.vehicles : []).forEach((v) => {
    const reg = String(v.registrationNumber || v.plate || "").trim().toUpperCase();
    if (!reg) return;
    const patch = {};
    ["shopStatus", "entryAt", "exitAt"].forEach((f) => {
      if (v[f]) patch[f] = v[f];
    });
    if (Object.keys(patch).length > 0) overlay[reg] = patch;
  });
  return overlay;
}

function toFrontendClient(dto, mirror = null) {
  const localOnly = {};
  if (mirror) {
    Object.keys(mirror).forEach((k) => {
      if (!OWNED_CLIENT_KEYS.has(k)) localOnly[k] = mirror[k];
    });
  }

  const overlay = vehicleOverlay(mirror);

  return {
    ...localOnly,
    _id: dto.id,
    id: dto.id,
    name: dto.name || "",
    email: dto.email || "",
    phone: dto.phone || "",
    country: dto.country || "",
    city: dto.city || "",
    address: dto.address || "",
    notes: dto.notes || "",
    vehicleCount: dto.vehicleCount,
    createdAt: dto.createdAtUtc,
    updatedAt: dto.updatedAtUtc,
    dialIso: mirror?.dialIso || parsePhone(dto.phone)?.country?.iso || "PK",
    vehicles: (dto.vehicles || []).map((v) => ({
      _id: v.id,
      id: v.id,
      clientId: dto.id,
      registrationNumber: v.registrationNumber || "",
      plate: v.registrationNumber || "",
      make: v.make || "",
      model: v.model || "",
      year: v.year || "",
      vin: v.vin || "",
      color: v.color || "",
      mileage: v.mileage || "",
      transmission: v.transmission || "Automatic",
      fuelType: v.fuelType || "Petrol",
      notes: v.notes || "",
      createdAt: v.createdAtUtc,
      updatedAt: v.updatedAtUtc,
      ...(overlay[String(v.registrationNumber || "").trim().toUpperCase()] || {}),
    })),
  };
}

/** Write-through: mirror the backend client into localStorage for other modules. */
function mirrorClient(frontend) {
  const clients = getItems(KEYS.CLIENTS);
  const idx = clients.findIndex((c) => String(c._id || c.id) === String(frontend._id));
  if (idx > -1) {
    const prev = clients[idx];
    const overlay = vehicleOverlay(prev);
    const vehicles = frontend.vehicles.map((v) => ({
      ...v,
      ...(overlay[String(v.registrationNumber || "").trim().toUpperCase()] || {}),
    }));
    clients[idx] = { ...prev, ...frontend, vehicles };
  } else {
    clients.push(frontend);
  }
  saveItems(KEYS.CLIENTS, clients);
}

/** Keep the derived fleet view in sync with backend vehicles. */
function syncFleetMirror(frontend) {
  (frontend.vehicles || []).forEach((v) => {
    saveFleetVehicle({ ...v, clientId: frontend._id, clientName: frontend.name });
  });
}

async function findMirrorById(guid) {
  return getItems(KEYS.CLIENTS).find((c) => String(c._id || c.id) === String(guid)) || null;
}

async function resolveBackendClientId(id) {
  if (isGuid(id)) return id;
  const map = loadClientIdMap();
  return map[String(id)] || null;
}

/* ---------- one-time import of existing localStorage clients ---------- */

let importPromise = null;

function ensureBackendImport() {
  if (localStorage.getItem(BACKEND_IMPORT_FLAG) === MODULE_IMPORT_TARGET) return Promise.resolve();
  if (!importPromise) {
    importPromise = (async () => {
      const flag = localStorage.getItem(BACKEND_IMPORT_FLAG);
      if (flag !== "1" && flag !== "v2") {
        await runBackendImport();
      }
      if (flag !== "v2") {
        await alignVehiclesAndHistory();
      }
      await runModuleImport().then((result) => {
        // Backend unreachable is transient: leave the flag unset so the
        // next page load retries the import. Permanent data problems
        // (unresolved refs, validation) are logged per record above.
        if (!result?.backendDown) {
          localStorage.setItem(BACKEND_IMPORT_FLAG, MODULE_IMPORT_TARGET);
        }
      });
    })().catch((err) => {
      importPromise = null;
      throw err;
    });
  }
  return importPromise;
}

async function runBackendImport() {
  const data = await backendFetch("GET", "/clients?page=1&pageSize=500");
  const backendClients = [...(data?.items || [])];

  const locals = getItems(KEYS.CLIENTS);
  const map = loadClientIdMap();
  let mapDirty = false;

  const matchBackend = (local) => {
    const phoneDigits = String(local.phone || "").replace(/\D/g, "");
    const email = String(local.email || "").trim().toLowerCase();
    return backendClients.find((b) => {
      if (map[String(local._id || local.id)] === b.id) return true;
      if (phoneDigits && String(b.phone || "").replace(/\D/g, "") === phoneDigits) return true;
      if (email && String(b.email || "").trim().toLowerCase() === email) return true;
      return false;
    });
  };

  for (const local of locals) {
    const legacyId = String(local._id || local.id || "");
    if (!legacyId) continue;

    const existing = matchBackend(local);
    if (existing) {
      if (map[legacyId] !== existing.id) {
        map[legacyId] = existing.id;
        mapDirty = true;
      }
      continue;
    }

    try {
      const dto = await backendFetch("POST", "/clients", toBackendClientPayload(local));
      map[legacyId] = dto.id;
      mapDirty = true;
      backendClients.push(dto);
    } catch (err) {
      if (err?.response?.status === 409) {
        // Duplicate email/VIN — retry once without the conflicting optional fields.
        try {
          const payload = toBackendClientPayload(local);
          payload.email = "";
          (payload.vehicles || []).forEach((v) => { v.vin = ""; });
          const dto = await backendFetch("POST", "/clients", payload);
          map[legacyId] = dto.id;
          mapDirty = true;
          backendClients.push(dto);
          continue;
        } catch {
          /* fall through to the warning below */
        }
      }
      console.warn("[api] Client import skipped:", legacyId, err?.message);
    }
  }

  // Rewrite mirror records with backend ids, preserving all local-only fields.
  const mirrored = locals
    .map((local) => {
      const guid = map[String(local._id || local.id || "")];
      if (!guid) return null;
      return { ...local, _id: guid, id: guid, legacyId: String(local._id || local.id || "") };
    })
    .filter(Boolean);
  saveItems(KEYS.CLIENTS, mirrored);

  if (mapDirty) {
    saveClientIdMap(map);
    remapClientReferences(map);
  }

  localStorage.setItem(BACKEND_IMPORT_FLAG, "1");
}

/** Rewrites cross-module client references from legacy ids to backend Guids. */
function remapClientReferences(map) {
  const collectionKeys = [
    KEYS.INVOICES, KEYS.APPOINTMENTS, KEYS.INSPECTIONS, KEYS.ESTIMATES,
    KEYS.WORK_ORDERS, KEYS.REMINDERS, KEYS.REPAIRS,
  ];
  collectionKeys.forEach((key) => {
    const items = getItems(key);
    if (!Array.isArray(items) || items.length === 0) return;
    let changed = false;
    const next = items.map((rec) => {
      let out = rec;
      ["clientId", "client_id"].forEach((field) => {
        const mapped = map[String(out?.[field] || "")];
        if (mapped) {
          out = { ...out, [field]: mapped };
          changed = true;
        }
      });
      return out;
    });
    if (changed) saveItems(key, next);
  });
}

/**
 * Second migration pass: vehicle ids. Records from other modules (work
 * orders, inspections, estimates…) reference vehicles by their pre-
 * integration localStorage ids. Maps those ids to the backend vehicle ids
 * (matched by registration number), rewrites the references, and refreshes
 * every mirrored client so its vehicles carry backend ids from now on —
 * while the tracking overlays (shopStatus/entryAt/exitAt) survive.
 */
async function alignVehiclesAndHistory() {
  const map = loadClientIdMap();
  const locals = getItems(KEYS.CLIENTS);
  const vehMap = {};

  for (const local of locals) {
    const localId = String(local._id || local.id || "");
    const guid = isGuid(localId) ? localId : map[localId];
    if (!guid) continue;

    let dto;
    try {
      dto = await backendFetch("GET", `/clients/${guid}`);
    } catch {
      continue;
    }

    const byReg = new Map();
    (dto.vehicles || []).forEach((v) => {
      if (v.registrationNumber) byReg.set(v.registrationNumber.trim().toUpperCase(), v.id);
    });

    (Array.isArray(local.vehicles) ? local.vehicles : []).forEach((v, i) => {
      const legacyVehicleId = String(v._id || v.id || "");
      if (!legacyVehicleId || isGuid(legacyVehicleId)) return;
      const reg = String(v.registrationNumber || v.plate || "").trim().toUpperCase();
      const backendId = byReg.get(reg) || dto.vehicles[i]?.id;
      if (backendId) vehMap[legacyVehicleId] = backendId;
    });

    // Refresh the mirror record: backend vehicles (Guid ids) + preserved overlays.
    mirrorClient(toFrontendClient(dto, local));
  }

  if (Object.keys(vehMap).length > 0) {
    saveVehicleIdMap(vehMap);
    remapVehicleReferences(vehMap);
  }
}

/** Rewrites cross-module vehicle references from legacy ids to backend Guids. */
function remapVehicleReferences(vehMap) {
  const collectionKeys = [
    KEYS.INVOICES, KEYS.APPOINTMENTS, KEYS.INSPECTIONS, KEYS.ESTIMATES,
    KEYS.WORK_ORDERS, KEYS.REMINDERS, KEYS.REPAIRS, KEYS.VEHICLE_EXITS,
    KEYS.TIME_ENTRIES,
  ];
  const fields = ["vehicleId", "vehicle_id", "fleetId", "fleet_id", "fleet"];
  collectionKeys.forEach((key) => {
    const items = getItems(key);
    if (!Array.isArray(items) || items.length === 0) return;
    let changed = false;
    const next = items.map((rec) => {
      let out = rec;
      fields.forEach((field) => {
        const value = out?.[field];
        // `fleet` may hold a whole object — only rewrite plain id strings.
        if (typeof value === "string" && vehMap[value]) {
          out = { ...out, [field]: vehMap[value] };
          changed = true;
        }
      });
      return out;
    });
    if (changed) saveItems(key, next);
  });
}

/* ---------- adapter handlers ---------- */

async function listClientsBackend(url, config) {
  await ensureBackendImport();
  const params = extractParams(url, config);
  const search = String(params.search || params.q || "").trim();

  const qs = new URLSearchParams({ page: "1", pageSize: "500" });
  if (search) qs.set("search", search);

  const data = await backendFetch("GET", `/clients?${qs.toString()}`);
  const locals = getItems(KEYS.CLIENTS);
  const list = (data?.items || []).map((dto) => {
    const mirror = locals.find((c) => String(c._id || c.id) === String(dto.id));
    return toFrontendClient(dto, mirror);
  });

  return createResponse({
    clients: list,
    items: list,
    data: list,
    total: list.length,
    pagination: { page: 1, pages: 1, total: list.length, limit: 500 },
  });
}

async function getClientBackend(id) {
  await ensureBackendImport();
  const guid = await resolveBackendClientId(id);
  if (!guid) return createResponse({ message: "Client not found" }, 404);

  try {
    const dto = await backendFetch("GET", `/clients/${guid}`);
    const mirror = await findMirrorById(dto.id);
    return createResponse(toFrontendClient(dto, mirror));
  } catch (err) {
    if (err?.response?.status === 404) return createResponse({ message: "Client not found" }, 404);
    throw err;
  }
}

async function createClientBackend(body) {
  await ensureBackendImport();
  const dto = await backendFetch("POST", "/clients", toBackendClientPayload(body));
  const frontend = toFrontendClient(dto);
  mirrorClient(frontend);
  syncFleetMirror(frontend);
  return createResponse(frontend, 201);
}

async function updateClientBackend(id, body) {
  await ensureBackendImport();
  const guid = await resolveBackendClientId(id);
  if (!guid) return createResponse({ message: "Client not found" }, 404);

  const dto = await backendFetch("PUT", `/clients/${guid}`, toBackendClientPayload(body));
  const mirror = await findMirrorById(guid);
  const frontend = toFrontendClient(dto, mirror);
  mirrorClient(frontend);
  syncFleetMirror(frontend);
  return createResponse(frontend);
}

async function deleteClientBackend(id) {
  await ensureBackendImport();
  const guid = await resolveBackendClientId(id);
  if (!guid) return createResponse({ success: true, message: "Client removed." });

  await backendFetch("DELETE", `/clients/${guid}`);

  saveItems(
    KEYS.CLIENTS,
    getItems(KEYS.CLIENTS).filter((c) => String(c._id || c.id) !== String(guid))
  );

  const map = loadClientIdMap();
  if (map[String(id)]) {
    delete map[String(id)];
    saveClientIdMap(map);
  }

  return createResponse({ success: true, message: "Client removed." });
}

/**
 * POST /fleet adds a vehicle for a client. When the client lives in the
 * backend (Guid id) the vehicle is created there too, so Client Info and
 * the fleet view stay in sync. Standalone/unknown clients fall through
 * to the mock behaviour.
 */
async function addFleetVehicleBackend(body) {
  await ensureBackendImport();
  const rawClientId =
    body?.clientId || body?.client_id ||
    (typeof body?.client === "object" ? body?.client?._id : body?.client);
  const guid = await resolveBackendClientId(String(rawClientId || ""));
  if (!guid) return null; // mock fallback

  const vehicleInput = toBackendVehicleInput(body);
  if (!vehicleInput) return null;

  const dto = await backendFetch("POST", `/clients/${guid}/vehicles`, vehicleInput);
  const clientDto = await backendFetch("GET", `/clients/${guid}`);
  const frontend = toFrontendClient(clientDto, await findMirrorById(guid));
  mirrorClient(frontend);

  const shaped = frontend.vehicles.find((v) => String(v._id) === String(dto.id)) || dto;
  return createResponse({ ...shaped, clientId: guid, clientName: frontend.name }, 201);
}

/* =========================================================
   .NET BACKEND INTEGRATION — WORKSHOP MODULES
   Appointments, Inspections, Estimates and Work Orders are
   persisted in MySQL through the .NET API. localStorage stays
   as a mirror so the rest of the app (dashboard, reports,
   reminders, vehicle history…) keeps reading its usual keys.
   One-time import ("v3") migrates existing localStorage
   records into the backend and remaps their ids.
   ========================================================= */

const MODULE_IMPORT_TARGET = "v3";

const MODULES = {
  appointments: { key: KEYS.APPOINTMENTS, endpoint: "/appointments", mapKey: "wos_appointments_id_map" },
  inspections: { key: KEYS.INSPECTIONS, endpoint: "/inspections", mapKey: "wos_inspections_id_map" },
  estimates: { key: KEYS.ESTIMATES, endpoint: "/estimates", mapKey: "wos_estimates_id_map" },
  workOrders: { key: KEYS.WORK_ORDERS, endpoint: "/work-orders", mapKey: "wos_work_orders_id_map" },
};

function loadModuleIdMap(name) {
  try {
    return JSON.parse(localStorage.getItem(MODULES[name].mapKey) || "{}");
  } catch {
    return {};
  }
}

function saveModuleIdMap(name, map) {
  try {
    localStorage.setItem(MODULES[name].mapKey, JSON.stringify(map));
  } catch {
    /* best-effort */
  }
}

function resolveModuleGuid(name, id) {
  const s = String(id || "");
  if (isGuid(s)) return s;
  return loadModuleIdMap(name)[s] || null;
}

function resolveClientIdValue(value) {
  if (value && typeof value === "object") value = value._id || value.id;
  const s = String(value || "");
  if (isGuid(s)) return s;
  return loadClientIdMap()[s] || null;
}

function resolveVehicleIdValue(value) {
  if (value && typeof value === "object") value = value._id || value.id;
  const s = String(value || "");
  if (isGuid(s)) return s;
  return loadVehicleIdMap()[s] || null;
}

const parseMileage = (v) => {
  if (v === null || v === undefined || v === "") return null;
  const digits = String(v).replace(/[^\d]/g, "");
  if (!digits) return null;
  const n = Number(digits);
  return Number.isFinite(n) && n >= 0 && n <= 2000000 ? Math.round(n) : null;
};

const toIsoOrNull = (v) => {
  if (!v || typeof v !== "string") return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/* ---------- mirror helpers ---------- */

function upsertMirrorRecord(key, record) {
  const items = getItems(key);
  const idx = items.findIndex((r) => String(r._id || r.id) === String(record._id));
  if (idx > -1) items[idx] = { ...items[idx], ...record };
  else items.unshift(record);
  saveItems(key, items);
}

function removeFromMirror(key, id) {
  saveItems(key, getItems(key).filter((r) => String(r._id || r.id) !== String(id)));
}

/** Replaces backend-backed mirror records; legacy (not yet imported) records survive. */
function replaceMirrorRecords(key, records) {
  const existing = getItems(key);
  const byId = new Map(existing.map((r) => [String(r._id || r.id), r]));
  const legacy = existing.filter((r) => !isGuid(String(r._id || r.id || "")));
  const merged = records.map((rec) => ({ ...byId.get(String(rec._id)), ...rec }));
  saveItems(key, [...legacy, ...merged]);
}

/* ---------- response shaping (backend → frontend) ---------- */

function toFrontendAppointment(dto) {
  return {
    _id: dto.id,
    id: dto.id,
    client: dto.clientId,
    clientId: dto.clientId,
    clientName: dto.clientName || "",
    fleet: dto.vehicleId,
    vehicleId: dto.vehicleId,
    vehicleName: dto.vehicleName || "",
    service: dto.service || "",
    scheduledAt: dto.scheduledAt || null,
    durationMinutes: dto.durationMinutes ?? 60,
    technician: dto.technician || null,
    technicianName: dto.technicianName || null,
    priority: dto.priority || "Medium",
    status: dto.status || "New",
    problem: dto.problem || "",
    notes: dto.notes || "",
    isDemo: !!dto.isDemo,
    sequence_number: dto.sequence_number || "",
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
  };
}

function toFrontendInspection(dto) {
  return {
    _id: dto.id,
    id: dto.id,
    client: dto.clientId,
    clientId: dto.clientId,
    clientName: dto.clientName || "",
    fleet: dto.vehicleId,
    vehicleId: dto.vehicleId,
    vehicleName: dto.vehicleName || "",
    mileage: dto.mileage ?? null,
    inspector: dto.inspector || null,
    inspectorName: dto.inspectorName || null,
    inspectedAt: dto.inspectedAt,
    checklist: dto.checklist || [],
    photos: dto.photos || [],
    notes: dto.notes || "",
    recommendations: dto.recommendations || "",
    overallStatus: dto.overallStatus || "pending",
    estimateId: dto.estimateId || null,
    workOrderId: dto.workOrderId || null,
    sequence_number: dto.sequence_number || "",
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
  };
}

function toFrontendEstimate(dto) {
  return {
    _id: dto.id,
    id: dto.id,
    client: dto.clientId,
    clientId: dto.clientId,
    clientName: dto.clientName || "",
    fleet: dto.vehicleId,
    vehicleId: dto.vehicleId,
    vehicleName: dto.vehicleName || "",
    inspectionId: dto.inspectionId || null,
    estimateNumber: dto.estimateNumber || "",
    sequence_number: dto.estimateNumber || "",
    lines: (dto.lines || []).map((l) => ({
      description: l.description || "",
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      kind: l.kind || "part",
      sourceItem: l.sourceItem || "",
      severity: l.severity || "",
      total: l.total,
    })),
    taxPercent: dto.taxPercent,
    discountPercent: dto.discountPercent,
    subtotal: dto.subtotal,
    discountAmount: dto.discountAmount,
    taxAmount: dto.taxAmount,
    total: dto.total,
    totalAmount: dto.total,
    status: dto.status || "Pending",
    validUntil: dto.validUntil || null,
    approvedAt: dto.approvedAt || null,
    declinedAt: dto.declinedAt || null,
    notes: dto.notes || "",
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
  };
}

function toFrontendWorkOrder(dto) {
  return {
    _id: dto.id,
    id: dto.id,
    client: dto.clientId,
    clientId: dto.clientId,
    clientName: dto.clientName || "",
    fleet: dto.vehicleId,
    vehicleId: dto.vehicleId,
    vehicleName: dto.vehicleName || "",
    inspectionId: dto.inspectionId || null,
    estimateId: dto.estimateId || null,
    orderNumber: dto.orderNumber || "",
    sequence_number: dto.orderNumber || "",
    package: dto.packageName || null,
    packageName: dto.packageName || null,
    items: (dto.items || []).map((i) => ({
      name: i.name || "",
      quantity: i.quantity,
      price: i.price,
      total_price: i.total_price,
    })),
    notes: dto.notes || "",
    status: dto.status || "Draft",
    priority: dto.priority || "Medium",
    totalAmount: dto.totalAmount,
    total: dto.totalAmount,
    total_price: dto.totalAmount,
    startDate: dto.startDate || null,
    dueDate: dto.dueDate || null,
    approvedAt: dto.approvedAt || null,
    completedAt: dto.completedAt || null,
    cancelledReason: dto.cancelledReason || null,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
  };
}

const MODULE_SHAPERS = {
  appointments: toFrontendAppointment,
  inspections: toFrontendInspection,
  estimates: toFrontendEstimate,
  workOrders: toFrontendWorkOrder,
};

/** Refreshes one module's mirror from the backend list endpoint. */
async function syncModuleMirror(name) {
  const mod = MODULES[name];
  const data = await backendFetch("GET", `${mod.endpoint}?page=1&pageSize=500`);
  const records = (data?.items || []).map(MODULE_SHAPERS[name]);
  replaceMirrorRecords(mod.key, records);
}

/** GET handler: refresh the mirror, then let the mock shape the response. */
async function listModuleBackend(name, url, config) {
  try {
    await ensureBackendImport();
    await syncModuleMirror(name);
  } catch (err) {
    if (!err?.__backendUnreachable) {
      console.warn("[api] Module sync failed:", err?.message);
    }
  }
  return mockApi.get(url, config);
}

/* ---------- payload building (frontend → backend) ---------- */

/** The appointment form sends only the technician (employee) id; resolve the display name. */
function technicianNameFor(technicianId) {
  const id = String(technicianId || "");
  if (!id) return null;
  const employee = getItems(KEYS.EMPLOYEES).find((e) => String(e._id || e.id) === id);
  return employee ? clip(employee.name, 100) : null;
}

function toBackendAppointmentPayload(body, existing = null) {
  const clientId = resolveClientIdValue(body?.client ?? body?.clientId ?? existing?.clientId);
  const vehicleId = resolveVehicleIdValue(body?.fleet ?? body?.vehicleId ?? existing?.vehicleId);
  if (!clientId || !vehicleId) return null;

  const technician = body?.technician ?? existing?.technician ?? null;

  return {
    clientId,
    vehicleId,
    service: clip(body?.service ?? existing?.service, 120) || "General service",
    scheduledAt: toIsoOrNull(body?.scheduledAt ?? existing?.scheduledAt),
    durationMinutes:
      body?.durationMinutes != null && body?.durationMinutes !== ""
        ? Number(body.durationMinutes)
        : existing?.durationMinutes ?? 60,
    technician,
    technicianName:
      clip(body?.technicianName ?? existing?.technicianName, 100) || technicianNameFor(technician),
    priority: body?.priority ?? existing?.priority ?? null,
    status: body?.status ?? existing?.status ?? null,
    problem: clip(body?.problem ?? existing?.problem, 1000) || "Not specified",
    notes: clip(body?.notes ?? existing?.notes, 1000),
    isDemo: body?.isDemo ?? existing?.isDemo ?? false,
  };
}

function toBackendInspectionPayload(body, existing = null) {
  const clientId = resolveClientIdValue(body?.client ?? body?.clientId ?? existing?.clientId);
  const vehicleId = resolveVehicleIdValue(body?.fleet ?? body?.vehicleId ?? existing?.vehicleId);
  if (!clientId || !vehicleId) return null;

  const checklist = (Array.isArray(body?.checklist) ? body.checklist : [])
    .slice(0, 60)
    .map((i) => ({
      label: clip(i?.label, 150) || "Item",
      category: clip(i?.category, 100),
      status: ["pass", "attention", "fail", "na"].includes(String(i?.status || "")) ? String(i.status) : "",
      notes: clip(i?.notes, 500),
    }));

  const inspector = body?.inspector ?? existing?.inspector ?? null;

  return {
    clientId,
    vehicleId,
    mileage: parseMileage(body?.mileage ?? existing?.mileage),
    inspector,
    inspectorName:
      clip(body?.inspectorName ?? existing?.inspectorName, 100) || technicianNameFor(inspector),
    inspectedAt: toIsoOrNull(body?.inspectedAt) || toIsoOrNull(existing?.inspectedAt) || new Date().toISOString(),
    checklist,
    photos: (Array.isArray(body?.photos) ? body.photos : [])
      .filter((p) => typeof p === "string" && p)
      .slice(0, 8),
    notes: clip(body?.notes ?? existing?.notes, 2000),
    recommendations: clip(body?.recommendations ?? existing?.recommendations, 2000),
  };
}

function estimateLinesPayload(lines) {
  return (Array.isArray(lines) ? lines : []).map((l) => ({
    description: clip(l?.description, 300) || "Item",
    quantity: Number(l?.quantity) || 1,
    unitPrice: Number(l?.unitPrice) || 0,
    kind: l?.kind || "part",
    sourceItem: clip(l?.sourceItem, 150),
    severity: clip(l?.severity, 20),
  }));
}

function toBackendEstimatePayload(body, existing = null) {
  const clientId = resolveClientIdValue(body?.client ?? body?.clientId ?? existing?.clientId);
  const vehicleId = resolveVehicleIdValue(body?.fleet ?? body?.vehicleId ?? existing?.vehicleId);
  if (!clientId || !vehicleId) return null;

  // Legacy records store lines under `items`; the UI and backend use `lines`.
  const lines = estimateLinesPayload(body?.lines ?? body?.items ?? existing?.lines ?? existing?.items);
  if (lines.length === 0) return null;

  const inspectionRef = body?.inspectionId ?? existing?.inspectionId ?? null;

  return {
    clientId,
    vehicleId,
    inspectionId: inspectionRef ? resolveModuleGuid("inspections", inspectionRef) : null,
    lines,
    taxPercent: Number(body?.taxPercent ?? existing?.taxPercent) || 0,
    discountPercent: Number(body?.discountPercent ?? existing?.discountPercent) || 0,
    status: body?.status ?? existing?.status ?? null,
    validUntil: toIsoOrNull(body?.validUntil) || toIsoOrNull(existing?.validUntil),
    notes: clip(body?.notes ?? existing?.notes, 1000),
  };
}

function workOrderItemsPayload(items) {
  return (Array.isArray(items) ? items : []).map((i) => ({
    name: clip(i?.name, 300) || "Item",
    quantity: Number(i?.quantity) || 1,
    price: Number(i?.price ?? i?.unitPrice) || 0,
  }));
}

function toBackendWorkOrderPayload(body, existing = null) {
  const clientId = resolveClientIdValue(body?.client ?? body?.clientId ?? existing?.clientId);
  const vehicleId = resolveVehicleIdValue(body?.fleet ?? body?.vehicleId ?? existing?.vehicleId);
  if (!clientId || !vehicleId) return null;

  const items = workOrderItemsPayload(body?.items ?? existing?.items);
  if (items.length === 0) return null;

  const inspectionRef = body?.inspectionId ?? existing?.inspectionId ?? null;
  const estimateRef = body?.estimateId ?? existing?.estimateId ?? null;
  const rawPackage = body?.package ?? body?.packageName ?? existing?.packageName ?? null;
  const technician = body?.technician ?? existing?.technician ?? null;

  return {
    clientId,
    vehicleId,
    inspectionId: inspectionRef ? resolveModuleGuid("inspections", inspectionRef) : null,
    estimateId: estimateRef ? resolveModuleGuid("estimates", estimateRef) : null,
    technician,
    technicianName:
      clip(body?.technicianName ?? existing?.technicianName, 100) || technicianNameFor(technician),
    status: body?.status ?? existing?.status ?? null,
    priority: body?.priority ?? existing?.priority ?? null,
    notes: clip(body?.notes ?? existing?.notes, 2000),
    packageName: typeof rawPackage === "string" ? clip(rawPackage, 120) : null,
    items,
    startDate: toIsoOrNull(body?.startDate) || toIsoOrNull(existing?.startDate),
    dueDate: toIsoOrNull(body?.dueDate) || toIsoOrNull(existing?.dueDate),
  };
}

/* ---------- module handlers ---------- */

async function createAppointmentBackend(body) {
  await ensureBackendImport();
  const payload = toBackendAppointmentPayload(body);
  if (!payload) return null;
  const dto = await backendFetch("POST", "/appointments", payload);
  const fe = toFrontendAppointment(dto);
  upsertMirrorRecord(KEYS.APPOINTMENTS, fe);
  return createResponse(fe, 201);
}

async function updateAppointmentBackend(id, body) {
  await ensureBackendImport();
  const guid = resolveModuleGuid("appointments", id);
  if (!guid) return null;

  const keys = Object.keys(body || {});
  let dto;
  if (keys.length === 1 && keys[0] === "status") {
    dto = await backendFetch("PATCH", `/appointments/${guid}/status`, { status: body.status });
  } else {
    // Merge with the stored record first: the form does not send every field.
    const existing = await backendFetch("GET", `/appointments/${guid}`).catch(() => null);
    const payload = toBackendAppointmentPayload(body, existing);
    if (!payload) return null;
    dto = await backendFetch("PUT", `/appointments/${guid}`, payload);
  }

  const fe = toFrontendAppointment(dto);
  upsertMirrorRecord(KEYS.APPOINTMENTS, fe);
  return createResponse(fe);
}

async function deleteModuleRecordBackend(name, id) {
  await ensureBackendImport();
  const mod = MODULES[name];
  const guid = resolveModuleGuid(name, id);

  if (guid) {
    await backendFetch("DELETE", `${mod.endpoint}/${guid}`);
  }

  removeFromMirror(mod.key, guid || id);

  if (guid) {
    const map = loadModuleIdMap(name);
    const stale = Object.entries(map).find(([, v]) => v === guid);
    if (stale) {
      delete map[stale[0]];
      saveModuleIdMap(name, map);
    }
  }

  return createResponse({ success: true, message: "Record removed." });
}

async function createInspectionBackend(body) {
  await ensureBackendImport();
  const payload = toBackendInspectionPayload(body);
  if (!payload) return null;
  const dto = await backendFetch("POST", "/inspections", payload);
  const fe = toFrontendInspection(dto);
  upsertMirrorRecord(KEYS.INSPECTIONS, fe);
  return createResponse(fe, 201);
}

async function updateInspectionBackend(id, body) {
  await ensureBackendImport();
  const guid = resolveModuleGuid("inspections", id);
  if (!guid) return null;

  const keys = Object.keys(body || {});
  let dto;

  if (keys.length > 0 && keys.every((k) => ["estimateId", "workOrderId"].includes(k))) {
    // Link stamp from the inspection → estimate → work order dance.
    dto = await backendFetch("PATCH", `/inspections/${guid}/links`, {
      estimateId: body.estimateId ? resolveModuleGuid("estimates", body.estimateId) : null,
      workOrderId: body.workOrderId ? resolveModuleGuid("workOrders", body.workOrderId) : null,
    });
  } else {
    const existing = await backendFetch("GET", `/inspections/${guid}`).catch(() => null);
    const payload = toBackendInspectionPayload(body, existing);
    if (!payload) return null;
    dto = await backendFetch("PUT", `/inspections/${guid}`, payload);
  }

  const fe = toFrontendInspection(dto);
  upsertMirrorRecord(KEYS.INSPECTIONS, fe);
  return createResponse(fe);
}

/**
 * Creates an estimate. When the inspection already owns an estimate (the
 * backend generates one atomically on save), the existing one is returned —
 * the frontend's estimate-first dance then becomes a harmless replay.
 */
async function createEstimateBackend(body) {
  await ensureBackendImport();

  const inspectionRef = body?.inspectionId ? resolveModuleGuid("inspections", body.inspectionId) : null;
  if (inspectionRef) {
    try {
      const inspection = await backendFetch("GET", `/inspections/${inspectionRef}`);
      if (inspection?.estimateId) {
        const est = await backendFetch("GET", `/estimates/${inspection.estimateId}`);
        const fe = toFrontendEstimate(est);
        upsertMirrorRecord(KEYS.ESTIMATES, fe);
        return createResponse(fe, 201);
      }
    } catch (err) {
      if (err?.__backendUnreachable) throw err;
      /* fall through and create */
    }
  }

  const payload = toBackendEstimatePayload(body);
  if (!payload) return null;
  const dto = await backendFetch("POST", "/estimates", payload);
  const fe = toFrontendEstimate(dto);
  upsertMirrorRecord(KEYS.ESTIMATES, fe);
  return createResponse(fe, 201);
}

async function updateEstimateBackend(id, body) {
  await ensureBackendImport();
  const guid = resolveModuleGuid("estimates", id);
  if (!guid) return null;

  const existing = await backendFetch("GET", `/estimates/${guid}`).catch(() => null);
  const payload = toBackendEstimatePayload(body, existing);
  if (!payload) return null;
  const dto = await backendFetch("PUT", `/estimates/${guid}`, payload);
  const fe = toFrontendEstimate(dto);
  upsertMirrorRecord(KEYS.ESTIMATES, fe);
  return createResponse(fe);
}

async function decideEstimateBackend(id, decision) {
  await ensureBackendImport();
  const guid = resolveModuleGuid("estimates", id);
  if (!guid) return null;

  const dto = await backendFetch("POST", `/estimates/${guid}/${decision}`);
  const feEstimate = toFrontendEstimate(dto.estimate);
  upsertMirrorRecord(KEYS.ESTIMATES, feEstimate);

  let feWorkOrder = null;
  if (dto.workOrder) {
    feWorkOrder = toFrontendWorkOrder(dto.workOrder);
    upsertMirrorRecord(KEYS.WORK_ORDERS, feWorkOrder);
  }

  // Vehicle tracking: an approved job means the workshop is servicing it.
  if (decision === "approve") {
    vehicleInService(feEstimate.vehicleId);
  }

  return createResponse({ success: dto.success !== false, estimate: feEstimate, workOrder: feWorkOrder });
}

async function createWorkOrderBackend(body) {
  await ensureBackendImport();

  // When the inspection already owns a work order (generated atomically on
  // save), return it instead of creating a duplicate.
  const inspectionRef = body?.inspectionId ? resolveModuleGuid("inspections", body.inspectionId) : null;
  if (inspectionRef) {
    try {
      const inspection = await backendFetch("GET", `/inspections/${inspectionRef}`);
      if (inspection?.workOrderId) {
        const wo = await backendFetch("GET", `/work-orders/${inspection.workOrderId}`);
        const fe = toFrontendWorkOrder(wo);
        upsertMirrorRecord(KEYS.WORK_ORDERS, fe);
        return createResponse({ workOrder: fe, data: fe }, 201);
      }
    } catch (err) {
      if (err?.__backendUnreachable) throw err;
      /* fall through and create */
    }
  }

  const payload = toBackendWorkOrderPayload(body);
  if (!payload) return null;
  const dto = await backendFetch("POST", "/work-orders", payload);
  const fe = toFrontendWorkOrder(dto);
  upsertMirrorRecord(KEYS.WORK_ORDERS, fe);

  // Vehicle tracking: a raised work order means the vehicle is in the shop.
  vehicleCheckIn(payload.vehicleId);

  return createResponse({ workOrder: fe, data: fe }, 201);
}

async function updateWorkOrderBackend(id, body) {
  await ensureBackendImport();
  const guid = resolveModuleGuid("workOrders", id);
  if (!guid) return null;

  const existing = await backendFetch("GET", `/work-orders/${guid}`).catch(() => null);
  const payload = toBackendWorkOrderPayload(body, existing);
  if (!payload) return null;
  const dto = await backendFetch("PUT", `/work-orders/${guid}`, payload);
  const fe = toFrontendWorkOrder(dto);
  upsertMirrorRecord(KEYS.WORK_ORDERS, fe);

  // Vehicle tracking: job finished → vehicle waits for pickup.
  if (fe.status === "Completed") {
    vehicleReadyForPickup(fe.vehicleId);
  }

  return createResponse(fe);
}

/** Parts consumption stays frontend-side: products live in localStorage. */
async function consumePartsBackend(id, body) {
  await ensureBackendImport();
  const guid = resolveModuleGuid("workOrders", id);
  const parts = Array.isArray(body?.parts) ? body.parts : [];

  const products = getItems(KEYS.PRODUCTS);
  const consumed = [];
  parts.forEach((p) => {
    const qty = Number(p?.quantity) || 0;
    const pid = String(p?.productId || p?.product || "");
    const prod = products.find((x) => String(x._id || x.id) === pid);
    if (prod && qty > 0) {
      prod.stockQuantity = Math.max((Number(prod.stockQuantity) || 0) - qty, 0);
      consumed.push({
        product: pid,
        name: p?.name || prod.name || "",
        quantity: qty,
        consumedAt: new Date().toISOString(),
      });
    }
  });
  saveItems(KEYS.PRODUCTS, products);

  let workOrder = null;
  if (guid) {
    const items = getItems(KEYS.WORK_ORDERS);
    const idx = items.findIndex((r) => String(r._id || r.id) === guid);
    if (idx > -1) {
      const prev = Array.isArray(items[idx].consumedParts) ? items[idx].consumedParts : [];
      items[idx] = { ...items[idx], consumedParts: [...prev, ...consumed] };
      workOrder = items[idx];
      saveItems(KEYS.WORK_ORDERS, items);
    }
  }

  return createResponse({
    success: true,
    message: "Parts consumed from inventory.",
    ...(workOrder ? { workOrder } : { consumedParts: consumed }),
  });
}

/* ---------- one-time import of existing localStorage module records ---------- */

async function runModuleImport() {
  let backendDown = false;
  const order = [
    { name: "appointments", legacyPayload: toBackendAppointmentPayload },
    // Historical imports must not trigger the automatic work-package
    // generation — the imported estimate / work order records below
    // already represent that output.
    {
      name: "inspections",
      legacyPayload: toBackendInspectionPayload,
      extraPayload: { suppressWorkflowAutomation: true },
    },
    {
      name: "estimates",
      legacyPayload: toBackendEstimatePayload,
      // Create only accepts Draft/Pending/Sent; terminal states are
      // replayed after the record exists.
      beforeCreate: (rec, payload) => {
        const status = String(rec?.status || "").trim();
        return status === "Approved" || status === "Declined"
          ? { ...payload, status: "Pending" }
          : payload;
      },
      // The approve/decline endpoints would create or cancel work orders
      // that already exist in the import data, so the terminal state is
      // replayed with a status PUT while the record is still Draft.
      afterCreate: async (rec, payload, dto) => {
        const status = String(rec?.status || "").trim();
        if (status !== "Approved" && status !== "Declined") return;
        await backendFetch("PUT", `/estimates/${dto.id}`, {
          lines: payload.lines,
          taxPercent: payload.taxPercent,
          discountPercent: payload.discountPercent,
          status,
          validUntil: payload.validUntil,
          notes: payload.notes,
        });
      },
    },
    { name: "workOrders", legacyPayload: toBackendWorkOrderPayload },
  ];

  for (const { name, legacyPayload, extraPayload, beforeCreate, afterCreate } of order) {
    const mod = MODULES[name];
    const map = loadModuleIdMap(name);
    let imported = 0;
    let skipped = 0;
    let failed = 0;

    for (const rec of getItems(mod.key)) {
      const legacyId = String(rec._id || rec.id || "");
      if (!legacyId || isGuid(legacyId)) continue;
      if (map[legacyId]) continue;

      const payload = legacyPayload(rec);
      if (!payload) {
        skipped += 1;
        console.warn("[api] Import skipped (unresolved client/vehicle):", name, legacyId);
        continue;
      }

      try {
        const body = beforeCreate ? beforeCreate(rec, payload) : payload;
        const dto = await backendFetch("POST", mod.endpoint, { ...body, ...(extraPayload || {}) });
        map[legacyId] = dto.id;
        // Save incrementally: an id entry must survive a later failure in
        // this loop, otherwise a retry would POST the record again.
        saveModuleIdMap(name, map);
        imported += 1;
        if (afterCreate) {
          try {
            await afterCreate(rec, payload, dto);
          } catch (err) {
            console.warn("[api] Import status replay failed:", name, legacyId, err?.response?.status || "", err?.message);
          }
        }
      } catch (err) {
        failed += 1;
        if (err?.__backendUnreachable) backendDown = true;
        console.warn("[api] Import failed:", name, legacyId, err?.response?.status || "", err?.message);
      }
    }

    if (Object.keys(map).length > 0) {
      const items = getItems(mod.key).map((rec) => {
        const guid = map[String(rec._id || rec.id || "")];
        if (!guid || String(rec._id || rec.id) === guid) return rec;
        return { ...rec, _id: guid, id: guid, legacyId: String(rec._id || rec.id || "") };
      });
      saveItems(mod.key, items);
    }

    if (imported || skipped || failed) {
      console.info(`[api] Import ${name}: ${imported} imported, ${skipped} skipped, ${failed} failed`);
    }
  }

  // Rewrite intra-module references so inspection → estimate → work order
  // chains survive the import.
  const estMap = loadModuleIdMap("estimates");
  const inspMap = loadModuleIdMap("inspections");
  const woMap = loadModuleIdMap("workOrders");
  const remapIn = (key, fields, maps) => {
    const items = getItems(key);
    let changed = false;
    const next = items.map((rec) => {
      let out = rec;
      fields.forEach((f) => {
        const v = out?.[f];
        if (typeof v === "string" && v && !isGuid(v)) {
          for (const m of maps) {
            if (m[v]) {
              out = { ...out, [f]: m[v] };
              changed = true;
              break;
            }
          }
        }
      });
      return out;
    });
    if (changed) saveItems(key, next);
  };
  remapIn(KEYS.ESTIMATES, ["inspectionId"], [inspMap]);
  remapIn(KEYS.WORK_ORDERS, ["inspectionId", "estimateId"], [inspMap, estMap]);
  remapIn(KEYS.INSPECTIONS, ["estimateId", "workOrderId"], [estMap, woMap]);

  // Re-stitch the inspection → estimate / work order links that existed in
  // the legacy data. The create endpoint does not accept link ids (and
  // generating a work package would duplicate the imported records), so the
  // links are stamped explicitly once both sides are imported.
  for (const rec of getItems(KEYS.INSPECTIONS)) {
    const inspectionId = String(rec._id || rec.id || "");
    if (!isGuid(inspectionId)) continue;
    const estimateId = isGuid(String(rec.estimateId || "")) ? String(rec.estimateId) : null;
    const workOrderId = isGuid(String(rec.workOrderId || "")) ? String(rec.workOrderId) : null;
    if (!estimateId && !workOrderId) continue;
    try {
      await backendFetch("PATCH", `/inspections/${inspectionId}/links`, { estimateId, workOrderId });
    } catch (err) {
      if (err?.__backendUnreachable) backendDown = true;
      console.warn("[api] Import link stamp failed:", inspectionId, err?.response?.status || "", err?.message);
    }
  }

  return { backendDown };
}

/* ---------- routing ---------- */

const mockApi = {
  get: (url, config) => handleMockRequest("GET", url, null, config),
  post: (url, data, config) => handleMockRequest("POST", url, data, config),
  put: (url, data, config) => handleMockRequest("PUT", url, data, config),
  patch: (url, data, config) => handleMockRequest("PATCH", url, data, config),
  delete: (url, config) => handleMockRequest("DELETE", url, null, config),
};

function matchClientRoute(method, url) {
  const path = normalizePath(url);
  if (path === "/clients" && (method === "GET" || method === "POST")) {
    return { kind: "clients", method };
  }
  const single = path.match(/^\/clients\/([^/]+)$/);
  if (single && ["GET", "PUT", "DELETE"].includes(method)) {
    return { kind: "client", method, id: decodeURIComponent(single[1]) };
  }
  return null;
}

/** Routes for the four workshop modules backed by the .NET API. */
function matchModuleRoute(method, url) {
  const path = normalizePath(url);

  if (path === "/appointments" && (method === "GET" || method === "POST")) {
    return { module: "appointments", kind: "list", method };
  }
  const apt = path.match(/^\/appointments\/([^/]+)$/);
  if (apt && ["GET", "PUT", "DELETE"].includes(method)) {
    return { module: "appointments", kind: "single", method, id: decodeURIComponent(apt[1]) };
  }

  if (path === "/inspections" && (method === "GET" || method === "POST")) {
    return { module: "inspections", kind: "list", method };
  }
  const insp = path.match(/^\/inspections\/([^/]+)$/);
  if (insp && ["GET", "PUT", "DELETE"].includes(method)) {
    return { module: "inspections", kind: "single", method, id: decodeURIComponent(insp[1]) };
  }

  if (path === "/estimates" && (method === "GET" || method === "POST")) {
    return { module: "estimates", kind: "list", method };
  }
  const estDecision = path.match(/^\/estimates\/([^/]+)\/(approve|decline)$/);
  if (estDecision && method === "POST") {
    return {
      module: "estimates",
      kind: "decision",
      method,
      id: decodeURIComponent(estDecision[1]),
      decision: estDecision[2],
    };
  }
  const est = path.match(/^\/estimates\/([^/]+)$/);
  if (est && ["GET", "PUT", "DELETE"].includes(method)) {
    return { module: "estimates", kind: "single", method, id: decodeURIComponent(est[1]) };
  }

  if (path === "/work-orders" && (method === "GET" || method === "POST")) {
    return { module: "workOrders", kind: "list", method };
  }
  const woConsume = path.match(/^\/work-orders\/([^/]+)\/consume-parts$/);
  if (woConsume && method === "POST") {
    return { module: "workOrders", kind: "consume", method, id: decodeURIComponent(woConsume[1]) };
  }
  const wo = path.match(/^\/work-orders\/([^/]+)$/);
  if (wo && ["GET", "PUT", "DELETE"].includes(method)) {
    return { module: "workOrders", kind: "single", method, id: decodeURIComponent(wo[1]) };
  }

  return null;
}

async function runClientRoute(route, url, requestBody, config) {
  switch (`${route.method} ${route.kind}`) {
    case "GET clients": return listClientsBackend(url, config);
    case "POST clients": return createClientBackend(requestBody);
    case "GET client": return getClientBackend(route.id);
    case "PUT client": return updateClientBackend(route.id, requestBody);
    case "DELETE client": return deleteClientBackend(route.id);
    default: return null;
  }
}

async function runModuleRoute(route, url, requestBody, config) {
  const isRead = route.method === "GET";
  if (isRead) {
    return listModuleBackend(route.module, url, config);
  }

  switch (`${route.method} ${route.kind}`) {
    case "POST list":
      if (route.module === "appointments") return createAppointmentBackend(requestBody);
      if (route.module === "inspections") return createInspectionBackend(requestBody);
      if (route.module === "estimates") return createEstimateBackend(requestBody);
      if (route.module === "workOrders") return createWorkOrderBackend(requestBody);
      return null;
    case "PUT single":
      if (route.module === "appointments") return updateAppointmentBackend(route.id, requestBody);
      if (route.module === "inspections") return updateInspectionBackend(route.id, requestBody);
      if (route.module === "estimates") return updateEstimateBackend(route.id, requestBody);
      if (route.module === "workOrders") return updateWorkOrderBackend(route.id, requestBody);
      return null;
    case "DELETE single":
      return deleteModuleRecordBackend(route.module, route.id);
    case "POST decision":
      return decideEstimateBackend(route.id, route.decision);
    case "POST consume":
      return consumePartsBackend(route.id, requestBody);
    default:
      return null;
  }
}

/** Fleet reads refresh the mirror (import) but stay served from localStorage. */
async function fleetReadWithImport(url, config) {
  try {
    await ensureBackendImport();
  } catch {
    /* backend down — serve whatever the mirror holds */
  }
  return mockApi.get(url, config);
}

function buildBackendPath(url, config) {
  let path = String(url || "").trim();
  path = path.replace(/^https?:\/\/[^/]+/i, "");
  path = path.replace(/^\/?api\/?/, "/");
  if (!path.startsWith("/")) path = "/" + path;

  if (config?.params && typeof config.params === "object") {
    const sp = new URLSearchParams();
    if (path.includes("?")) {
      const parts = path.split("?");
      path = parts[0];
      const existingSp = new URLSearchParams(parts[1]);
      for (const [k, v] of existingSp.entries()) sp.append(k, v);
    }
    for (const [k, v] of Object.entries(config.params)) {
      if (v !== undefined && v !== null && v !== "") sp.append(k, String(v));
    }
    const qs = sp.toString();
    if (qs) path += "?" + qs;
  }
  return path;
}

async function withBackendIntegration(method, url, requestBody, config, runMock) {
  const path = normalizePath(url);

  const isDirectBackendModule = [
    "/products", "/inventory",
    "/manufacturers", "/models",
    "/packages",
    "/repairing", "/invoices",
    "/suppliers", "/purchases",
    "/reminders", "/vehicle-exits",
    "/employees", "/technicians", "/time-entries", "/clock-sessions",
    "/auth", "/admin/auth",
    "/users", "/admin/users",
    "/subscriptions",
    "/companies", "/admin/companies",
    "/activity-logs", "/admin/activity-logs",
    "/dashboard", "/admin/dashboard"
  ].some((m) => path === m || path.startsWith(m + "/"));

  if (isDirectBackendModule) {
    try {
      const fullPath = buildBackendPath(url, config);
      const data = await backendFetch(method, fullPath, requestBody);
      return createResponse(data);
    } catch (err) {
      if (err?.__backendUnreachable) return runMock();
      throw err;
    }
  }

  if (path === "/fleet" && method === "POST") {
    try {
      const res = await addFleetVehicleBackend(requestBody);
      if (res) return res;
    } catch (err) {
      if (!err?.__backendUnreachable) throw err;
    }
    return runMock();
  }

  if (path === "/fleet" && method === "GET") {
    return fleetReadWithImport(url, config);
  }

  const route = matchClientRoute(method, url);
  if (!route) {
    const moduleRoute = matchModuleRoute(method, url);
    if (!moduleRoute) return runMock();

    try {
      const handled = await runModuleRoute(moduleRoute, url, requestBody, config);
      if (handled !== null) return handled;
    } catch (err) {
      if (err?.__backendUnreachable) return runMock();
      throw err;
    }
    return runMock();
  }

  try {
    return await runClientRoute(route, url, requestBody, config);
  } catch (err) {
    if (err?.__backendUnreachable) return runMock();
    throw err;
  }
}

/**
 * Drop-in API client replacing Axios completely.
 * Conforms to the standard Axios interface:
 * api.get(), api.post(), api.put(), api.delete(), api.patch(),
 * api.interceptors, api.defaults.
 * Client Info requests are served by the .NET backend; everything
 * else falls through to the local mock handlers.
 */
const api = {
  get: (url, config) => withBackendIntegration("GET", url, null, config, () => mockApi.get(url, config)),
  post: (url, data, config) => withBackendIntegration("POST", url, data, config, () => mockApi.post(url, data, config)),
  put: (url, data, config) => withBackendIntegration("PUT", url, data, config, () => mockApi.put(url, data, config)),
  patch: (url, data, config) => withBackendIntegration("PATCH", url, data, config, () => mockApi.patch(url, data, config)),
  delete: (url, config) => withBackendIntegration("DELETE", url, null, config, () => mockApi.delete(url, config)),

  interceptors: {
    request: { use: () => 0, eject: () => {} },
    response: { use: () => 0, eject: () => {} },
  },

  defaults: {
    headers: {
      common: {},
    },
  },
};

export default api;
