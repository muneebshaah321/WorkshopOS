// Realistic initial data for WorkshopOS Frontend-Only Garage Management System

export const INITIAL_MANUFACTURERS = [
  { _id: "mfr_1", id: "mfr_1", name: "Toyota", country: "Japan", website: "https://www.toyota.com", createdAt: "2026-01-10T08:00:00Z" },
  { _id: "mfr_2", id: "mfr_2", name: "Honda", country: "Japan", website: "https://www.honda.com", createdAt: "2026-01-10T08:05:00Z" },
  { _id: "mfr_3", id: "mfr_3", name: "Ford", country: "United States", website: "https://www.ford.com", createdAt: "2026-01-10T08:10:00Z" },
  { _id: "mfr_4", id: "mfr_4", name: "BMW", country: "Germany", website: "https://www.bmw.com", createdAt: "2026-01-10T08:15:00Z" },
  { _id: "mfr_5", id: "mfr_5", name: "Mercedes-Benz", country: "Germany", website: "https://www.mercedes-benz.com", createdAt: "2026-01-10T08:20:00Z" },
  { _id: "mfr_6", id: "mfr_6", name: "Audi", country: "Germany", website: "https://www.audi.com", createdAt: "2026-01-10T08:25:00Z" },
  { _id: "mfr_7", id: "mfr_7", name: "Nissan", country: "Japan", website: "https://www.nissan-global.com", createdAt: "2026-01-10T08:30:00Z" },
  { _id: "mfr_8", id: "mfr_8", name: "Hyundai", country: "South Korea", website: "https://www.hyundai.com", createdAt: "2026-01-10T08:35:00Z" },
  { _id: "mfr_9", id: "mfr_9", name: "Chevrolet", country: "United States", website: "https://www.chevrolet.com", createdAt: "2026-01-10T08:40:00Z" },
  { _id: "mfr_10", id: "mfr_10", name: "Volkswagen", country: "Germany", website: "https://www.vw.com", createdAt: "2026-01-10T08:45:00Z" },
];

export const INITIAL_MODELS = [
  { _id: "mdl_1", id: "mdl_1", name: "Camry", manufacturer: "mfr_1", manufacturerName: "Toyota", vehicleType: "Sedan", createdAt: "2026-01-10T09:00:00Z" },
  { _id: "mdl_2", id: "mdl_2", name: "Corolla", manufacturer: "mfr_1", manufacturerName: "Toyota", vehicleType: "Sedan", createdAt: "2026-01-10T09:05:00Z" },
  { _id: "mdl_3", id: "mdl_3", name: "RAV4", manufacturer: "mfr_1", manufacturerName: "Toyota", vehicleType: "SUV", createdAt: "2026-01-10T09:10:00Z" },
  { _id: "mdl_4", id: "mdl_4", name: "Civic", manufacturer: "mfr_2", manufacturerName: "Honda", vehicleType: "Sedan", createdAt: "2026-01-10T09:15:00Z" },
  { _id: "mdl_5", id: "mdl_5", name: "Accord", manufacturer: "mfr_2", manufacturerName: "Honda", vehicleType: "Sedan", createdAt: "2026-01-10T09:20:00Z" },
  { _id: "mdl_6", id: "mdl_6", name: "CR-V", manufacturer: "mfr_2", manufacturerName: "Honda", vehicleType: "SUV", createdAt: "2026-01-10T09:25:00Z" },
  { _id: "mdl_7", id: "mdl_7", name: "F-150", manufacturer: "mfr_3", manufacturerName: "Ford", vehicleType: "Truck", createdAt: "2026-01-10T09:30:00Z" },
  { _id: "mdl_8", id: "mdl_8", name: "Mustang", manufacturer: "mfr_3", manufacturerName: "Ford", vehicleType: "Coupe", createdAt: "2026-01-10T09:35:00Z" },
  { _id: "mdl_9", id: "mdl_9", name: "3 Series", manufacturer: "mfr_4", manufacturerName: "BMW", vehicleType: "Sedan", createdAt: "2026-01-10T09:40:00Z" },
  { _id: "mdl_10", id: "mdl_10", name: "X5", manufacturer: "mfr_4", manufacturerName: "BMW", vehicleType: "SUV", createdAt: "2026-01-10T09:45:00Z" },
  { _id: "mdl_11", id: "mdl_11", name: "C-Class", manufacturer: "mfr_5", manufacturerName: "Mercedes-Benz", vehicleType: "Sedan", createdAt: "2026-01-10T09:50:00Z" },
  { _id: "mdl_12", id: "mdl_12", name: "GLC 300", manufacturer: "mfr_5", manufacturerName: "Mercedes-Benz", vehicleType: "SUV", createdAt: "2026-01-10T09:55:00Z" },
  { _id: "mdl_13", id: "mdl_13", name: "Silverado", manufacturer: "mfr_9", manufacturerName: "Chevrolet", vehicleType: "Truck", createdAt: "2026-01-10T10:00:00Z" },
];

