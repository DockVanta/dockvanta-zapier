'use strict';

const assert = require('node:assert/strict');
const schema = require('zapier-platform-schema');
const App = require('../index');

function serializeAppForSchema(value, counter = { n: 1 }) {
  if (typeof value === 'function') {
    const id = counter.n;
    counter.n += 1;
    return `$func$${id}$f$`;
  }
  if (Array.isArray(value)) {
    return value.map((item) => serializeAppForSchema(item, counter));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = serializeAppForSchema(v, counter);
      }
    }
    return out;
  }
  return value;
}

function validateAppStructure() {
  assert.equal(App.authentication.type, 'custom');
  assert.equal(App.authentication.connectionLabel, '{{tenantName}}');
  assert.ok(App.triggers.order_received);
  assert.ok(App.triggers.order_dispatched);
  assert.ok(App.triggers.shipment_created);
  assert.ok(App.triggers.inventory_adjusted);
  assert.ok(App.creates.create_order);
  assert.ok(App.creates.create_shipment);
  assert.ok(App.searches.find_inventory_availability);
  assert.ok(App.searches.find_product);

  const serialized = serializeAppForSchema(App);
  const result = schema.validateAppDefinition(serialized);
  assert.deepEqual(
    result.errors,
    [],
    `Zapier schema errors: ${JSON.stringify(result.errors, null, 2)}`,
  );

  if (require.main === module) {
    console.log('Zapier App schema validation passed (0 errors).');
  }
}

if (require.main === module) {
  validateAppStructure();
}

module.exports = { validateAppStructure, serializeAppForSchema };
