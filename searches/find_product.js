'use strict';

const { dockvantaRequest } = require('../lib/client');

async function perform(z, bundle) {
  const input = bundle?.inputData || {};
  const { data } = await dockvantaRequest(z, bundle, {
    method: 'GET',
    path: '/api/v1/products',
    params: {
      search: input.search,
      status: input.status,
      limit: input.limit || 25,
      page: input.page || 1,
    },
  });

  if (Array.isArray(data)) {
    return data;
  }
  return Array.isArray(data?.items) ? data.items : [];
}

module.exports = {
  key: 'find_product',
  noun: 'Product',
  display: {
    label: 'Find Product',
    description: 'Searches the DockVanta product catalog by SKU, name, or barcode (`GET /api/v1/products`).',
  },
  operation: {
    inputFields: [
      {
        key: 'search',
        label: 'Search Query',
        type: 'string',
        required: true,
        helpText: 'SKU, product name, or GTIN/UPC query string.',
      },
      {
        key: 'status',
        label: 'Product Status',
        type: 'string',
        required: false,
        choices: {
          active: 'Active',
          inactive: 'Inactive',
          archived: 'Archived',
        },
      },
      {
        key: 'limit',
        label: 'Limit',
        type: 'integer',
        required: false,
        default: '25',
      },
    ],
    perform,
    sample: {
      id: 'aaaaaaaa-1111-2222-3333-bbbbbbbbbbbb',
      sku: 'STEAK-RIBEYE-16',
      name: 'Ribeye Steak 16oz',
      productType: 'finished_good',
      isNonStock: false,
      status: 'active',
      nominalWeightLb: 1.0,
      basePriceUsd: 34.95,
      gtinUpc: '012345678905',
      updatedAt: '2026-12-08T10:00:00Z',
    },
    outputFields: [
      { key: 'id', label: 'Product ID' },
      { key: 'sku', label: 'SKU' },
      { key: 'name', label: 'Name' },
      { key: 'productType', label: 'Product Type' },
      { key: 'isNonStock', label: 'Non-Stock', type: 'boolean' },
      { key: 'status', label: 'Status' },
      { key: 'nominalWeightLb', label: 'Nominal Weight (lb)', type: 'number' },
      { key: 'basePriceUsd', label: 'Base Price (USD)', type: 'number' },
      { key: 'gtinUpc', label: 'GTIN / UPC' },
    ],
  },
};