export const INITIAL_CLIENTS = [
  {
    _id: "client_1",
    id: "client_1",
    name: "Michael Chang",
    email: "m.chang@example.com",
    phone: "+1 555-019-2831",
    dialIso: "US",
    country: "United States",
    city: "Austin",
    address: "742 Evergreen Terrace",
    creditBalance: 120.00,
    notes: "Preferred customer. Always requests synthetic oil and OEM filters.",
    createdAt: "2026-01-12T10:30:00Z",
    vehicles: [
      {
        _id: "veh_1",
        id: "veh_1",
        clientId: "client_1",
        clientName: "Michael Chang",
        make: "Toyota",
        manufacturer: "Toyota",
        model: "Camry",
        modelRef: "mdl_1",
        year: "2022",
        registrationNumber: "TX-784-KPL",
        vin: "4T1B11HK5NU109283",
        mileage: "28,450 mi",
        color: "Magnetic Gray Metallic",
        transmission: "Automatic",
        fuelType: "Petrol",
        notes: "Factory warranty active until 36k miles",
      },
      {
        _id: "veh_2",
        id: "veh_2",
        clientId: "client_1",
        clientName: "Michael Chang",
        make: "Toyota",
        manufacturer: "Toyota",
        model: "RAV4",
        modelRef: "mdl_3",
        year: "2024",
        registrationNumber: "TX-992-RAV",
        vin: "2T3P1RFV5RW194829",
        mileage: "11,200 mi",
        color: "Blizzard White Pearl",
        transmission: "Automatic",
        fuelType: "Hybrid",
        notes: "Family weekend SUV",
      }
    ]
  },
  {
    _id: "client_2",
    id: "client_2",
    name: "Sarah Jenkins",
    email: "s.jenkins@apexdesign.io",
    phone: "+1 555-014-9923",
    dialIso: "US",
    country: "United States",
    city: "Austin",
    address: "1204 South Congress Ave, Apt 4B",
    creditBalance: 0,
    notes: "Works nearby. Dropped off car during morning commute.",
    createdAt: "2026-01-14T11:00:00Z",
    vehicles: [
      {
        _id: "veh_3",
        id: "veh_3",
        clientId: "client_2",
        clientName: "Sarah Jenkins",
        make: "Honda",
        manufacturer: "Honda",
        model: "Civic",
        modelRef: "mdl_4",
        year: "2021",
        registrationNumber: "TX-442-MND",
        vin: "1HGCR2F83MA029381",
        mileage: "42,150 mi",
        color: "Sonic Gray Pearl",
        transmission: "Automatic",
        fuelType: "Petrol",
        notes: "Scheduled for 40k miles complete brake inspection",
      }
    ]
  },
  {
    _id: "client_3",
    id: "client_3",
    name: "Metro Logistics Services",
    email: "fleet@metrologistics.com",
    phone: "+1 555-018-7744",
    dialIso: "US",
    country: "United States",
    city: "Houston",
    address: "8800 Commerce Boulevard, Warehouse B",
    creditBalance: 450.00,
    notes: "Commercial Fleet Account. Monthly consolidated billing on Net 30.",
    createdAt: "2026-01-18T09:15:00Z",
    vehicles: [
      {
        _id: "veh_4",
        id: "veh_4",
        clientId: "client_3",
        clientName: "Metro Logistics Services",
        make: "Ford",
        manufacturer: "Ford",
        model: "F-150",
        modelRef: "mdl_7",
        year: "2023",
        registrationNumber: "FLT-01-MTR",
        vin: "1FTFW1E84NFB82910",
        mileage: "58,900 mi",
        color: "Oxford White",
        transmission: "Automatic",
        fuelType: "Petrol",
        notes: "Heavy haul duty truck. Check suspension every 10k mi.",
      },
      {
        _id: "veh_5",
        id: "veh_5",
        clientId: "client_3",
        clientName: "Metro Logistics Services",
        make: "Chevrolet",
        manufacturer: "Chevrolet",
        model: "Silverado",
        modelRef: "mdl_13",
        year: "2022",
        registrationNumber: "FLT-02-MTR",
        vin: "1GCRYDED6LZ102948",
        mileage: "64,300 mi",
        color: "Summit White",
        transmission: "Automatic",
        fuelType: "Diesel",
        notes: "Delivery vehicle 2",
      }
    ]
  },
  {
    _id: "client_4",
    id: "client_4",
    name: "Marcus Vance",
    email: "marcus.vance@techcorp.com",
    phone: "+1 555-012-3344",
    dialIso: "US",
    country: "United States",
    city: "Dallas",
    address: "450 Preston Rd, Suite 800",
    creditBalance: 0,
    notes: "Requires genuine BMW synthetic 0W-30 oil.",
    createdAt: "2026-01-22T14:20:00Z",
    vehicles: [
      {
        _id: "veh_6",
        id: "veh_6",
        clientId: "client_4",
        clientName: "Marcus Vance",
        make: "BMW",
        manufacturer: "BMW",
        model: "3 Series",
        modelRef: "mdl_9",
        year: "2020",
        registrationNumber: "TX-902-BWM",
        vin: "WBA5R7C58LFP48291",
        mileage: "36,800 mi",
        color: "Portimao Blue Metallic",
        transmission: "Automatic",
        fuelType: "Petrol",
        notes: "M Sport brakes installed",
      }
    ]
  },
  {
    _id: "client_5",
    id: "client_5",
    name: "Emily Watson",
    email: "emily.watson@gmail.com",
    phone: "+1 555-013-8822",
    dialIso: "US",
    country: "United States",
    city: "Austin",
    address: "210 Barton Springs Rd",
    creditBalance: 0,
    notes: "New customer referred by Sarah Jenkins.",
    createdAt: "2026-02-01T15:45:00Z",
    vehicles: [
      {
        _id: "veh_7",
        id: "veh_7",
        clientId: "client_5",
        clientName: "Emily Watson",
        make: "Mercedes-Benz",
        manufacturer: "Mercedes-Benz",
        model: "GLC 300",
        modelRef: "mdl_12",
        year: "2022",
        registrationNumber: "TX-551-GLC",
        vin: "W1N4N4HB3NF891024",
        mileage: "24,600 mi",
        color: "Selenite Gray",
        transmission: "Automatic",
        fuelType: "Petrol",
        notes: "Scheduled Service B due soon",
      }
    ]
  },
  {
    _id: "client_6",
    id: "client_6",
    name: "Horizon Courier Network",
    email: "dispatch@horizoncourier.com",
    phone: "+1 555-016-4411",
    dialIso: "US",
    country: "United States",
    city: "San Antonio",
    address: "3200 Industrial Expressway",
    creditBalance: 320.00,
    notes: "Fleet client. Urgent turnaround on all mechanical issues.",
    createdAt: "2026-02-05T08:30:00Z",
    vehicles: [
      {
        _id: "veh_8",
        id: "veh_8",
        clientId: "client_6",
        clientName: "Horizon Courier Network",
        make: "Ford",
        manufacturer: "Ford",
        model: "F-150",
        modelRef: "mdl_7",
        year: "2022",
        registrationNumber: "FLT-09-HRZ",
        vin: "1FTBR1Y89NKB19284",
        mileage: "71,400 mi",
        color: "Dark Blue",
        transmission: "Automatic",
        fuelType: "Petrol",
        notes: "High mileage fleet vehicle",
      }
    ]
  }
];

