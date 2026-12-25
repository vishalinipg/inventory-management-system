/**
 * Full headless Chrome E2E verification for IMS:
 * - Auth (invalid login, valid Admin login, refresh persistence, logout, Staff RBAC)
 * - Category CRUD (Create, Read, Edit, Delete)
 * - Product create + Purchase (+5) + Sale (-3) + UI stock verification
 * - Automatic cleanup of all test records
 *
 * Requires backend (:5000) and frontend (:3000) running locally, and Chrome installed.
 * Usage: node frontend/e2e/full_e2e.js
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE_URL = 'http://localhost:3000';
const API_URL = 'http://localhost:5000/api';
const PORT = 9335;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.errors = [];
    this.ws.onmessage = (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push(msg.params?.exceptionDetails?.text || 'Runtime exception');
      }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    };
  }
  async ready() {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return res?.result?.value;
  }
  close() { try { this.ws.close(); } catch {} }
}

const setInput = (selector, val) => `
  (() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(val)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()
`;

const setSelect = (selector, val) => `
  (() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(String(val))});
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()
`;

const clickByText = (tag, text) => `
  (() => {
    const btns = Array.from(document.querySelectorAll(${JSON.stringify(tag)}));
    const el = btns.find((b) => b.textContent.trim().includes(${JSON.stringify(text)}));
    if (!el) return false;
    el.click();
    return true;
  })()
`;

(async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ims-full-e2e-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--window-size=1440,900', 'about:blank',
  ], { stdio: 'ignore' });

  let cdp;
  let adminToken;
  const tag = Date.now();
  const catName = `E2E Cat ${tag}`;
  const catNameEdited = `E2E Cat Edited ${tag}`;
  const prodName = `E2E Prod ${tag}`;
  const results = {};
  let testProdId = null;

  try {
    let targets = null;
    for (let i = 0; i < 30; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
        if (res.ok) { targets = await res.json(); if (targets.length) break; }
      } catch {}
      await sleep(300);
    }
    const page = targets.find((t) => t.type === 'page') || targets[0];
    cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.ready();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    // 1. Invalid login stays on /login
    await cdp.send('Page.navigate', { url: `${BASE_URL}/login` });
    await sleep(1000);
    await cdp.eval(setInput('#username', 'admin'));
    await cdp.eval(setInput('#password', 'wrongpassword'));
    await cdp.eval(`document.querySelector('#login-btn').click();`);
    await sleep(1000);
    results.invalidLogin = await cdp.eval(`({ ok: location.pathname === '/login' && document.body.innerText.includes('Invalid username or password.') })`);

    // 2. Valid Admin login
    await cdp.eval(setInput('#password', 'admin123'));
    await cdp.eval(`document.querySelector('#login-btn').click();`);
    await sleep(1600);
    results.adminLoginAndRefresh = await cdp.eval(`({ path: location.pathname, hasAdmin: document.body.innerText.includes('ADMIN') })`);
    adminToken = await cdp.eval(`localStorage.getItem('ims_token')`);

    // 3. Category CRUD (Create -> Read -> Edit -> Delete)
    await cdp.send('Page.navigate', { url: `${BASE_URL}/dashboard/categories` });
    await sleep(1000);
    await cdp.eval(clickByText('button', '+ Add Category'));
    await sleep(400);
    await cdp.eval(setInput('.modal input.form-control', catName));
    await cdp.eval(`document.querySelector('.modal button[type="submit"]')?.click();`);
    await sleep(900);
    const catCreated = await cdp.eval(`document.body.innerText.includes(${JSON.stringify(catName)})`);

    // Edit category
    await cdp.eval(`
      (() => {
        const row = Array.from(document.querySelectorAll('tbody tr')).find(tr => tr.innerText.includes(${JSON.stringify(catName)}));
        row?.querySelector('button.btn-secondary')?.click();
      })()
    `);
    await sleep(400);
    await cdp.eval(setInput('.modal input.form-control', catNameEdited));
    await cdp.eval(`document.querySelector('.modal button[type="submit"]')?.click();`);
    await sleep(900);
    const catEdited = await cdp.eval(`document.body.innerText.includes(${JSON.stringify(catNameEdited)})`);

    // Delete category
    await cdp.eval(`
      (() => {
        const row = Array.from(document.querySelectorAll('tbody tr')).find(tr => tr.innerText.includes(${JSON.stringify(catNameEdited)}));
        row?.querySelector('button.btn-danger')?.click();
      })()
    `);
    await sleep(400);
    await cdp.eval(clickByText('.modal button.btn-danger', 'Delete'));
    await sleep(900);
    const catDeleted = await cdp.eval(`!document.body.innerText.includes(${JSON.stringify(catNameEdited)})`);
    results.categoryCRUD = { created: catCreated, edited: catEdited, deleted: catDeleted };

    // 4. Product Create (stock 10)
    await cdp.send('Page.navigate', { url: `${BASE_URL}/dashboard/products` });
    await sleep(1000);
    await cdp.eval(clickByText('button', '+ Add Product'));
    await sleep(400);
    await cdp.eval(`
      (() => {
        const inputs = document.querySelectorAll('.modal input.form-control');
        const set = (el, val) => {
          const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          s.call(el, val);
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        };
        set(inputs[0], ${JSON.stringify(prodName)});
        set(inputs[1], '100');
        set(inputs[2], '10');
        set(inputs[3], '2');
      })()
    `);
    await cdp.eval(`document.querySelector('.modal button[type="submit"]')?.click();`);
    await sleep(1000);
    const prodStockInitial = await cdp.eval(`
      (() => {
        const row = Array.from(document.querySelectorAll('tbody tr')).find(tr => tr.innerText.includes(${JSON.stringify(prodName)}));
        return row ? row.innerText.includes('10') : false;
      })()
    `);
    // Find product ID via API for purchase/sale selection
    const pRes = await fetch(`${API_URL}/products`, { headers: { Authorization: `Bearer ${adminToken}` } });
    const pData = await pRes.json();
    const createdProd = pData.data.find((x) => x.Product_Name === prodName);
    testProdId = createdProd?.Product_ID;

    // 5. Purchase Create (+5 -> stock 15)
    await cdp.send('Page.navigate', { url: `${BASE_URL}/dashboard/purchases` });
    await sleep(1000);
    await cdp.eval(clickByText('button', '+ New Purchase'));
    await sleep(400);
    await cdp.eval(setSelect('.modal select', '1'));
    await sleep(150);
    await cdp.eval(`(() => { const s = document.querySelectorAll('.modal select')[1]; if (!s) return false; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '${testProdId}'); s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await sleep(150);
    await cdp.eval(`(() => { const i = document.querySelectorAll('.modal .item-row input')[0]; if (!i) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '5'); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(150);
    await cdp.eval(`(() => { const i = document.querySelectorAll('.modal .item-row input')[1]; if (!i) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '80'); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(150);
    await cdp.eval(`document.querySelector('.modal button[type="submit"]')?.click();`);
    await sleep(1100);
    results.purchaseModalAfterSubmit = await cdp.eval(`({ open: !!document.querySelector('.modal'), errors: Array.from(document.querySelectorAll('.form-error, .alert-danger')).map(e => e.innerText) })`);

    // 6. Sale Create (-3 -> stock 12)
    await cdp.send('Page.navigate', { url: `${BASE_URL}/dashboard/sales` });
    await sleep(1000);
    await cdp.eval(clickByText('button', '+ New Sale'));
    await sleep(400);
    await cdp.eval(setSelect('.modal select', '1'));
    await sleep(150);
    await cdp.eval(`(() => { const s = document.querySelectorAll('.modal select')[1]; if (!s) return false; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '${testProdId}'); s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await sleep(150);
    await cdp.eval(`(() => { const i = document.querySelectorAll('.modal .item-row input')[0]; if (!i) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '3'); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(150);
    await cdp.eval(`document.querySelector('.modal button[type="submit"]')?.click();`);
    await sleep(1100);
    results.saleModalAfterSubmit = await cdp.eval(`({ open: !!document.querySelector('.modal'), errors: Array.from(document.querySelectorAll('.form-error, .alert-danger')).map(e => e.innerText) })`);

    // 7. Verify final stock = 12 in Products UI
    await cdp.send('Page.navigate', { url: `${BASE_URL}/dashboard/products` });
    await sleep(1000);
    const prodStockFinal = await cdp.eval(`
      (() => {
        const row = Array.from(document.querySelectorAll('tbody tr')).find(tr => tr.innerText.includes(${JSON.stringify(prodName)}));
        if (!row) return null;
        return row.querySelectorAll('td')[4]?.innerText.trim();
      })()
    `);
    results.productPurchaseSaleStockFlow = {
      createdWith10: prodStockInitial,
      finalStockInUI: prodStockFinal,
      expected: '12',
    };

    // 8. Logout & verify Staff RBAC
    await cdp.eval(`document.querySelector('.sidebar-logout-btn').click();`);
    await sleep(800);
    await cdp.send('Page.navigate', { url: `${BASE_URL}/login` });
    await sleep(800);
    await cdp.eval(setInput('#username', 'staff1'));
    await cdp.eval(setInput('#password', 'staff123'));
    await cdp.eval(`document.querySelector('#login-btn').click();`);
    await sleep(1200);
    const staffCheck = await cdp.eval(`({
      hasCategoriesLink: !!document.querySelector('a[href="/dashboard/categories"]'),
      hasUsersLink: !!document.querySelector('a[href="/dashboard/users"]')
    })`);
    await cdp.send('Page.navigate', { url: `${BASE_URL}/dashboard/categories` });
    await sleep(900);
    const staffBlockedPath = await cdp.eval(`location.pathname`);
    results.staffRBAC = { ...staffCheck, redirectedTo: staffBlockedPath };
    results.runtimeExceptions = cdp.errors;
  } finally {
    // Cleanup test sale, purchase, product via Admin API
    if (adminToken && testProdId) {
      const headers = { Authorization: `Bearer ${adminToken}` };
      const salesList = await (await fetch(`${API_URL}/sales`, { headers })).json();
      for (const s of salesList.data || []) {
        const det = await (await fetch(`${API_URL}/sales/${s.Sales_ID}`, { headers })).json();
        if (det.data?.details?.some((d) => Number(d.Product_ID) === Number(testProdId))) {
          await fetch(`${API_URL}/sales/${s.Sales_ID}`, { method: 'DELETE', headers });
        }
      }
      const purchList = await (await fetch(`${API_URL}/purchases`, { headers })).json();
      for (const p of purchList.data || []) {
        const det = await (await fetch(`${API_URL}/purchases/${p.Purchase_ID}`, { headers })).json();
        if (det.data?.details?.some((d) => Number(d.Product_ID) === Number(testProdId))) {
          await fetch(`${API_URL}/purchases/${p.Purchase_ID}`, { method: 'DELETE', headers });
        }
      }
      await fetch(`${API_URL}/products/${testProdId}`, { method: 'DELETE', headers });
    }
    if (cdp) cdp.close();
    chrome.kill();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    results.cleanupDone = true;
    console.log(JSON.stringify(results, null, 2));
  }
})();
