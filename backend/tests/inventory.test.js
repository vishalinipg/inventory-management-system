const request = require('supertest');
const app = require('../server');
const db = require('../config/db');

let adminToken;
let staffToken;
let testProductId;
const createdPurchaseIds = [];
const createdSaleIds = [];

const getStock = async (pid) => {
  const [[row]] = await db.query('SELECT Quantity_In_Stock FROM Product WHERE Product_ID = ?', [pid]);
  return row.Quantity_In_Stock;
};

beforeAll(async () => {
  const adminRes = await request(app)
    .post('/api/auth/login')
    .send({ username: 'admin', password: 'admin123' });
  expect(adminRes.status).toBe(200);
  adminToken = adminRes.body.token;

  const staffRes = await request(app)
    .post('/api/auth/login')
    .send({ username: 'staff1', password: 'staff123' });
  expect(staffRes.status).toBe(200);
  staffToken = staffRes.body.token;

  const [prod] = await db.query(
    'INSERT INTO Product (Product_Name, Unit_Price, Quantity_In_Stock, Reorder_Level, Category_ID) VALUES (?, ?, ?, ?, ?)',
    [`__JEST_TEST_${Date.now()}`, 100.0, 0, 2, 1]
  );
  testProductId = prod.insertId;
});

afterAll(async () => {
  for (const sid of createdSaleIds) {
    await db.query('DELETE FROM Sales WHERE Sales_ID = ?', [sid]).catch(() => {});
  }
  for (const pid of createdPurchaseIds) {
    await db.query('DELETE FROM Purchase WHERE Purchase_ID = ?', [pid]).catch(() => {});
  }
  if (testProductId) {
    await db.query('DELETE FROM Product WHERE Product_ID = ?', [testProductId]).catch(() => {});
  }
  await db.end();
});

describe('Auth & RBAC', () => {
  test('rejects invalid login with 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'wrongpassword' });
    expect(res.status).toBe(401);
  });

  test('returns normalized user shape on GET /api/auth/me', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ username: 'admin', role: 'Admin' });
    expect(res.body.user.id).toBeDefined();
  });

  test('rejects invalid JWT with 403', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.token.here');
    expect(res.status).toBe(403);
  });

  test('denies Staff access to Admin-only endpoints', async () => {
    const checks = [
      request(app).get('/api/auth/users').set('Authorization', `Bearer ${staffToken}`),
      request(app).post('/api/categories').set('Authorization', `Bearer ${staffToken}`).send({ Category_Name: 'Nope' }),
      request(app).delete('/api/customers/1').set('Authorization', `Bearer ${staffToken}`),
      request(app).put('/api/purchases/1').set('Authorization', `Bearer ${staffToken}`).send({}),
      request(app).put('/api/sales/1').set('Authorization', `Bearer ${staffToken}`).send({}),
    ];
    const results = await Promise.all(checks);
    for (const r of results) {
      expect(r.status).toBe(403);
    }
  });
});

describe('Input validation & edge cases', () => {
  test('rejects non-string category name with 400', async () => {
    const res = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ Category_Name: 123 });
    expect(res.status).toBe(400);
  });

  test('rejects invalid prices (null, empty, whitespace, negative)', async () => {
    for (const badPrice of [null, '', '   ', -5]) {
      const res = await request(app)
        .post('/api/purchases')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          Purchase_Date: '2026-12-25',
          Supplier_ID: 1,
          items: [{ Product_ID: testProductId, Quantity_Purchased: 1, Purchase_Price: badPrice }],
        });
      expect(res.status).toBe(400);
    }
  });

  test('rejects impossible calendar dates and non-leap Feb 29', async () => {
    for (const badDate of ['2026-02-31', '2026-02-29']) {
      const res = await request(app)
        .post('/api/purchases')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          Purchase_Date: badDate,
          Supplier_ID: 1,
          items: [{ Product_ID: testProductId, Quantity_Purchased: 1, Purchase_Price: 10 }],
        });
      expect(res.status).toBe(400);
    }
  });

  test('rejects duplicate Product_ID with type mismatch (1 vs "1")', async () => {
    const res = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        Sales_Date: '2026-12-25',
        Customer_ID: 1,
        items: [
          { Product_ID: testProductId, Quantity_Sold: 1, Selling_Price: 10 },
          { Product_ID: String(testProductId), Quantity_Sold: 1, Selling_Price: 10 },
        ],
      });
    expect(res.status).toBe(400);
  });
});

