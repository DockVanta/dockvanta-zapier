'use strict';

const { dockvantaRequest } = require('../lib/client');

async function perform(z, bundle) {
  const input = bundle.inputData || {};

  let lines = Array.isArray(input.lines) ? input.lines : undefined;
  if (!lines && typeof input.linesJson === 'string' && input.linesJson.trim()) {
    lines = JSON.parse(input.linesJson);
  }

  const body = {
    customerId: input.customerId,
    warehouseId: input.warehouseId,
    orderNumber: input.orderNumber,
    ...(input.requiredShipDate ? { requiredShipDate: input.requiredShipDate } : {}),
    ...(input.reference ? { reference: input.reference } : {}),
    ...(input.notes ? { notes: input.notes } : {}),
    ...(input.recipientName ? { recipientName: input.recipientName } : {}),
    ...(input.recipientCompany ? { recipientCompany: input.recipientCompany } : {}),
    ...(input.recipientPhone ? { recipientPhone: input.recipientPhone } : {}),
    ...(input.recipientEmail ? { recipientEmail: input.recipientEmail } : {}),
    ...(input.status ? { status: input.status } : {}),
    ...(input.shipToAddressLine1 ? { shipToAddressLine1: input.shipToAddressLine1 } : {}),
    ...(input.shipToAddressLine2 ? { shipToAddressLine2: input.shipToAddressLine2 } : {}),
    ...(input.shipToCity ? { shipToCity: input.shipToCity } : {}),
    ...(input.shipToStateOrProvince ? { shipToStateOrProvince: input.shipToStateOrProvince } : {}),
    ...(input.shipToPostalCode ? { shipToPostalCode: input.shipToPostalCode } : {}),
    ...(input.shipToCountryCode ? { shipToCountryCode: input.shipToCountryCode } : {}),
    ...(input.fulfillmentMethod ? { fulfillmentMethod: input.fulfillmentMethod } : {}),
    ...(input.customerPoNumber ? { customerPoNumber: input.customerPoNumber } : {}),
    ...(input.isRush !== undefined ? { isRush: Boolean(input.isRush) } : {}),
    ...(lines && lines.length > 0
      ? {
          lines: lines.map((line) => ({
            productId: line.productId,
            productUomId: line.productUomId,
            orderedQuantity: Number(line.orderedQuantity),
            ...(line.unitPrice !== undefined ? { unitPrice: Number(line.unitPrice) } : {}),
            ...((line.lineNotes || line.notes) ? { notes: line.lineNotes || line.notes } : {}),
          })),
        }
      : {}),
  };

  const { data } = await dockvantaRequest(z, bundle, {
    method: 'POST',
    path: '/api/v1/orders',
    body,
  });

  return data;
}

module.exports = {
  key: 'create_order',
  noun: 'Order',
  display: {
    label: 'Create Sale Order',
    description: 'Creates a new sale order in DockVanta.',
  },
  operation: {
    inputFields: [
      { key: 'customerId', label: 'Customer ID', type: 'string', required: true },
      { key: 'warehouseId', label: 'Warehouse ID', type: 'string', required: true },
      { key: 'orderNumber', label: 'Order Number', type: 'string', required: true },
      { key: 'requiredShipDate', label: 'Required Ship Date', type: 'string', required: false },
      { key: 'reference', label: 'External Reference', type: 'string', required: false },
      {
        key: 'fulfillmentMethod',
        label: 'Fulfillment Method',
        type: 'string',
        required: false,
        choices: {
          parcel: 'Parcel',
          customer_pickup: 'Customer Pickup',
          ltl: 'LTL Freight',
          own_truck: 'Own Truck',
        },
      },
      { key: 'recipientName', label: 'Recipient Name', type: 'string', required: false },
      { key: 'recipientCompany', label: 'Recipient Company', type: 'string', required: false },
      { key: 'recipientEmail', label: 'Recipient Email', type: 'string', required: false },
      { key: 'recipientPhone', label: 'Recipient Phone', type: 'string', required: false },
      { key: 'shipToAddressLine1', label: 'Ship-To Address Line 1', type: 'string', required: false },
      { key: 'shipToAddressLine2', label: 'Ship-To Address Line 2', type: 'string', required: false },
      { key: 'shipToCity', label: 'Ship-To City', type: 'string', required: false },
      { key: 'shipToStateOrProvince', label: 'Ship-To State / Province', type: 'string', required: false },
      { key: 'shipToPostalCode', label: 'Ship-To Postal Code', type: 'string', required: false },
      { key: 'shipToCountryCode', label: 'Ship-To Country Code', type: 'string', required: false },
      { key: 'customerPoNumber', label: 'Customer PO Number', type: 'string', required: false },
      { key: 'isRush', label: 'Rush Order', type: 'boolean', required: false },
      { key: 'notes', label: 'Notes', type: 'text', required: false },
      {
        key: 'lines',
        label: 'Order Lines',
        children: [
          { key: 'productId', label: 'Product ID', type: 'string', required: true },
          { key: 'productUomId', label: 'Product UOM ID', type: 'string', required: true },
          { key: 'orderedQuantity', label: 'Ordered Quantity', type: 'number', required: true },
          { key: 'unitPrice', label: 'Unit Price', type: 'number', required: false },
          { key: 'lineNotes', label: 'Line Notes', type: 'string', required: false },
        ],
      },
      {
        key: 'linesJson',
        label: 'Order Lines (JSON Fallback)',
        type: 'text',
        required: false,
        helpText: 'Optional JSON array of line objects if not mapping line items individually.',
      },
    ],
    perform,
    sample: {
      id: '33333333-3333-3333-3333-333333333333',
      customerId: '11111111-1111-1111-1111-111111111111',
      warehouseId: '22222222-2222-2222-2222-222222222222',
      orderNumber: 'SO-10042',
      status: 'released',
      fulfillmentMethod: 'parcel',
      lineCount: 1,
      totalOrderedQuantity: 2,
      createdAt: '2026-12-08T12:00:00Z',
    },
    outputFields: [
      { key: 'id', label: 'Sale Order ID' },
      { key: 'orderNumber', label: 'Order Number' },
      { key: 'status', label: 'Status' },
      { key: 'customerId', label: 'Customer ID' },
      { key: 'warehouseId', label: 'Warehouse ID' },
      { key: 'fulfillmentMethod', label: 'Fulfillment Method' },
      { key: 'createdAt', label: 'Created At' },
    ],
  },
};
