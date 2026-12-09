'use strict';

const {
  MAX_AVAILABILITY_SKUS_PER_REQUEST,
  dockvantaRequest,
  normalizeSkuList,
} = require('../lib/client');

async function perform(z, bundle) {
  const skus = normalizeSkuList(bundle?.inputData?.skus);
  if (skus.length === 0) {
    return [];
  }

  const results = [];
  for (let i = 0; i < skus.length; i += MAX_AVAILABILITY_SKUS_PER_REQUEST) {
    const chunk = skus.slice(i, i + MAX_AVAILABILITY_SKUS_PER_REQUEST);
    const { data } = await dockvantaRequest(z, bundle, {
      method: 'GET',
      path: '/api/v1/availability',
      params: { skus: chunk.join(',') },
    });

    const items = Array.isArray(data?.items) ? data.items : [];
    for (const item of items) {
      results.push({
        id: item.sku,
        as_of: data?.as_of || null,
        ...item,
      });
    }
  }

  return results;
}

module.exports = {
  key: 'find_inventory_availability',
  noun: 'Inventory Availability',
  display: {
    label: 'Find Inventory Availability',
    description: 'Looks up available, on-hand, and allocated quantities by SKU (`GET /api/v1/availability`).',
  },
  operation: {
    inputFields: [
      {
        key: 'skus',
        label: 'SKUs',
        type: 'string',
        required: true,
        helpText: 'One or more SKUs separated by commas (automatically batched in groups of 50).',
      },
    ],
    perform,
    sample: {
      id: 'STEAK-RIBEYE-16',
      sku: 'STEAK-RIBEYE-16',
      known: true,
      available_qty: 42,
      on_hand_qty: 50,
      allocated_qty: 8,
      uom: 'EA',
      short_dated: false,
      as_of: '2026-12-08T15:00:00Z',
    },
    outputFields: [
      { key: 'id', label: 'SKU ID' },
      { key: 'sku', label: 'SKU' },
      { key: 'known', label: 'Known SKU', type: 'boolean' },
      { key: 'available_qty', label: 'Available Quantity', type: 'number' },
      { key: 'on_hand_qty', label: 'On-Hand Quantity', type: 'number' },
      { key: 'allocated_qty', label: 'Allocated Quantity', type: 'number' },
      { key: 'uom', label: 'UOM' },
      { key: 'short_dated', label: 'Short Dated', type: 'boolean' },
      { key: 'as_of', label: 'As Of' },
    ],
  },
};
