// tests/e2e-all-modules.mjs
const BASE_URL = 'http://localhost:5199/api';

async function req(method, path, body = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${BASE_URL}${path}`, opts);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, ok: res.ok, data: json };
}

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
}

async function run() {
  console.log('🚀 Starting WorkshopOS End-to-End Verification Test Suite...\n');

  // 1. Dashboard Stats
  console.log('1. Testing Dashboard Stats (/api/dashboard/stats)...');
  const dashRes = await req('GET', '/dashboard/stats');
  assert(dashRes.ok && dashRes.data.stats, `Dashboard stats failed: ${JSON.stringify(dashRes)}`);
  console.log(`   ✓ Dashboard stats returned: ${dashRes.data.stats.totalCompanies} company, ${dashRes.data.stats.totalUsers} users, ${dashRes.data.stats.totalClients} clients.`);

  // 2. Auth Login
  console.log('\n2. Testing Authentication (/api/auth/login)...');
  const loginRes = await req('POST', '/auth/login', {
    email: 'owner@workshopos.com',
    password: 'password'
  });
  assert(loginRes.ok && loginRes.data.token, `Login failed: ${JSON.stringify(loginRes)}`);
  assert(loginRes.data.user.email === 'owner@workshopos.com', 'User email mismatch');
  console.log(`   ✓ Logged in as ${loginRes.data.user.name} (${loginRes.data.user.role}). JWT token acquired.`);

  // 3. Auth Me
  console.log('\n3. Testing Auth Me (/api/auth/me)...');
  const meRes = await req('GET', '/auth/me');
  assert(meRes.ok && meRes.data.email, `Auth me failed: ${JSON.stringify(meRes)}`);
  console.log(`   ✓ Auth Me returned user: ${meRes.data.name}`);

  // 4. Companies
  console.log('\n4. Testing Companies (/api/companies)...');
  const compRes = await req('GET', '/companies');
  assert(compRes.ok && compRes.data.companies.length > 0, 'No companies found');
  const comp = compRes.data.companies[0];
  console.log(`   ✓ Company found: ${comp.name} (Plan: ${comp.plan})`);

  // 5. Users CRUD
  console.log('\n5. Testing Users CRUD (/api/users)...');
  const newUserRes = await req('POST', '/users', {
    name: 'E2E Test Technician',
    email: `tech_${Date.now()}@workshopos.com`,
    password: 'Password123!',
    role: 'technician',
    phone: '+1 555-010-9999'
  });
  assert(newUserRes.ok && newUserRes.data.id, `Create user failed: ${JSON.stringify(newUserRes)}`);
  const createdUserId = newUserRes.data.id;
  console.log(`   ✓ Created user: ${newUserRes.data.name} (ID: ${createdUserId})`);

  const roleRes = await req('PUT', `/users/${createdUserId}/role`, { role: 'manager' });
  assert(roleRes.ok && roleRes.data.role === 'manager', 'Role update failed');
  console.log(`   ✓ Updated user role to: ${roleRes.data.role}`);

  const delUserRes = await req('DELETE', `/users/${createdUserId}`);
  assert(delUserRes.ok, 'Delete user failed');
  console.log(`   ✓ Deleted test user successfully.`);

  // 6. Subscriptions
  console.log('\n6. Testing Subscriptions (/api/subscriptions/me & /plan)...');
  const subRes = await req('GET', '/subscriptions/me');
  assert(subRes.ok && subRes.data.plan === 'Pro', 'Subscription me failed');
  const planRes = await req('GET', '/subscriptions/plan');
  assert(planRes.ok && planRes.data.price > 0, 'Subscription plan failed');
  console.log(`   ✓ Subscription verified: ${subRes.data.plan} ($${planRes.data.price}/mo).`);

  // 7. Manufacturers & Models
  console.log('\n7. Testing Manufacturers & Models (/api/manufacturers, /api/models)...');
  const mfgRes = await req('GET', '/manufacturers');
  assert(mfgRes.ok && mfgRes.data.manufacturers.length > 0, 'Manufacturers failed');
  const toyota = mfgRes.data.manufacturers.find(m => m.name === 'Toyota') || mfgRes.data.manufacturers[0];
  console.log(`   ✓ Manufacturers verified: ${mfgRes.data.manufacturers.length} manufacturers (found ${toyota.name}).`);

  const modelsRes = await req('GET', `/models?manufacturerId=${toyota.id}`);
  assert(modelsRes.ok && modelsRes.data.models.length > 0, 'Models failed');
  console.log(`   ✓ Models verified for ${toyota.name}: ${modelsRes.data.models.map(m => m.name).join(', ')}.`);

  // 8. Packages
  console.log('\n8. Testing Packages (/api/packages)...');
  const pkgRes = await req('GET', '/packages');
  assert(pkgRes.ok && pkgRes.data.packages.length > 0, 'Packages failed');
  console.log(`   ✓ Packages verified: ${pkgRes.data.packages.length} packages (found ${pkgRes.data.packages[0].name}).`);

  // 9. Products & Smart Inventory Ledger
  console.log('\n9. Testing Products & Smart Inventory (/api/products, /api/inventory)...');
  const prodSku = `PAD-${Date.now().toString().slice(-6)}`;
  const prodRes = await req('POST', '/products', {
    name: 'Performance Ceramic Brake Pads',
    sku: prodSku,
    type: 'Part',
    category: 'Braking',
    costPrice: 42.50,
    salePrice: 89.00,
    openingStock: 25,
    minimumStock: 5
  });
  assert(prodRes.ok && prodRes.data.id, `Product creation failed: ${JSON.stringify(prodRes)}`);
  const product = prodRes.data;
  console.log(`   ✓ Created product: ${product.name} (SKU: ${product.sku}, Stock: ${product.stockQuantity})`);

  // Post stock out movement
  const stockOutRes = await req('POST', '/inventory/movements', {
    productId: product.id,
    type: 'STOCK_OUT',
    quantity: 5,
    reason: 'Job Card usage test'
  });
  assert(stockOutRes.ok, `Stock out movement failed: ${JSON.stringify(stockOutRes)}`);
  console.log(`   ✓ Stock ledger posted STOCK_OUT of 5 units.`);

  // Verify updated balance on product
  const getProdRes = await req('GET', `/products/${product.id}`);
  assert(getProdRes.ok && getProdRes.data.stockQuantity === 20, `Stock balance mismatch: expected 20, got ${getProdRes.data.stockQuantity}`);
  console.log(`   ✓ Product stock reconciled accurately: 25 - 5 = ${getProdRes.data.stockQuantity} units.`);

  // 10. Suppliers & Purchases (with auto-stock receipt)
  console.log('\n10. Testing Suppliers & Purchases (/api/suppliers, /api/purchases)...');
  const supListRes = await req('GET', '/suppliers');
  assert(supListRes.ok && supListRes.data.suppliers.length > 0, 'No suppliers found');
  const supplier = supListRes.data.suppliers[0];
  console.log(`   ✓ Supplier found: ${supplier.name}`);

  // Create Purchase Order for our product
  const poRes = await req('POST', '/purchases', {
    supplierId: supplier.id,
    supplierName: supplier.name,
    items: [
      {
        productId: product.id,
        name: product.name,
        quantity: 10,
        unitCost: 40.00
      }
    ],
    notes: 'Urgent restocking order'
  });
  assert(poRes.ok && poRes.data.id, `PO creation failed: ${JSON.stringify(poRes)}`);
  const po = poRes.data;
  console.log(`   ✓ Created Purchase Order: ${po.sequenceNumber} for 10 units.`);

  // Receive Purchase Order
  const poReceiveRes = await req('POST', `/purchases/${po.id}/receive`);
  assert(poReceiveRes.ok && poReceiveRes.data.status === 'Received', 'PO receive failed');
  console.log(`   ✓ Marked PO ${po.sequenceNumber} as Received.`);

  // Verify stock auto-increased on product
  const getProdAfterPo = await req('GET', `/products/${product.id}`);
  assert(getProdAfterPo.ok && getProdAfterPo.data.stockQuantity === 30, `Auto stock receipt failed: expected 30, got ${getProdAfterPo.data.stockQuantity}`);
  console.log(`   ✓ Product stock automatically increased via ledger: 20 + 10 = ${getProdAfterPo.data.stockQuantity} units.`);

  // 11. Repairing (Job Cards) & Invoices
  console.log('\n11. Testing Repairing Job Cards & Invoices (/api/repairing, /api/invoices)...');
  // First pick a client and vehicle
  const clientsRes = await req('GET', '/clients');
  assert(clientsRes.ok && clientsRes.data.items && clientsRes.data.items.length > 0, 'No clients found');
  const client = clientsRes.data.items[0];
  const vehicle = client.vehicles && client.vehicles.length > 0 ? client.vehicles[0] : { id: 'veh_demo', registrationNumber: 'TEST-123' };

  const repRes = await req('POST', '/repairing', {
    clientId: client.id,
    clientName: client.name,
    vehicleId: vehicle.id,
    vehicleName: `${vehicle.registrationNumber || 'VEH'} (${vehicle.make || 'Toyota'} ${vehicle.model || 'Camry'})`,
    receivingDatetime: new Date().toISOString(),
    fault: 'Engine knocking and brake squeak',
    estimateItems: [
      {
        productId: product.id,
        description: 'Brake Pads Replacement',
        quantity: 1,
        price: 89.00
      }
    ]
  });
  assert(repRes.ok && repRes.data.sequenceNumber.startsWith('REP-'), `Repair creation failed: ${JSON.stringify(repRes)}`);
  const repair = repRes.data;
  console.log(`   ✓ Created Job Card: ${repair.sequenceNumber} (ID: ${repair.id}, Total: $${repair.estimateTotal}).`);

  // Generate Invoice
  const invRes = await req('POST', `/repairing/${repair.id}/invoice`, {
    paymentMethod: 'Credit Card',
    paymentStatus: 'paid',
    notes: 'Settled at reception'
  });
  assert(invRes.ok && invRes.data.invoice.invoiceNumber.startsWith('INV-'), `Invoice generation failed: ${JSON.stringify(invRes)}`);
  console.log(`   ✓ Generated Invoice: ${invRes.data.invoice.invoiceNumber} (Status: ${invRes.data.invoice.paymentStatus}).`);

  // Verify Invoices List
  const invListRes = await req('GET', '/invoices');
  assert(invListRes.ok && invListRes.data.items.some(i => i.invoiceNumber === invRes.data.invoice.invoiceNumber), 'Invoice list missing invoice');
  console.log(`   ✓ Invoice verified in /api/invoices list.`);

  // 12. Service Reminders
  console.log('\n12. Testing Service Reminders (/api/reminders)...');
  const remRes = await req('POST', '/reminders', {
    clientId: client.id,
    clientName: client.name,
    vehicleId: vehicle.id,
    vehicleName: vehicle.registrationNumber || 'VEH-01',
    type: 'Brake Inspection',
    dueDate: new Date(Date.now() + 86400000 * 30).toISOString(),
    notificationMethod: 'SMS & Email',
    notes: 'Follow-up brake inspection after pad replacement'
  });
  assert(remRes.ok && remRes.data.id, `Reminder creation failed: ${JSON.stringify(remRes)}`);
  const reminder = remRes.data;
  console.log(`   ✓ Created Service Reminder: ${reminder.type} due ${reminder.dueDate.slice(0, 10)}.`);

  const remNotifyRes = await req('POST', `/reminders/${reminder.id}/notify`);
  assert(remNotifyRes.ok, 'Reminder notification failed');
  console.log(`   ✓ Triggered customer notification for reminder: ${remNotifyRes.data.message}`);

  // 13. Vehicle Exits (Gate Pass)
  console.log('\n13. Testing Vehicle Exits & Gate Pass (/api/vehicle-exits)...');
  const exitRes = await req('POST', '/vehicle-exits', {
    clientId: client.id,
    clientName: client.name,
    vehicleId: vehicle.id,
    vehicleName: vehicle.registrationNumber || 'VEH-01',
    status: 'Ready',
    repairsCompleted: true,
    finalInspectionDone: true,
    invoiceSettled: true,
    documentsReady: true,
    customerHandoverConfirmed: true,
    notes: 'All items checked and vehicle detailed for handover.'
  });
  assert(exitRes.ok && exitRes.data.gatePassNumber.startsWith('GP-'), `Vehicle exit failed: ${JSON.stringify(exitRes)}`);
  const exit = exitRes.data;
  console.log(`   ✓ Created Vehicle Exit Gate Pass: ${exit.gatePassNumber} (Status: ${exit.status}).`);

  // 14. Activity Logs
  console.log('\n14. Testing Activity Logs (/api/activity-logs)...');
  const logsRes = await req('GET', '/activity-logs');
  assert(logsRes.ok && logsRes.data.logs.length > 0, 'No activity logs found');
  console.log(`   ✓ Activity logs recorded: ${logsRes.data.logs.length} events logged.`);

  console.log('\n===============================================================');
  console.log('🎉 ALL BACKEND MODULES PASSED END-TO-END VERIFICATION CLEANLY!');
  console.log('===============================================================');
}

run().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});