export const INITIAL_PRODUCTS = [
  {
    _id: "prod_1",
    id: "prod_1",
    name: "Full Synthetic Motor Oil 5W-30 (5 QT)",
    sku: "OIL-SYN-5W30",
    category: "Fluids & Oils",
    type: "Storable",
    costPrice: 24.50,
    salePrice: 49.99,
    stockQuantity: 42,
    minimumStockLevel: 15,
    unit: "Bottle",
    supplier: "AutoZone Pro",
    description: "API SP, ILSAC GF-6A certified full synthetic motor oil",
    createdAt: "2026-01-10T11:00:00Z"
  },
  {
    _id: "prod_2",
    id: "prod_2",
    name: "Premium Ceramic Brake Pads (Front Set)",
    sku: "BRK-PAD-FR01",
    category: "Brakes",
    type: "Storable",
    costPrice: 38.00,
    salePrice: 85.00,
    stockQuantity: 14,
    minimumStockLevel: 8,
    unit: "Set",
    supplier: "WorldPac OEM Distribution",
    description: "Low-dust, noise-free premium ceramic front disc brake pads",
    createdAt: "2026-01-10T11:05:00Z"
  },
  {
    _id: "prod_3",
    id: "prod_3",
    name: "Premium Ceramic Brake Pads (Rear Set)",
    sku: "BRK-PAD-RR01",
    category: "Brakes",
    type: "Storable",
    costPrice: 34.00,
    salePrice: 75.00,
    stockQuantity: 12,
    minimumStockLevel: 6,
    unit: "Set",
    supplier: "WorldPac OEM Distribution",
    description: "Low-dust, noise-free rear disc brake pads",
    createdAt: "2026-01-10T11:10:00Z"
  },
  {
    _id: "prod_4",
    id: "prod_4",
    name: "Vented Disc Brake Rotor (Front)",
    sku: "BRK-ROT-002",
    category: "Brakes",
    type: "Storable",
    costPrice: 48.00,
    salePrice: 110.00,
    stockQuantity: 3,
    minimumStockLevel: 6,
    unit: "Piece",
    supplier: "WorldPac OEM Distribution",
    description: "Anti-rust coated high-carbon vented rotor",
    createdAt: "2026-01-10T11:15:00Z"
  },
  {
    _id: "prod_5",
    id: "prod_5",
    name: "High Performance Spin-On Oil Filter",
    sku: "FLT-OIL-P01",
    category: "Filters",
    type: "Storable",
    costPrice: 5.20,
    salePrice: 14.50,
    stockQuantity: 28,
    minimumStockLevel: 10,
    unit: "Piece",
    supplier: "AutoZone Pro",
    description: "99% filtration efficiency for 10,000 miles interval",
    createdAt: "2026-01-10T11:20:00Z"
  },
  {
    _id: "prod_6",
    id: "prod_6",
    name: "OEM Engine Air Filter",
    sku: "FLT-AIR-E02",
    category: "Filters",
    type: "Storable",
    costPrice: 11.00,
    salePrice: 28.00,
    stockQuantity: 19,
    minimumStockLevel: 8,
    unit: "Piece",
    supplier: "AutoZone Pro",
    description: "Multi-fiber high density engine intake air filter",
    createdAt: "2026-01-10T11:25:00Z"
  },
  {
    _id: "prod_7",
    id: "prod_7",
    name: "Activated Carbon Cabin Air Filter",
    sku: "FLT-CAB-C03",
    category: "Filters",
    type: "Storable",
    costPrice: 9.50,
    salePrice: 24.00,
    stockQuantity: 16,
    minimumStockLevel: 6,
    unit: "Piece",
    supplier: "AutoZone Pro",
    description: "Neutralizes odor and filters pollen and allergens",
    createdAt: "2026-01-10T11:30:00Z"
  },
  {
    _id: "prod_8",
    id: "prod_8",
    name: "Laser Iridium Spark Plugs (Pack of 4)",
    sku: "IGN-SPK-IR4",
    category: "Ignition",
    type: "Storable",
    costPrice: 28.00,
    salePrice: 64.00,
    stockQuantity: 8,
    minimumStockLevel: 5,
    unit: "Pack",
    supplier: "Napa Direct",
    description: "Ultra-fine wire laser welded center electrode",
    createdAt: "2026-01-10T11:35:00Z"
  },
  {
    _id: "prod_9",
    id: "prod_9",
    name: "AGM Heavy Duty Battery 12V 800CCA",
    sku: "BAT-AGM-800",
    category: "Electrical",
    type: "Storable",
    costPrice: 120.00,
    salePrice: 219.00,
    stockQuantity: 0,
    minimumStockLevel: 4,
    unit: "Unit",
    supplier: "Napa Direct",
    description: "Maintenance free absorbed glass mat battery for start-stop",
    createdAt: "2026-01-10T11:40:00Z"
  },
  {
    _id: "prod_10",
    id: "prod_10",
    name: "DOT 4 Synthetic Brake Fluid (1 Liter)",
    sku: "FLD-BRK-DOT4",
    category: "Fluids & Oils",
    type: "Storable",
    costPrice: 6.50,
    salePrice: 16.50,
    stockQuantity: 22,
    minimumStockLevel: 8,
    unit: "Bottle",
    supplier: "AutoZone Pro",
    description: "High boiling point DOT 4 brake & hydraulic clutch fluid",
    createdAt: "2026-01-10T11:45:00Z"
  },
  {
    _id: "prod_11",
    id: "prod_11",
    name: "Standard Diagnostic & Mechanical Labor Rate (Hourly)",
    sku: "LAB-STD-001",
    category: "Labor",
    type: "Service",
    costPrice: 0,
    salePrice: 95.00,
    stockQuantity: 999,
    minimumStockLevel: 0,
    unit: "Hour",
    description: "Certified master technician labor per hour",
    createdAt: "2026-01-10T11:50:00Z"
  }
];

