import {
  INITIAL_CLIENTS,
  INITIAL_MANUFACTURERS,
  INITIAL_MODELS,
  INITIAL_PRODUCTS,
  INITIAL_PACKAGES,
  INITIAL_EMPLOYEES,
  INITIAL_REPAIRS,
  INITIAL_WORK_ORDERS,
  INITIAL_INVOICES,
  INITIAL_APPOINTMENTS,
  INITIAL_INSPECTIONS,
  INITIAL_ESTIMATES,
  INITIAL_SUPPLIERS,
  INITIAL_PURCHASES,
  INITIAL_REMINDERS,
  INITIAL_TIME_ENTRIES,
  INITIAL_VEHICLE_EXITS,
  INITIAL_INVENTORY_MOVEMENTS,
  INITIAL_USERS,
  INITIAL_COMPANIES,
  INITIAL_ACTIVITY_LOGS
} from "./mockData";

const STORAGE_PREFIX = "wos_";
const SEED_VERSION_KEY = `${STORAGE_PREFIX}seeded_v2`;

const KEYS = {
  CLIENTS: `${STORAGE_PREFIX}clients`,
  MANUFACTURERS: `${STORAGE_PREFIX}manufacturers`,
  MODELS: `${STORAGE_PREFIX}models`,
  PRODUCTS: `${STORAGE_PREFIX}products`,
  PACKAGES: `${STORAGE_PREFIX}packages`,
  EMPLOYEES: `${STORAGE_PREFIX}employees`,
  REPAIRS: `${STORAGE_PREFIX}repairs`,
  WORK_ORDERS: `${STORAGE_PREFIX}work_orders`,
  INVOICES: `${STORAGE_PREFIX}invoices`,
  APPOINTMENTS: `${STORAGE_PREFIX}appointments`,
  INSPECTIONS: `${STORAGE_PREFIX}inspections`,
  ESTIMATES: `${STORAGE_PREFIX}estimates`,
  SUPPLIERS: `${STORAGE_PREFIX}suppliers`,
  PURCHASES: `${STORAGE_PREFIX}purchases`,
  REMINDERS: `${STORAGE_PREFIX}reminders`,
  TIME_ENTRIES: `${STORAGE_PREFIX}time_entries`,
  VEHICLE_EXITS: `${STORAGE_PREFIX}vehicle_exits`,
  INVENTORY_MOVEMENTS: `${STORAGE_PREFIX}inventory_movements`,
  USERS: `${STORAGE_PREFIX}users`,
  COMPANIES: `${STORAGE_PREFIX}companies`,
  ACTIVITY_LOGS: `${STORAGE_PREFIX}activity_logs`,
};

export const DEFAULT_USER = {
  _id: "usr_owner_1",
  id: "usr_owner_1",
  name: "Alex Morgan",
  email: "owner@workshopos.com",
  role: "owner",
  phone: "+1 555-019-2834",
  status: "active",
  company: {
    _id: "comp_1",
    id: "comp_1",
    name: "Apex Auto Care",
    workshopName: "Apex Auto Care & Diagnostics",
    status: "active",
    plan: "Pro",
    email: "service@apexautocare.com",
    phone: "+1 555-019-2834",
    address: "1048 Industrial Parkway, Suite B",
    city: "Austin",
    country: "United States"
  },
  permissions: {}
};

export const DEFAULT_SUPER_ADMIN = {
  _id: "admin_super_1",
  id: "admin_super_1",
  name: "Super Admin",
  email: "admin@superadmin.com",
  role: "superadmin",
  status: "active"
};

/** Initialize local storage with mock data if not seeded yet */
export function ensureMockDataSeeded() {
  try {
    const isSeeded = localStorage.getItem(SEED_VERSION_KEY);
    if (!isSeeded) {
      seedAllData();
    }

    // Ensure session is set if not already
    if (!localStorage.getItem("workshop_user")) {
      localStorage.setItem("workshop_user", JSON.stringify(DEFAULT_USER));
      localStorage.setItem("workshop_token", "mock_jwt_token_owner_apex");
    }

    if (!localStorage.getItem("workshop_admin_user")) {
      localStorage.setItem("workshop_admin_user", JSON.stringify(DEFAULT_SUPER_ADMIN));
      localStorage.setItem("workshop_admin_token", "mock_jwt_token_super_admin");
    }
  } catch (err) {
    console.warn("Storage access failed or disabled:", err);
  }
}

export function seedAllData() {
  save(KEYS.CLIENTS, INITIAL_CLIENTS);
  save(KEYS.MANUFACTURERS, INITIAL_MANUFACTURERS);
  save(KEYS.MODELS, INITIAL_MODELS);
  save(KEYS.PRODUCTS, INITIAL_PRODUCTS);
  save(KEYS.PACKAGES, INITIAL_PACKAGES);
  save(KEYS.EMPLOYEES, INITIAL_EMPLOYEES);
  save(KEYS.REPAIRS, INITIAL_REPAIRS);
  save(KEYS.WORK_ORDERS, INITIAL_WORK_ORDERS);
  save(KEYS.INVOICES, INITIAL_INVOICES);
  save(KEYS.APPOINTMENTS, INITIAL_APPOINTMENTS);
  save(KEYS.INSPECTIONS, INITIAL_INSPECTIONS);
  save(KEYS.ESTIMATES, INITIAL_ESTIMATES);
  save(KEYS.SUPPLIERS, INITIAL_SUPPLIERS);
  save(KEYS.PURCHASES, INITIAL_PURCHASES);
  save(KEYS.REMINDERS, INITIAL_REMINDERS);
  save(KEYS.TIME_ENTRIES, INITIAL_TIME_ENTRIES);
  save(KEYS.VEHICLE_EXITS, INITIAL_VEHICLE_EXITS);
  save(KEYS.INVENTORY_MOVEMENTS, INITIAL_INVENTORY_MOVEMENTS);
  save(KEYS.USERS, INITIAL_USERS);
  save(KEYS.COMPANIES, INITIAL_COMPANIES);
  save(KEYS.ACTIVITY_LOGS, INITIAL_ACTIVITY_LOGS);

  localStorage.setItem(SEED_VERSION_KEY, "true");
}

