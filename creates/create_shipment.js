'use strict';

const { dockvantaRequest, normalizeSkuList } = require('../lib/client');

async function perform(z, bundle) {
  const input = bundle.inputData || {};
  const packageIds = normalizeSkuList(input.packageIds);

  const body = {
    saleOrderId: input.saleOrderId,
    packageIds,
    ...(input.requestedShipDate ? { requestedShipDate: input.requestedShipDate } : {}),
    ...(input.externalReference ? { externalReference: input.externalReference } : {}),
    ...(input.notes ? { notes: input.notes } : {}),
  };

  const { data } = await dockvantaRequest(z, bundle, {
    method: 'POST',
    path: '/api/v1/shipments',
    body,
  });

  return data;
}

module.exports = {
  key: 'create_shipment',
  noun: 'Shipment',
  display: {
    label: 'Create Shipment Preparation',
    description: 'Creates a shipment preparation for packed outbound packages on a DockVanta sale order.',
  },
  operation: {
    inputFields: [
      { key: 'saleOrderId', label: 'Sale Order ID', type: 'string', required: true },
      {
        key: 'packageIds',
        label: 'Package IDs',
        type: 'string',
        required: true,
        list: true,
        helpText: 'One or more packed outbound package UUIDs (comma-separated or list).',
      },
      { key: 'requestedShipDate', label: 'Requested Ship Date', type: 'string', required: false },
      { key: 'externalReference', label: 'External Reference', type: 'string', required: false },
      { key: 'notes', label: 'Notes', type: 'text', required: false },
    ],
    perform,
    sample: {
      id: '77777777-7777-7777-7777-777777777777',
      saleOrderId: '33333333-3333-3333-3333-333333333333',
      warehouseId: '22222222-2222-2222-2222-222222222222',
      customerId: '11111111-1111-1111-1111-111111111111',
      preparationNumber: 'SHP-2026-0001',
      status: 'prepared',
      readinessStatus: 'ready',
      isCarrierReady: true,
      createdAt: '2026-12-08T14:00:00Z',
    },
    outputFields: [
      { key: 'id', label: 'Shipment Preparation ID' },
      { key: 'preparationNumber', label: 'Preparation Number' },
      { key: 'saleOrderId', label: 'Sale Order ID' },
      { key: 'status', label: 'Status' },
      { key: 'readinessStatus', label: 'Readiness Status' },
      { key: 'isCarrierReady', label: 'Carrier Ready', type: 'boolean' },
      { key: 'createdAt', label: 'Created At' },
    ],
  },
};