export const INITIAL_PACKAGES = [
  {
    _id: "pkg_1",
    id: "pkg_1",
    name: "Express Synthetic Oil & Filter Service",
    description: "Full synthetic motor oil up to 5 Qts, OEM quality oil filter, plus 21-point visual inspection.",
    price: 69.99,
    labourCost: 25.00,
    partsCost: 30.00,
    type: "Package",
    items: [
      { productId: "prod_1", name: "Full Synthetic Motor Oil 5W-30 (5 QT)", quantity: 1, price: 49.99 },
      { productId: "prod_5", name: "High Performance Spin-On Oil Filter", quantity: 1, price: 14.50 },
    ],
    createdAt: "2026-01-11T12:00:00Z"
  },
  {
    _id: "pkg_2",
    id: "pkg_2",
    name: "Complete Front Brake Service Bundle",
    description: "Premium ceramic front pads, rotor resurfacing or inspection, caliper hardware lubrication, brake fluid top-up.",
    price: 249.99,
    labourCost: 95.00,
    partsCost: 85.00,
    type: "Package",
    items: [
      { productId: "prod_2", name: "Premium Ceramic Brake Pads (Front Set)", quantity: 1, price: 85.00 },
      { productId: "prod_10", name: "DOT 4 Synthetic Brake Fluid (1 Liter)", quantity: 1, price: 16.50 },
    ],
    createdAt: "2026-01-11T12:05:00Z"
  },
  {
    _id: "pkg_3",
    id: "pkg_3",
    name: "Major 40,000 Mile Comprehensive Tune-Up",
    description: "Spark plugs replacement, engine and cabin filters, synthetic oil service, throttle body clean, full computer OBD-II scan.",
    price: 399.99,
    labourCost: 190.00,
    partsCost: 140.00,
    type: "Package",
    items: [
      { productId: "prod_1", name: "Full Synthetic Motor Oil 5W-30 (5 QT)", quantity: 1, price: 49.99 },
      { productId: "prod_5", name: "High Performance Spin-On Oil Filter", quantity: 1, price: 14.50 },
      { productId: "prod_6", name: "OEM Engine Air Filter", quantity: 1, price: 28.00 },
      { productId: "prod_7", name: "Activated Carbon Cabin Air Filter", quantity: 1, price: 24.00 },
      { productId: "prod_8", name: "Laser Iridium Spark Plugs (Pack of 4)", quantity: 1, price: 64.00 },
    ],
    createdAt: "2026-01-11T12:10:00Z"
  }
];

export const INITIAL_EMPLOYEES = [
  {
    _id: "emp_1",
    id: "emp_1",
    name: "Alex Morgan",
    email: "alex.m@apexautocare.com",
    phone: "+1 555-010-1001",
    designation: "Lead Master Technician",
    speciality: "Diagnostics & Engine Performance",
    hourlyRate: 85.00,
    status: "active",
    joinedDate: "2024-03-01",
    createdAt: "2026-01-10T08:00:00Z"
  },
  {
    _id: "emp_2",
    id: "emp_2",
    name: "Carlos Mendez",
    email: "carlos.m@apexautocare.com",
    phone: "+1 555-010-1002",
    designation: "Senior Transmission Specialist",
    speciality: "Powertrain & Transmission",
    hourlyRate: 65.00,
    status: "active",
    joinedDate: "2024-06-15",
    createdAt: "2026-01-10T08:05:00Z"
  },
  {
    _id: "emp_3",
    id: "emp_3",
    name: "James Wilson",
    email: "james.w@apexautocare.com",
    phone: "+1 555-010-1003",
    designation: "Brake & Suspension Specialist",
    speciality: "Brakes, Steering & Alignment",
    hourlyRate: 55.00,
    status: "active",
    joinedDate: "2025-01-10",
    createdAt: "2026-01-10T08:10:00Z"
  },
  {
    _id: "emp_4",
    id: "emp_4",
    name: "Elena Rostova",
    email: "elena.r@apexautocare.com",
    phone: "+1 555-010-1004",
    designation: "Electrical & Hybrid Specialist",
    speciality: "Wiring, Sensors & High-Voltage Systems",
    hourlyRate: 70.00,
    status: "active",
    joinedDate: "2025-04-01",
    createdAt: "2026-01-10T08:15:00Z"
  }
];

