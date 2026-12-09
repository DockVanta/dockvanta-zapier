'use strict';

const zapierCore = require('zapier-platform-core');
const { version } = require('./package.json');
const authentication = require('./authentication');
const { addAuthHeaders } = require('./lib/client');

const orderReceivedTrigger = require('./triggers/order_received');
const orderDispatchedTrigger = require('./triggers/order_dispatched');
const shipmentCreatedTrigger = require('./triggers/shipment_created');
const inventoryAdjustedTrigger = require('./triggers/inventory_adjusted');

const createOrderCreate = require('./creates/create_order');
const createShipmentCreate = require('./creates/create_shipment');

const findInventoryAvailabilitySearch = require('./searches/find_inventory_availability');
const findProductSearch = require('./searches/find_product');

module.exports = {
  version,
  platformVersion: zapierCore.version,
  authentication,
  beforeRequest: [addAuthHeaders],
  afterResponse: [],
  triggers: {
    [orderReceivedTrigger.key]: orderReceivedTrigger,
    [orderDispatchedTrigger.key]: orderDispatchedTrigger,
    [shipmentCreatedTrigger.key]: shipmentCreatedTrigger,
    [inventoryAdjustedTrigger.key]: inventoryAdjustedTrigger,
  },
  searches: {
    [findInventoryAvailabilitySearch.key]: findInventoryAvailabilitySearch,
    [findProductSearch.key]: findProductSearch,
  },
  creates: {
    [createOrderCreate.key]: createOrderCreate,
    [createShipmentCreate.key]: createShipmentCreate,
  },
  resources: {},
};