function load(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function save(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.error(`Failed to save to ${key}:`, err);
  }
}

// ---------------- Generic Collection Accessors ----------------

export function getItems(collectionKey) {
  return load(collectionKey, []);
}

export function saveItems(collectionKey, items) {
  save(collectionKey, items);
}

export function getItemById(collectionKey, id) {
  const items = getItems(collectionKey);
  return items.find((item) => String(item._id || item.id) === String(id)) || null;
}

export function addItem(collectionKey, item) {
  const items = getItems(collectionKey);
  const id = item._id || item.id || `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const newItem = { ...item, _id: id, id, createdAt: item.createdAt || new Date().toISOString() };
  items.unshift(newItem);
  saveItems(collectionKey, items);
  return newItem;
}

export function updateItem(collectionKey, id, patch) {
  const items = getItems(collectionKey);
  const idx = items.findIndex((item) => String(item._id || item.id) === String(id));
  if (idx === -1) return null;
  const updated = { ...items[idx], ...patch, updatedAt: new Date().toISOString() };
  items[idx] = updated;
  saveItems(collectionKey, items);
  return updated;
}

export function deleteItem(collectionKey, id) {
  const items = getItems(collectionKey);
  const filtered = items.filter((item) => String(item._id || item.id) !== String(id));
  saveItems(collectionKey, filtered);
  return true;
}

// ---------------- Fleet / Vehicles Integrated with Clients ----------------

/**
 * Returns all vehicles from all clients in Client Info,
 * plus any standalone vehicles if present.
 */
export function getAllFleetVehicles() {
  const clients = getItems(KEYS.CLIENTS);
  const vehicles = [];

  clients.forEach((c) => {
    const list = Array.isArray(c.vehicles) ? c.vehicles : [];
    list.forEach((v) => {
      vehicles.push({
        ...v,
        _id: v._id || v.id,
        id: v.id || v._id,
        clientId: c._id || c.id,
        client_id: c._id || c.id,
        client: {
          _id: c._id || c.id,
          id: c.id || c._id,
          name: c.name,
          phone: c.phone,
          email: c.email
        },
        clientName: c.name,
        // Standard fields expected by fleet modules
        registrationNumber: v.registrationNumber || v.plate || "",
        registration_number: v.registrationNumber || v.plate || "",
        manufacturer: v.make || v.manufacturer || "",
        make: v.make || v.manufacturer || "",
        model: v.model || "",
        year: v.year || "",
        vin: v.vin || "",
        mileage: v.mileage || "",
        color: v.color || "",
        transmission: v.transmission || "Automatic",
        fuelType: v.fuelType || "Petrol",
        name: `${v.registrationNumber || ""} - ${v.make || v.manufacturer || ""} ${v.model || ""}`.trim()
      });
    });
  });

  return vehicles;
}

/**
 * Adds or updates a vehicle for a client and keeps the client's vehicles array in sync.
 */
export function saveFleetVehicle(vehicleData) {
  const clients = getItems(KEYS.CLIENTS);
  const clientId = vehicleData.clientId || vehicleData.client_id || (typeof vehicleData.client === "object" ? vehicleData.client?._id : vehicleData.client);

  const vehicleId = vehicleData._id || vehicleData.id || `veh_${Date.now()}`;
  const formattedVehicle = {
    ...vehicleData,
    _id: vehicleId,
    id: vehicleId,
    clientId,
    registrationNumber: vehicleData.registrationNumber || vehicleData.plate || "",
    make: vehicleData.make || vehicleData.manufacturer || "",
    manufacturer: vehicleData.make || vehicleData.manufacturer || "",
    model: vehicleData.model || "",
    year: vehicleData.year || "",
    vin: vehicleData.vin || "",
    mileage: vehicleData.mileage || "",
    color: vehicleData.color || "",
    transmission: vehicleData.transmission || "Automatic",
    fuelType: vehicleData.fuelType || "Petrol",
    notes: vehicleData.notes || ""
  };

  // Find target client
  const targetClient = clients.find((c) => String(c._id || c.id) === String(clientId));
  if (targetClient) {
    if (!Array.isArray(targetClient.vehicles)) targetClient.vehicles = [];
    const existingIndex = targetClient.vehicles.findIndex((v) => String(v._id || v.id) === String(vehicleId));
    if (existingIndex >= 0) {
      targetClient.vehicles[existingIndex] = { ...targetClient.vehicles[existingIndex], ...formattedVehicle };
    } else {
      targetClient.vehicles.push(formattedVehicle);
    }
    saveItems(KEYS.CLIENTS, clients);
  }

  return formattedVehicle;
}

/**
 * Deletes a vehicle by id from whatever client holds it
 */
export function deleteFleetVehicle(vehicleId) {
  const clients = getItems(KEYS.CLIENTS);
  let changed = false;

  clients.forEach((c) => {
    if (Array.isArray(c.vehicles)) {
      const initialLen = c.vehicles.length;
      c.vehicles = c.vehicles.filter((v) => String(v._id || v.id) !== String(vehicleId));
      if (c.vehicles.length !== initialLen) changed = true;
    }
  });

  if (changed) {
    saveItems(KEYS.CLIENTS, clients);
  }
  return true;
}

export { KEYS };