describe('Transactions, rollback, net-delta reconciliation & concurrency', () => {
  let purchId;
  let saleId;

  test('zero-price purchase (leap day) increments stock and persists 0.00', async () => {
    const res = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        Purchase_Date: '2024-02-29',
        Supplier_ID: 1,
        items: [{ Product_ID: testProductId, Quantity_Purchased: 10, Purchase_Price: 0 }],
      });
    expect(res.status).toBe(201);
    purchId = res.body.id;
    createdPurchaseIds.push(purchId);

    expect(await getStock(testProductId)).toBe(10);
    const [[detail]] = await db.query(
      'SELECT Quantity_Purchased, Purchase_Price FROM Purchase_Details WHERE Purchase_ID = ? AND Product_ID = ?',
      [purchId, testProductId]
    );
    expect(detail.Quantity_Purchased).toBe(10);
    expect(detail.Purchase_Price).toBe('0.00');
  });

  test('multi-item rollback preserves header, detail, and stock counts', async () => {
    const [[pBefore]] = await db.query('SELECT COUNT(*) AS c FROM Purchase');
    const [[pdBefore]] = await db.query('SELECT COUNT(*) AS c FROM Purchase_Details');
    const stockBefore = await getStock(testProductId);

    const res = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        Purchase_Date: '2026-12-25',
        Supplier_ID: 1,
        items: [
          { Product_ID: testProductId, Quantity_Purchased: 5, Purchase_Price: 10 },
          { Product_ID: 999999, Quantity_Purchased: 1, Purchase_Price: 10 },
        ],
      });
    expect(res.status).toBe(404);

    const [[pAfter]] = await db.query('SELECT COUNT(*) AS c FROM Purchase');
    const [[pdAfter]] = await db.query('SELECT COUNT(*) AS c FROM Purchase_Details');
    expect(pAfter.c).toBe(pBefore.c);
    expect(pdAfter.c).toBe(pdBefore.c);
    expect(await getStock(testProductId)).toBe(stockBefore);
  });

  test('partially sold purchase supports net-delta edits and blocks negative stock', async () => {
    // Sell 6 -> stock 10 -> 4
    const sRes = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        Sales_Date: '2026-12-25',
        Customer_ID: 1,
        items: [{ Product_ID: testProductId, Quantity_Sold: 6, Selling_Price: 100 }],
      });
    expect(sRes.status).toBe(201);
    saleId = sRes.body.id;
    createdSaleIds.push(saleId);
    expect(await getStock(testProductId)).toBe(4);

    // 10 -> 8 (delta -2 -> stock 2)
    const e1 = await request(app)
      .put(`/api/purchases/${purchId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ Purchase_Date: '2026-12-25', Supplier_ID: 1, items: [{ Product_ID: testProductId, Quantity_Purchased: 8, Purchase_Price: 50 }] });
    expect(e1.status).toBe(200);
    expect(await getStock(testProductId)).toBe(2);

    // 8 -> 8 (delta 0 -> stock 2)
    const e2 = await request(app)
      .put(`/api/purchases/${purchId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ Purchase_Date: '2026-12-25', Supplier_ID: 1, items: [{ Product_ID: testProductId, Quantity_Purchased: 8, Purchase_Price: 55 }] });
    expect(e2.status).toBe(200);
    expect(await getStock(testProductId)).toBe(2);

    // 8 -> 12 (delta +4 -> stock 6)
    const e3 = await request(app)
      .put(`/api/purchases/${purchId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ Purchase_Date: '2026-12-25', Supplier_ID: 1, items: [{ Product_ID: testProductId, Quantity_Purchased: 12, Purchase_Price: 55 }] });
    expect(e3.status).toBe(200);
    expect(await getStock(testProductId)).toBe(6);

    // 12 -> 5 when stock is 6 (delta -7 -> -1, rejected)
    const e4 = await request(app)
      .put(`/api/purchases/${purchId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ Purchase_Date: '2026-12-25', Supplier_ID: 1, items: [{ Product_ID: testProductId, Quantity_Purchased: 5, Purchase_Price: 55 }] });
    expect(e4.status).toBe(400);
    expect(await getStock(testProductId)).toBe(6);

    // Delete partially sold purchase rejected
    const delFail = await request(app)
      .delete(`/api/purchases/${purchId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delFail.status).toBe(400);
    expect(await getStock(testProductId)).toBe(6);
  });

  test('concurrent sales prevent overselling against limited stock', async () => {
    await db.query('UPDATE Product SET Quantity_In_Stock = 10 WHERE Product_ID = ?', [testProductId]);
    const payload = {
      Sales_Date: '2026-12-25',
      Customer_ID: 1,
      items: [{ Product_ID: testProductId, Quantity_Sold: 7, Selling_Price: 100 }],
    };
    const [a, b] = await Promise.all([
      request(app).post('/api/sales').set('Authorization', `Bearer ${adminToken}`).send(payload),
      request(app).post('/api/sales').set('Authorization', `Bearer ${adminToken}`).send(payload),
    ]);
    if (a.body?.id) createdSaleIds.push(a.body.id);
    if (b.body?.id) createdSaleIds.push(b.body.id);

    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([201, 400]);
    expect(await getStock(testProductId)).toBe(3);
  });

  test('concurrent edits to the same purchase serialize cleanly and match stock', async () => {
    const stockBefore = await getStock(testProductId);
    const [[beforeDetail]] = await db.query(
      'SELECT Quantity_Purchased FROM Purchase_Details WHERE Purchase_ID = ? AND Product_ID = ?',
      [purchId, testProductId]
    );
    const oldQty = Number(beforeDetail.Quantity_Purchased);

    const [eA, eB] = await Promise.all([
      request(app)
        .put(`/api/purchases/${purchId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ Purchase_Date: '2026-12-25', Supplier_ID: 1, items: [{ Product_ID: testProductId, Quantity_Purchased: oldQty + 2, Purchase_Price: 55 }] }),
      request(app)
        .put(`/api/purchases/${purchId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ Purchase_Date: '2026-12-25', Supplier_ID: 1, items: [{ Product_ID: testProductId, Quantity_Purchased: oldQty + 4, Purchase_Price: 55 }] }),
    ]);

    expect([eA.status, eB.status]).toEqual([200, 200]);

    const [[afterDetail]] = await db.query(
      'SELECT Quantity_Purchased FROM Purchase_Details WHERE Purchase_ID = ? AND Product_ID = ?',
      [purchId, testProductId]
    );
    const expectedDelta = Number(afterDetail.Quantity_Purchased) - oldQty;
    expect(await getStock(testProductId)).toBe(stockBefore + expectedDelta);
  });

  test('concurrent purchase (+5) and sale (-3) update stock accurately', async () => {
    const stockBefore = await getStock(testProductId);
    const [pRes, sRes] = await Promise.all([
      request(app)
        .post('/api/purchases')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ Purchase_Date: '2026-12-25', Supplier_ID: 1, items: [{ Product_ID: testProductId, Quantity_Purchased: 5, Purchase_Price: 50 }] }),
      request(app)
        .post('/api/sales')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ Sales_Date: '2026-12-25', Customer_ID: 1, items: [{ Product_ID: testProductId, Quantity_Sold: 3, Selling_Price: 100 }] }),
    ]);
    if (pRes.body?.id) createdPurchaseIds.push(pRes.body.id);
    if (sRes.body?.id) createdSaleIds.push(sRes.body.id);

    expect(pRes.status).toBe(201);
    expect(sRes.status).toBe(201);
    expect(await getStock(testProductId)).toBe(stockBefore + 5 - 3);
  });

  test('dashboard endpoint succeeds under strict ONLY_FULL_GROUP_BY', async () => {
    const res = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.top_products.length).toBeGreaterThan(0);
  });
});
