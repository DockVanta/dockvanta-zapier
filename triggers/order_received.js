'use strict';

const { createWebhookTrigger } = require('./webhookTriggerFactory');

module.exports = createWebhookTrigger({
  key: 'order_received',
  noun: 'Order',
  label: 'Order Received',
  description: 'Triggers when a new sale order is received in DockVanta (`order.received`).',
  eventType: 'order.received',
  listPath: '/api/v1/orders',
  inputFields: [
    {
      key: 'warehouseId',
      label: 'Warehouse ID',
      type: 'string',
      required: false,
      helpText: 'Optional warehouse UUID filter for polling fallback samples.',
    },
    {
      key: 'customerId',
      label: 'Customer ID',
      type: 'string',
      required: false,
      helpText: 'Optional customer UUID filter for polling fallback samples.',
    },
  ],
  sample: {
    id: 'b6d9f2b1-4b88-4f6a-a7a1-2e4d8b3e1111',
    eventType: 'order.received',
    createdAt: '2026-12-08T12:00:00Z',
    tenantId: 'd802e030-a205-41c1-88d9-23626ce970d9',
    saleOrderId: '33333333-3333-3333-3333-333333333333',
    orderNumber: 'SO-10042',
    status: 'released',
    customerId: '11111111-1111-1111-1111-111111111111',
    warehouseId: '22222222-2222-2222-2222-222222222222',
    source: 'manual',
  },
  outputFields: [
    { key: 'id', label: 'Event ID' },
    { key: 'eventType', label: 'Event Type' },
    { key: 'saleOrderId', label: 'Sale Order ID' },
    { key: 'orderNumber', label: 'Order Number' },
    { key: 'status', label: 'Status' },
    { key: 'customerId', label: 'Customer ID' },
    { key: 'warehouseId', label: 'Warehouse ID' },
    { key: 'source', label: 'Order Source' },
    { key: 'createdAt', label: 'Created At' },
  ],
});
