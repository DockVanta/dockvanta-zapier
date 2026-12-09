'use strict';

const { createWebhookTrigger } = require('./webhookTriggerFactory');

module.exports = createWebhookTrigger({
  key: 'shipment_created',
  noun: 'Shipment',
  label: 'Shipment Created',
  description: 'Triggers when a shipment preparation is created in DockVanta (`shipment.created`).',
  eventType: 'shipment.created',
  listPath: '/api/v1/orders',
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
    id: 'd8f2a3b1-4b88-4f6a-a7a1-2e4d8b3e3333',
    eventType: 'shipment.created',
    createdAt: '2026-12-08T14:00:00Z',
    tenantId: 'd802e030-a205-41c1-88d9-23626ce970d9',
    shipmentPreparationId: '77777777-7777-7777-7777-777777777777',
    preparationNumber: 'SHP-2026-0001',
    saleOrderId: '33333333-3333-3333-3333-333333333333',
    warehouseId: '22222222-2222-2222-2222-222222222222',
    customerId: '11111111-1111-1111-1111-111111111111',
    packageIds: ['44444444-4444-4444-4444-444444444444'],
  },
  outputFields: [
    { key: 'id', label: 'Event ID' },
    { key: 'eventType', label: 'Event Type' },
    { key: 'shipmentPreparationId', label: 'Shipment Preparation ID' },
    { key: 'preparationNumber', label: 'Preparation Number' },
    { key: 'saleOrderId', label: 'Sale Order ID' },
    { key: 'warehouseId', label: 'Warehouse ID' },
    { key: 'customerId', label: 'Customer ID' },
  ],
});
