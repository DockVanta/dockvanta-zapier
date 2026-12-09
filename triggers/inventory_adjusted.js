'use strict';

const { createWebhookTrigger } = require('./webhookTriggerFactory');

module.exports = createWebhookTrigger({
  key: 'inventory_adjusted',
  noun: 'Inventory Adjustment',
  label: 'Inventory Adjusted',
  description: 'Triggers when warehouse inventory is adjusted or received in DockVanta (`inventory.adjusted`).',
  eventType: 'inventory.adjusted',
  listPath: '/api/v1/inventory',
  inputFields: [
    {
      key: 'warehouseId',
      label: 'Warehouse ID',
      type: 'string',
      required: false,
      helpText: 'Optional warehouse UUID filter for polling fallback samples.',
    },
    {
      key: 'search',
      label: 'Search SKU / Product',
      type: 'string',
      required: false,
      helpText: 'Optional SKU or product search term for polling fallback samples.',
    },
  ],
  sample: {
    id: 'e9a3b4c1-4b88-4f6a-a7a1-2e4d8b3e4444',
    eventType: 'inventory.adjusted',
    createdAt: '2026-12-08T15:00:00Z',
    tenantId: 'd802e030-a205-41c1-88d9-23626ce970d9',
    receivalId: '88888888-8888-8888-8888-888888888888',
    receivalNumber: 'RCV-2026-0001',
    purchaseOrderId: '99999999-9999-9999-9999-999999999999',
    orderNumber: 'PO-2026-0001',
    warehouseId: '22222222-2222-2222-2222-222222222222',
    customerId: '11111111-1111-1111-1111-111111111111',
    movementType: 'receival',
    lineCount: 2,
    totalReceivedQuantity: 24,
  },
  outputFields: [
    { key: 'id', label: 'Event ID' },
    { key: 'eventType', label: 'Event Type' },
    { key: 'receivalId', label: 'Receival ID' },
    { key: 'receivalNumber', label: 'Receival Number' },
    { key: 'orderNumber', label: 'Order Number' },
    { key: 'warehouseId', label: 'Warehouse ID' },
    { key: 'movementType', label: 'Movement Type' },
    { key: 'totalReceivedQuantity', label: 'Total Received Quantity', type: 'number' },
  ],
});