export const INITIAL_REPAIRS = [
  {
    _id: "rep_1",
    id: "rep_1",
    repair_number: "REP-2026-001",
    sequence: 1,
    client: { _id: "client_1", name: "Michael Chang", phone: "+1 555-019-2831" },
    client_id: "client_1",
    fleet: { _id: "veh_1", registrationNumber: "TX-784-KPL", make: "Toyota", model: "Camry", year: "2022" },
    fleet_id: "veh_1",
    technician: "Alex Morgan",
    technician_id: "emp_1",
    fault: "Front brake grinding noise when decelerating from highway speeds",
    status: "in_progress",
    date: "2026-10-28T09:00:00Z",
    estimated_cost: 320.00,
    deposit: 50.00,
    notes: "Rotor surface uneven. Recommending front pads and rotor replacement.",
    invoice: {
      invoice_number: "INV-2026-001",
      total_amount: 320.00,
      paid_amount: 50.00,
      payment_status: "partial"
    },
    createdAt: "2026-10-28T09:00:00Z"
  },
  {
    _id: "rep_2",
    id: "rep_2",
    repair_number: "REP-2026-002",
    sequence: 2,
    client: { _id: "client_2", name: "Sarah Jenkins", phone: "+1 555-014-9923" },
    client_id: "client_2",
    fleet: { _id: "veh_3", registrationNumber: "TX-442-MND", make: "Honda", model: "Civic", year: "2021" },
    fleet_id: "veh_3",
    technician: "James Wilson",
    technician_id: "emp_3",
    fault: "Regular oil service & squeak on cold morning starts",
    status: "received",
    date: "2026-10-30T10:15:00Z",
    estimated_cost: 110.00,
    deposit: 0,
    notes: "Auxiliary belt inspection required.",
    invoice: {
      invoice_number: "INV-2026-002",
      total_amount: 110.00,
      paid_amount: 0,
      payment_status: "unpaid"
    },
    createdAt: "2026-10-30T10:15:00Z"
  },
  {
    _id: "rep_3",
    id: "rep_3",
    repair_number: "REP-2026-003",
    sequence: 3,
    client: { _id: "client_3", name: "Metro Logistics Services", phone: "+1 555-018-7744" },
    client_id: "client_3",
    fleet: { _id: "veh_4", registrationNumber: "FLT-01-MTR", make: "Ford", model: "F-150", year: "2023" },
    fleet_id: "veh_4",
    technician: "Carlos Mendez",
    technician_id: "emp_2",
    fault: "Transmission fluid flush & differential service",
    status: "completed",
    date: "2026-10-25T08:30:00Z",
    estimated_cost: 480.00,
    deposit: 480.00,
    notes: "Service completed on schedule. Test driven 10 miles with zero slippage.",
    invoice: {
      invoice_number: "INV-2026-003",
      total_amount: 480.00,
      paid_amount: 480.00,
      payment_status: "paid"
    },
    createdAt: "2026-10-25T08:30:00Z"
  },
  {
    _id: "rep_4",
    id: "rep_4",
    repair_number: "REP-2026-004",
    sequence: 4,
    client: { _id: "client_4", name: "Marcus Vance", phone: "+1 555-012-3344" },
    client_id: "client_4",
    fleet: { _id: "veh_6", registrationNumber: "TX-902-BWM", make: "BMW", model: "3 Series", year: "2020" },
    fleet_id: "veh_6",
    technician: "Elena Rostova",
    technician_id: "emp_4",
    fault: "Check Engine Light (code P0301 cylinder 1 misfire)",
    status: "in_progress",
    date: "2026-10-29T14:00:00Z",
    estimated_cost: 215.00,
    deposit: 0,
    notes: "Found fouled spark plug on cylinder 1. Replaced ignition coil for testing.",
    invoice: {
      invoice_number: "INV-2026-004",
      total_amount: 215.00,
      paid_amount: 0,
      payment_status: "unpaid"
    },
    createdAt: "2026-10-29T14:00:00Z"
  }
];

export const INITIAL_WORK_ORDERS = [
  {
    _id: "wo_1",
    id: "wo_1",
    orderNumber: "WO-2026-0101",
    client: "client_1",
    clientName: "Michael Chang",
    fleet: "veh_1",
    vehicleName: "TX-784-KPL (Toyota Camry)",
    technician: "emp_1",
    status: "In Progress",
    priority: "High",
    notes: "Front brake overhaul and synthetic oil change.",
    items: [
      { _id: "wo_it_1", product: "prod_2", name: "Premium Ceramic Brake Pads (Front Set)", quantity: 1, unitPrice: 85.00, total: 85.00 },
      { _id: "wo_it_2", product: "prod_4", name: "Vented Disc Brake Rotor (Front)", quantity: 2, unitPrice: 110.00, total: 220.00 },
      { _id: "wo_it_3", product: "prod_1", name: "Full Synthetic Motor Oil 5W-30 (5 QT)", quantity: 1, unitPrice: 49.99, total: 49.99 },
    ],
    totalAmount: 354.99,
    startDate: "2026-10-28T09:30:00Z",
    dueDate: "2026-10-31T17:00:00Z",
    createdAt: "2026-10-28T09:30:00Z"
  },
  {
    _id: "wo_2",
    id: "wo_2",
    orderNumber: "WO-2026-0102",
    client: "client_3",
    clientName: "Metro Logistics Services",
    fleet: "veh_4",
    vehicleName: "FLT-01-MTR (Ford F-150)",
    technician: "emp_2",
    status: "Completed",
    priority: "Medium",
    notes: "Transmission service complete.",
    items: [
      { _id: "wo_it_4", product: "prod_11", name: "Standard Diagnostic & Labor Rate (Hourly)", quantity: 3, unitPrice: 95.00, total: 285.00 }
    ],
    totalAmount: 285.00,
    startDate: "2026-10-25T08:30:00Z",
    dueDate: "2026-10-25T16:00:00Z",
    createdAt: "2026-10-25T08:30:00Z"
  }
];

