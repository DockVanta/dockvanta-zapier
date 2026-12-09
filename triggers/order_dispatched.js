'use strict';

const { createWebhookTrigger } = require('./webhookTriggerFactory');

module.exports = createWebhookTrigger({
  key: 'order_dispatched',
  noun: 'Dispatched Order',
  label: 'Order Dispatched',
  description: 'Triggers when a sale order is dispatched from a DockVanta warehouse (`order.dispatched`).',
  eventType: 'order.dispatched',
  listPath: '/api/v1/orders',
  defaultListParams: { status: 'dispatched' },
  inputFields: [
    {
      key: 'warehouseId',
      label: 'Warehouse ID',
      type: 'string',
      required: false,
      helpText: 'Optional warehouse UUID filter for polling fallback samples.',
    },
  ],
  sample: {
    id: 'c7e1f2b1-4b88-4f6a-a7a1-2e4d8b3e2222',
    eventType: 'order.dispatched',
    createdAt: '2026-12-08T13:15:00Z',
    tenantId: 'd802e030-a205-41c1-88d9-23626ce970d9',
    saleOrderId: '33333333-3333-3333-3333-333333333333',
    orderNumber: 'SO-10042',
    dispatchId: '55555555-5555-5555-5555-555555555555',
    dispatchNumber: 'DSP-2026-0001',
    consignmentId: '66666666-6666-6666-6666-666666666666',
    consignmentNumber: 'CON-2026-0001',
    dispatchedAt: '2026-12-08T13:15:00+00:00',
  },
  outputFields: [
    { key: 'id', label: 'Event ID' },
    { key: 'eventType', label: 'Event Type' },
    { key: 'saleOrderId', label: 'Sale Order ID' },
    { key: 'orderNumber', label: 'Order Number' },
    { key: 'dispatchId', label: 'Dispatch ID' },
    { key: 'dispatchNumber', label: 'Dispatch Number' },
    { key: 'consignmentNumber', label: 'Consignment Number' },
    { key: 'dispatchedAt', label: 'Dispatched At' },
  ],
});
