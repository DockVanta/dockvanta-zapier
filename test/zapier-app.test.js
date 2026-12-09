'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const zapier = require('zapier-platform-core');

const App = require('../index');
const {
  computeWebhookSignature,
  verifyWebhookSignature,
  parseRetryAfterMs,
  dockvantaRequest,
} = require('../lib/client');
const { validateAppStructure } = require('./validate-app');

const appTester = zapier.createAppTester(App);

function startMockServer(handler) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      const chunks = [];
      for await (const chunk of req) {
        chunks.push(chunk);
      }
      const rawBody = Buffer.concat(chunks).toString('utf8');
      let jsonBody;
      try {
        jsonBody = rawBody ? JSON.parse(rawBody) : undefined;
      } catch {
        jsonBody = undefined;
      }

      const url = new URL(req.url, 'http://127.0.0.1');
      await handler({ req, res, url, rawBody, jsonBody });
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${address.port}`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

test('Zapier app passes schema and structure validation', () => {
  validateAppStructure();
});

test('authentication.test calls GET /api/v1/me with X-Dockvanta-Api-Key and returns tenantName', async () => {
  let capturedHeaders;
  let capturedPath;

  const server = await startMockServer(({ req, res, url }) => {
    capturedHeaders = req.headers;
    capturedPath = url.pathname;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        tenantId: 'd802e030-a205-41c1-88d9-23626ce970d9',
        tenantSlug: 'acme-cold-storage',
        tenantName: 'Acme Cold Storage',
        scopes: ['orders:read', 'orders:write', 'webhooks:manage'],
        warehouses: [{ id: 'wh-1', code: 'CHI-1', name: 'Chicago Cold' }],
      }),
    );
  });

  try {
    const result = await appTester(App.authentication.test, {
      authData: {
        apiKey: 'dvk_test_secret_key',
        baseUrl: server.baseUrl,
      },
    });

    assert.equal(capturedPath, '/api/v1/me');
    assert.equal(capturedHeaders['x-dockvanta-api-key'], 'dvk_test_secret_key');
    assert.equal(result.tenantName, 'Acme Cold Storage');
    assert.equal(result.tenantSlug, 'acme-cold-storage');
  } finally {
    await server.close();
  }
});

test('authentication.test throws RefreshAuthError on 401', async () => {
  const server = await startMockServer(({ res }) => {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ detail: 'Invalid API key' }));
  });

  try {
    await assert.rejects(
      () =>
        appTester(App.authentication.test, {
          authData: { apiKey: 'dvk_bad', baseUrl: server.baseUrl },
        }),
      /Invalid API key/,
    );
  } finally {
    await server.close();
  }
});

test('429 Retry-After backoff retries and succeeds', async () => {
  let attempts = 0;
  const delays = [];

  assert.equal(parseRetryAfterMs('2'), 2000);
  assert.equal(parseRetryAfterMs('0'), 0);

  const z = {
    errors: {
      Error: class extends Error {
        constructor(msg, name, status) {
          super(msg);
          this.name = name;
          this.status = status;
        }
      },
      RefreshAuthError: class extends Error {},
    },
    request: async () => {
      attempts += 1;
      if (attempts < 3) {
        return {
          status: 429,
          headers: { 'retry-after': '1' },
          data: { detail: 'Too many requests' },
        };
      }
      return {
        status: 200,
        headers: {},
        data: { ok: true },
      };
    },
  };

  const result = await dockvantaRequest(
    z,
    { authData: { apiKey: 'dvk_rate_test', baseUrl: 'https://api.dockvanta.com' } },
    {
      method: 'GET',
      path: '/api/v1/me',
      sleepFn: async (ms) => {
        delays.push(ms);
      },
    },
  );

  assert.equal(attempts, 3);
  assert.deepEqual(delays, [1000, 1000]);
  assert.deepEqual(result.data, { ok: true });
});

test('REST Hook subscribe/unsubscribe lifecycle calls POST/DELETE /api/v1/webhooks', async () => {
  const requests = [];
  const server = await startMockServer(({ req, res, url, jsonBody }) => {
    requests.push({ method: req.method, path: url.pathname, body: jsonBody });
    if (req.method === 'POST' && url.pathname === '/api/v1/webhooks') {
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          id: 'sub-123',
          name: jsonBody.name,
          targetUrl: jsonBody.targetUrl,
          eventTypes: jsonBody.eventTypes,
          signingSecret: 'whsec_test_secret_123456',
          status: 'active',
          createdAt: '2026-12-08T12:00:00Z',
        }),
      );
      return;
    }
    if (req.method === 'DELETE' && url.pathname === '/api/v1/webhooks/sub-123') {
      res.writeHead(204);
      res.end();
      return;
    }
    res.writeHead(404);
    res.end();
  });

  try {
    const bundle = {
      authData: { apiKey: 'dvk_hook_key', baseUrl: server.baseUrl },
      targetUrl: 'https://hooks.zapier.com/hooks/standard/123/abc/',
    };

    const subscribeData = await appTester(
      App.triggers.order_received.operation.performSubscribe,
      bundle,
    );
    assert.equal(subscribeData.id, 'sub-123');
    assert.equal(subscribeData.signingSecret, 'whsec_test_secret_123456');

    assert.equal(requests[0].method, 'POST');
    assert.equal(requests[0].path, '/api/v1/webhooks');
    assert.deepEqual(requests[0].body.eventTypes, ['order.received']);
    assert.equal(requests[0].body.targetUrl, bundle.targetUrl);
    assert.ok(requests[0].body.description);

    await appTester(App.triggers.order_received.operation.performUnsubscribe, {
      ...bundle,
      subscribeData,
    });
    assert.equal(requests[1].method, 'DELETE');
    assert.equal(requests[1].path, '/api/v1/webhooks/sub-123');
  } finally {
    await server.close();
  }
});

test('verifyWebhookSignature enforces HMAC-SHA256 v1 and 300s replay window', () => {
  const secret = 'whsec_abcdef123456';
  const rawBody = '{"id":"evt-1","type":"order.received","data":{"orderNumber":"SO-1"}}';
  const now = 1765200000;
  const sig = computeWebhookSignature(secret, now, rawBody);

  assert.equal(
    verifyWebhookSignature({
      rawBody,
      signingSecret: secret,
      headers: {
        'X-Dockvanta-Timestamp': String(now),
        'X-Dockvanta-Signature': sig,
      },
      nowSeconds: now + 120,
    }).valid,
    true,
  );

  // Tampered body
  assert.deepEqual(
    verifyWebhookSignature({
      rawBody: rawBody.replace('SO-1', 'SO-2'),
      signingSecret: secret,
      headers: {
        'X-Dockvanta-Timestamp': String(now),
        'X-Dockvanta-Signature': sig,
      },
      nowSeconds: now,
    }),
    { valid: false, reason: 'signature_mismatch' },
  );

  // Outside 300s replay window
  assert.deepEqual(
    verifyWebhookSignature({
      rawBody,
      signingSecret: secret,
      headers: {
        'X-Dockvanta-Timestamp': String(now),
        'X-Dockvanta-Signature': sig,
      },
      nowSeconds: now + 301,
    }),
    { valid: false, reason: 'timestamp_out_of_window' },
  );
});

test('REST Hook trigger perform verifies signature and unwraps WebhookEnvelope', async () => {
  const secret = 'whsec_trigger_secret';
  const envelope = {
    id: 'evt-order-1',
    type: 'order.dispatched',
    createdAt: '2026-12-08T13:15:00Z',
    tenantId: 'tenant-1',
    data: {
      saleOrderId: 'so-100',
      orderNumber: 'SO-100',
      dispatchId: 'dsp-1',
      dispatchNumber: 'DSP-001',
    },
  };
  const rawBody = JSON.stringify(envelope);
  const ts = Math.floor(Date.now() / 1000);
  const sig = computeWebhookSignature(secret, ts, rawBody);

  const items = await appTester(App.triggers.order_dispatched.operation.perform, {
    authData: { apiKey: 'dvk_test', baseUrl: 'https://api.dockvanta.com' },
    subscribeData: { id: 'sub-1', signingSecret: secret },
    cleanedRequest: envelope,
    rawRequest: {
      content: rawBody,
      headers: {
        'X-Dockvanta-Timestamp': String(ts),
        'X-Dockvanta-Signature': sig,
      },
    },
  });

  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'evt-order-1');
  assert.equal(items[0].eventType, 'order.dispatched');
  assert.equal(items[0].orderNumber, 'SO-100');
  assert.equal(items[0].dispatchNumber, 'DSP-001');

  // Rejects bad signature
  await assert.rejects(
    () =>
      appTester(App.triggers.order_dispatched.operation.perform, {
        authData: { apiKey: 'dvk_test', baseUrl: 'https://api.dockvanta.com' },
        subscribeData: { id: 'sub-1', signingSecret: secret },
        cleanedRequest: envelope,
        rawRequest: {
          content: rawBody,
          headers: {
            'X-Dockvanta-Timestamp': String(ts),
            'X-Dockvanta-Signature': 'v1=0000',
          },
        },
      }),
    /signature verification failed/,
  );
});

test('trigger performList fallback polls /api/v1/orders and /api/v1/inventory', async () => {
  const seenUrls = [];
  const server = await startMockServer(({ res, url }) => {
    seenUrls.push(`${url.pathname}${url.search}`);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    if (url.pathname === '/api/v1/orders') {
      res.end(JSON.stringify([{ id: 'ord-1', orderNumber: 'SO-100', status: 'dispatched' }]));
      return;
    }
    if (url.pathname === '/api/v1/inventory') {
      res.end(JSON.stringify([{ id: 'stk-1', productSku: 'SKU-1', availableQuantity: 15 }]));
      return;
    }
    res.end('[]');
  });

  try {
    const orderItems = await appTester(App.triggers.order_dispatched.operation.performList, {
      authData: { apiKey: 'dvk_test', baseUrl: server.baseUrl },
      inputData: { warehouseId: 'wh-1' },
    });
    assert.equal(orderItems.length, 1);
    assert.equal(orderItems[0].orderNumber, 'SO-100');

    const invItems = await appTester(App.triggers.inventory_adjusted.operation.performList, {
      authData: { apiKey: 'dvk_test', baseUrl: server.baseUrl },
      inputData: { search: 'SKU-1' },
    });
    assert.equal(invItems.length, 1);
    assert.equal(invItems[0].productSku, 'SKU-1');

    assert.ok(seenUrls[0].startsWith('/api/v1/orders?'));
    assert.ok(seenUrls[0].includes('status=dispatched'));
    assert.ok(seenUrls[1].startsWith('/api/v1/inventory?'));
    assert.ok(seenUrls[1].includes('search=SKU-1'));
  } finally {
    await server.close();
  }
});

test('creates (create_order, create_shipment) and searches (find_inventory_availability, find_product)', async () => {
  const availabilityQueries = [];
  const server = await startMockServer(({ req, res, url, jsonBody }) => {
    if (req.method === 'POST' && url.pathname === '/api/v1/orders') {
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          id: 'so-new-1',
          orderNumber: jsonBody.orderNumber,
          customerId: jsonBody.customerId,
          warehouseId: jsonBody.warehouseId,
          status: 'released',
        }),
      );
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/v1/shipments') {
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          id: 'shp-new-1',
          preparationNumber: 'SHP-2026-0099',
          saleOrderId: jsonBody.saleOrderId,
          status: 'prepared',
          isCarrierReady: true,
        }),
      );
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/v1/availability') {
      const skus = (url.searchParams.get('skus') || '').split(',').filter(Boolean);
      availabilityQueries.push(skus.length);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          as_of: '2026-12-08T16:00:00Z',
          items: skus.map((sku) => ({ sku, known: true, available_qty: 10 })),
        }),
      );
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/v1/products') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify([
          { id: 'prod-1', sku: 'STEAK-RIBEYE-16', name: 'Ribeye Steak 16oz', status: 'active' },
        ]),
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  try {
    const createdOrder = await appTester(App.creates.create_order.operation.perform, {
      authData: { apiKey: 'dvk_test', baseUrl: server.baseUrl },
      inputData: {
        customerId: 'cust-1',
        warehouseId: 'wh-1',
        orderNumber: 'SO-9001',
        lines: [{ productId: 'prod-1', productUomId: 'uom-1', orderedQuantity: 3 }],
      },
    });
    assert.equal(createdOrder.id, 'so-new-1');
    assert.equal(createdOrder.orderNumber, 'SO-9001');

    const createdShipment = await appTester(App.creates.create_shipment.operation.perform, {
      authData: { apiKey: 'dvk_test', baseUrl: server.baseUrl },
      inputData: {
        saleOrderId: 'so-new-1',
        packageIds: ['pkg-1', 'pkg-2'],
        externalReference: 'EXT-99',
      },
    });
    assert.equal(createdShipment.id, 'shp-new-1');
    assert.equal(createdShipment.preparationNumber, 'SHP-2026-0099');

    // Test 55 SKUs -> batched into 50 + 5
    const manySkus = Array.from({ length: 55 }, (_, i) => `SKU-${i + 1}`).join(',');
    const avail = await appTester(App.searches.find_inventory_availability.operation.perform, {
      authData: { apiKey: 'dvk_test', baseUrl: server.baseUrl },
      inputData: { skus: manySkus },
    });
    assert.equal(avail.length, 55);
    assert.deepEqual(availabilityQueries, [50, 5]);
    assert.equal(avail[0].id, 'SKU-1');

    const products = await appTester(App.searches.find_product.operation.perform, {
      authData: { apiKey: 'dvk_test', baseUrl: server.baseUrl },
      inputData: { search: 'RIBEYE' },
    });
    assert.equal(products.length, 1);
    assert.equal(products[0].sku, 'STEAK-RIBEYE-16');
  } finally {
    await server.close();
  }
});