export const INITIAL_INVOICES = [
  {
    _id: "inv_1",
    id: "inv_1",
    invoice_number: "INV-2026-001",
    client: { _id: "client_1", name: "Michael Chang", email: "m.chang@example.com", phone: "+1 555-019-2831" },
    client_id: "client_1",
    fleet: { _id: "veh_1", registrationNumber: "TX-784-KPL", name: "Toyota Camry 2022" },
    total_amount: 320.00,
    paid_amount: 50.00,
    due_amount: 270.00,
    payment_status: "partial",
    issued_date: "2026-10-28T10:00:00Z",
    dueDate: "2026-11-12T23:59:59Z",
    items: [
      { description: "Front Ceramic Brake Pads", quantity: 1, unit_price: 85.00, total: 85.00 },
      { description: "Front Disc Brake Rotor (Pair)", quantity: 1, unit_price: 140.00, total: 140.00 },
      { description: "Labor (Brake Overhaul)", quantity: 1, unit_price: 95.00, total: 95.00 }
    ],
    payments: [
      { _id: "pay_1", amount: 50.00, method: "Credit Card", paid_at: "2026-10-28T10:05:00Z" }
    ],
    createdAt: "2026-10-28T10:00:00Z"
  },
  {
    _id: "inv_2",
    id: "inv_2",
    invoice_number: "INV-2026-002",
    client: { _id: "client_2", name: "Sarah Jenkins", email: "s.jenkins@apexdesign.io", phone: "+1 555-014-9923" },
    client_id: "client_2",
    fleet: { _id: "veh_3", registrationNumber: "TX-442-MND", name: "Honda Civic 2021" },
    total_amount: 110.00,
    paid_amount: 0.00,
    due_amount: 110.00,
    payment_status: "unpaid",
    issued_date: "2026-10-30T10:30:00Z",
    dueDate: "2026-11-14T23:59:59Z",
    items: [
      { description: "Synthetic Oil Service & Filter", quantity: 1, unit_price: 69.99, total: 69.99 },
      { description: "Visual Inspection & Diagnostic", quantity: 1, unit_price: 40.01, total: 40.01 }
    ],
    payments: [],
    createdAt: "2026-10-30T10:30:00Z"
  },
  {
    _id: "inv_3",
    id: "inv_3",
    invoice_number: "INV-2026-003",
    client: { _id: "client_3", name: "Metro Logistics Services", email: "fleet@metrologistics.com", phone: "+1 555-018-7744" },
    client_id: "client_3",
    fleet: { _id: "veh_4", registrationNumber: "FLT-01-MTR", name: "Ford F-150 2023" },
    total_amount: 480.00,
    paid_amount: 480.00,
    due_amount: 0.00,
    payment_status: "paid",
    issued_date: "2026-10-25T11:00:00Z",
    dueDate: "2026-11-25T23:59:59Z",
    items: [
      { description: "Transmission Fluid Flush & Pan Filter", quantity: 1, unit_price: 260.00, total: 260.00 },
      { description: "Rear Differential Oil Service", quantity: 1, unit_price: 125.00, total: 125.00 },
      { description: "Fleet Safety Multi-Point Inspection", quantity: 1, unit_price: 95.00, total: 95.00 }
    ],
    payments: [
      { _id: "pay_2", amount: 480.00, method: "Bank Transfer", paid_at: "2026-10-26T09:00:00Z" }
    ],
    createdAt: "2026-10-25T11:00:00Z"
  }
];

export const INITIAL_APPOINTMENTS = [
  {
    _id: "apt_1",
    id: "apt_1",
    client: "client_1",
    clientName: "Michael Chang",
    fleet: "veh_1",
    vehicleName: "TX-784-KPL (Toyota Camry)",
    service: "Synthetic Oil Service & Multi-Point Inspection",
    technician: "Alex Morgan",
    scheduledAt: "2026-11-02T10:00:00Z",
    durationMinutes: 60,
    status: "Confirmed",
    notes: "Customer will wait in workshop client lounge."
  },
  {
    _id: "apt_2",
    id: "apt_2",
    client: "client_4",
    clientName: "Marcus Vance",
    fleet: "veh_6",
    vehicleName: "TX-902-BWM (BMW 3 Series)",
    service: "Check Engine Light Diagnostics & Coil Replacement",
    technician: "Elena Rostova",
    scheduledAt: "2026-11-03T14:30:00Z",
    durationMinutes: 90,
    status: "Scheduled",
    notes: "Needs loaner vehicle if taking longer than 2 hours."
  },
  {
    _id: "apt_3",
    id: "apt_3",
    client: "client_5",
    clientName: "Emily Watson",
    fleet: "veh_7",
    vehicleName: "TX-551-GLC (Mercedes-Benz GLC 300)",
    service: "Brake Fluid Exchange & Inspection",
    technician: "James Wilson",
    scheduledAt: "2026-11-04T09:00:00Z",
    durationMinutes: 45,
    status: "Scheduled",
    notes: "First time customer."
  }
];

export const INITIAL_INSPECTIONS = [
  {
    _id: "ins_1",
    id: "ins_1",
    client: "client_1",
    clientName: "Michael Chang",
    fleet: "veh_1",
    vehicleName: "TX-784-KPL (Toyota Camry)",
    inspector: "Alex Morgan",
    date: "2026-10-28",
    status: "Completed",
    overallScore: "Yellow",
    notes: "Brakes require attention. Tires and fluids in healthy green status.",
    items: [
      { category: "Brake System", name: "Front Brake Pads", status: "Red", notes: "3mm remaining, replace immediately" },
      { category: "Brake System", name: "Rear Brake Pads", status: "Yellow", notes: "5mm remaining, check at next service" },
      { category: "Under Hood", name: "Engine Oil Level & Quality", status: "Green", notes: "Clean, correct level" },
      { category: "Tires & Suspension", name: "Tread Depth", status: "Green", notes: "All tires 7/32 or better" },
      { category: "Electrical", name: "12V Battery Health", status: "Green", notes: "Tested at 12.6V, 650 CCA" },
    ]
  }
];

export const INITIAL_ESTIMATES = [
  {
    _id: "est_1",
    id: "est_1",
    estimateNumber: "EST-2026-0042",
    client: "client_5",
    clientName: "Emily Watson",
    fleet: "veh_7",
    vehicleName: "TX-551-GLC (Mercedes-Benz GLC 300)",
    status: "Approved",
    validUntil: "2026-11-15",
    total: 310.00,
    notes: "Mercedes-Benz Service B Inspection and Cabin Air Filter replacement",
    items: [
      { description: "Synthetic Oil Service (Mobil 1 ESP 0W-40)", quantity: 1, unitPrice: 85.00, total: 85.00 },
      { description: "Cabin Air Filter Activated Charcoal OEM", quantity: 1, unitPrice: 35.00, total: 35.00 },
      { description: "Comprehensive System Diagnostic & Reset", quantity: 1, unitPrice: 190.00, total: 190.00 }
    ],
    createdAt: "2026-10-29T16:00:00Z"
  }
];

export const INITIAL_SUPPLIERS = [
  {
    _id: "sup_1",
    id: "sup_1",
    name: "AutoZone Pro Commercial",
    company: "AutoZone Commercial Division",
    contactPerson: "David Miller",
    phone: "+1 555-010-3344",
    email: "orders@autozonepro.mock",
    address: "2400 Airport Blvd, Austin, TX",
    terms: "Net 30",
    createdAt: "2026-01-10T08:00:00Z"
  },
  {
    _id: "sup_2",
    id: "sup_2",
    name: "WorldPac OEM Distribution",
    company: "WorldPac Wholesale Auto Parts",
    contactPerson: "Rachel Green",
    phone: "+1 555-010-8822",
    email: "austin.hub@worldpac.mock",
    address: "10900 Metric Blvd, Austin, TX",
    terms: "Net 15",
    createdAt: "2026-01-10T08:05:00Z"
  },
  {
    _id: "sup_3",
    id: "sup_3",
    name: "NAPA Auto Parts Direct",
    company: "NAPA Commercial",
    contactPerson: "Brian Clark",
    phone: "+1 555-010-9911",
    email: "commercial@napa-direct.mock",
    address: "4501 E Ben White Blvd, Austin, TX",
    terms: "Net 30",
    createdAt: "2026-01-10T08:10:00Z"
  }
];

export const INITIAL_PURCHASES = [
  {
    _id: "po_1",
    id: "po_1",
    poNumber: "PO-2026-0012",
    supplier: "sup_2",
    supplierName: "WorldPac OEM Distribution",
    orderDate: "2026-10-24T11:00:00Z",
    status: "Received",
    total: 380.00,
    items: [
      { productId: "prod_2", name: "Premium Ceramic Brake Pads (Front Set)", quantity: 6, unitCost: 38.00, total: 228.00 },
      { productId: "prod_3", name: "Premium Ceramic Brake Pads (Rear Set)", quantity: 4, unitCost: 34.00, total: 136.00 },
    ],
    receivedDate: "2026-10-26T14:00:00Z",
    createdAt: "2026-10-24T11:00:00Z"
  },
  {
    _id: "po_2",
    id: "po_2",
    poNumber: "PO-2026-0013",
    supplier: "sup_3",
    supplierName: "NAPA Auto Parts Direct",
    orderDate: "2026-10-29T09:30:00Z",
    status: "Pending",
    total: 480.00,
    items: [
      { productId: "prod_9", name: "AGM Heavy Duty Battery 12V 800CCA", quantity: 4, unitCost: 120.00, total: 480.00 }
    ],
    createdAt: "2026-10-29T09:30:00Z"
  }
];

export const INITIAL_REMINDERS = [
  {
    _id: "rem_1",
    id: "rem_1",
    client: "client_1",
    clientName: "Michael Chang",
    fleet: "veh_1",
    vehicleName: "TX-784-KPL (Toyota Camry)",
    reminderType: "Oil Change Due",
    dueDate: "2026-11-05",
    status: "Pending",
    notificationMethod: "SMS & Email",
    notes: "5,000 miles since last synthetic oil service."
  },
  {
    _id: "rem_2",
    id: "rem_2",
    client: "client_3",
    clientName: "Metro Logistics Services",
    fleet: "veh_4",
    vehicleName: "FLT-01-MTR (Ford F-150)",
    reminderType: "Tire Rotation & Alignment",
    dueDate: "2026-11-10",
    status: "Pending",
    notificationMethod: "Email",
    notes: "Quarterly fleet maintenance schedule."
  },
  {
    _id: "rem_3",
    id: "rem_3",
    client: "client_2",
    clientName: "Sarah Jenkins",
    fleet: "veh_3",
    vehicleName: "TX-442-MND (Honda Civic)",
    reminderType: "Annual State Inspection",
    dueDate: "2026-11-20",
    status: "Pending",
    notificationMethod: "SMS",
    notes: "State sticker expires end of month."
  }
];

export const INITIAL_TIME_ENTRIES = [
  {
    _id: "time_1",
    id: "time_1",
    employee: "emp_1",
    employeeName: "Alex Morgan",
    jobCard: "rep_1",
    jobRef: "REP-2026-001 (Michael Chang - Toyota Camry)",
    hours: 2.5,
    date: "2026-10-28",
    description: "Front brake pad teardown, rotor inspection and bleeding system.",
    status: "Approved"
  },
  {
    _id: "time_2",
    id: "time_2",
    employee: "emp_2",
    employeeName: "Carlos Mendez",
    jobCard: "rep_3",
    jobRef: "REP-2026-003 (Metro Logistics - Ford F-150)",
    hours: 3.0,
    date: "2026-10-25",
    description: "Complete transmission pan drop, filter replacement, and fluid flush.",
    status: "Approved"
  }
];

export const INITIAL_VEHICLE_EXITS = [
  {
    _id: "exit_1",
    id: "exit_1",
    gatePassNumber: "GP-2026-0089",
    client: "client_3",
    clientName: "Metro Logistics Services",
    fleet: "veh_4",
    vehicleName: "FLT-01-MTR (Ford F-150 2023)",
    exitDate: "2026-10-26T16:30:00Z",
    driverName: "Robert Gomez (Fleet Driver)",
    releasedBy: "Alex Morgan",
    invoicePaid: true,
    inspectionDone: true,
    notes: "Keys handed over to fleet driver after road test."
  }
];

export const INITIAL_INVENTORY_MOVEMENTS = [
  {
    _id: "mov_1",
    id: "mov_1",
    productId: "prod_1",
    productName: "Full Synthetic Motor Oil 5W-30 (5 QT)",
    type: "STOCK_IN",
    quantity: 50,
    previousStock: 0,
    newStock: 50,
    reason: "Initial stock intake from AutoZone Pro",
    referenceId: "PO-2026-0001",
    date: "2026-10-15T10:00:00Z"
  },
  {
    _id: "mov_2",
    id: "mov_2",
    productId: "prod_1",
    productName: "Full Synthetic Motor Oil 5W-30 (5 QT)",
    type: "STOCK_OUT",
    quantity: 8,
    previousStock: 50,
    newStock: 42,
    reason: "Consumed for Work Orders",
    referenceId: "WO-2026-0099",
    date: "2026-10-28T14:30:00Z"
  },
  {
    _id: "mov_3",
    id: "mov_3",
    productId: "prod_4",
    productName: "Vented Disc Brake Rotor (Front)",
    type: "STOCK_OUT",
    quantity: 3,
    previousStock: 6,
    newStock: 3,
    reason: "Installed on Michael Chang's Camry",
    referenceId: "REP-2026-001",
    date: "2026-10-28T11:00:00Z"
  }
];

export const INITIAL_USERS = [
  {
    _id: "usr_owner_1",
    id: "usr_owner_1",
    name: "Alex Morgan",
    email: "owner@workshopos.com",
    role: "owner",
    phone: "+1 555-019-2834",
    status: "active",
    companyId: "comp_1",
    companyName: "Apex Auto Care",
    permissions: {}
  },
  {
    _id: "usr_staff_2",
    id: "usr_staff_2",
    name: "Sarah Jenkins",
    email: "sarah@workshopos.com",
    role: "admin",
    phone: "+1 555-019-2835",
    status: "active",
    companyId: "comp_1",
    companyName: "Apex Auto Care",
    permissions: {
      client: "admin",
      fleet: "admin",
      product: "admin",
      repair: "admin",
      invoice: "admin"
    }
  },
  {
    _id: "usr_staff_3",
    id: "usr_staff_3",
    name: "Carlos Mendez",
    email: "carlos@workshopos.com",
    role: "staff",
    phone: "+1 555-019-2836",
    status: "active",
    companyId: "comp_1",
    companyName: "Apex Auto Care",
    permissions: {
      client: "view",
      fleet: "view",
      repair: "edit",
      workorder: "edit"
    }
  }
];

export const INITIAL_COMPANIES = [
  {
    _id: "comp_1",
    id: "comp_1",
    name: "Apex Auto Care",
    workshopName: "Apex Auto Care & Diagnostics",
    email: "service@apexautocare.com",
    phone: "+1 555-019-2834",
    address: "1048 Industrial Parkway, Suite B",
    city: "Austin",
    country: "United States",
    status: "active",
    plan: "Pro",
    userCount: 4,
    ownerName: "Alex Morgan",
    ownerEmail: "owner@workshopos.com",
    subscription: {
      status: "active",
      plan: "Pro",
      expiresAt: "2028-12-31T23:59:59.000Z",
      maxUsers: 15,
      billingCycle: "monthly",
      price: 99
    },
    createdAt: "2026-01-01T10:00:00Z"
  },
  {
    _id: "comp_2",
    id: "comp_2",
    name: "Precision Motor Works",
    workshopName: "Precision German Auto Specialists",
    email: "contact@precisionmotor.com",
    phone: "+1 555-012-7722",
    city: "Dallas",
    country: "United States",
    status: "active",
    plan: "Pro",
    userCount: 6,
    ownerName: "Helmut Weber",
    ownerEmail: "helmut@precisionmotor.com",
    subscription: {
      status: "active",
      plan: "Pro",
      expiresAt: "2028-12-31T23:59:59.000Z",
      maxUsers: 20
    },
    createdAt: "2026-01-15T09:00:00Z"
  },
  {
    _id: "comp_3",
    id: "comp_3",
    name: "TurboTech Tuning Garage",
    workshopName: "TurboTech Motorsport",
    email: "info@turbotech.io",
    phone: "+1 555-018-4455",
    city: "Houston",
    country: "United States",
    status: "trial",
    plan: "Trial",
    userCount: 2,
    ownerName: "Dean Reynolds",
    ownerEmail: "dean@turbotech.io",
    subscription: {
      status: "trial",
      plan: "Trial",
      expiresAt: "2026-11-15T23:59:59.000Z",
      maxUsers: 5
    },
    createdAt: "2026-10-01T14:30:00Z"
  }
];

export const INITIAL_ACTIVITY_LOGS = [
  {
    _id: "log_1",
    id: "log_1",
    user: "Alex Morgan (Owner)",
    action: "CREATED_CLIENT",
    details: "Added client Michael Chang with 2 vehicles (Toyota Camry & RAV4)",
    ip: "192.168.1.101",
    createdAt: "2026-10-28T09:10:00Z"
  },
  {
    _id: "log_2",
    id: "log_2",
    user: "Alex Morgan (Owner)",
    action: "UPDATED_WORK_ORDER",
    details: "Work order WO-2026-0101 status changed to In Progress",
    ip: "192.168.1.101",
    createdAt: "2026-10-28T09:35:00Z"
  },
  {
    _id: "log_3",
    id: "log_3",
    user: "Sarah Jenkins (Admin)",
    action: "GENERATED_INVOICE",
    details: "Created invoice INV-2026-002 for $110.00",
    ip: "192.168.1.105",
    createdAt: "2026-10-30T10:30:00Z"
  }
];

