# DockVanta for Zapier

Official open-source Zapier CLI integration for the [DockVanta](https://dockvanta.com/) Warehouse Management System Public API v1.

- **Integration Guide:** [https://dockvanta.com/integrations/zapier/](https://dockvanta.com/integrations/zapier/)
- **API Base URL:** `https://api.dockvanta.com`
- **Support:** `support@dockvanta.com`
- **License:** MIT

## Features

### Authentication
- Custom API Key authentication via `X-Dockvanta-Api-Key: dvk_...`
- Optional custom `baseUrl` (defaults to `https://api.dockvanta.com`)
- Connection verified with `GET /api/v1/me` and labeled `{{tenantName}}`

### Instant REST Hook Triggers (with Polling Fallback)
All triggers subscribe via `POST /api/v1/webhooks`, unsubscribe via `DELETE /api/v1/webhooks/{id}`, verify `X-Dockvanta-Timestamp` and `X-Dockvanta-Signature` (`v1=<hex HMAC-SHA256>` within a `300s` replay window), and support `performList` polling samples:

| Trigger Key | Event Type | Polling Fallback |
| --- | --- | --- |
| `order_received` | `order.received` | `GET /api/v1/orders` |
| `order_dispatched` | `order.dispatched` | `GET /api/v1/orders?status=dispatched` |
| `shipment_created` | `shipment.created` | `GET /api/v1/orders` |
| `inventory_adjusted` | `inventory.adjusted` | `GET /api/v1/inventory` |

### Actions & Searches
- **Create Sale Order (`create_order`)** — `POST /api/v1/orders`
- **Create Shipment Preparation (`create_shipment`)** — `POST /api/v1/shipments`
- **Find Inventory Availability (`find_inventory_availability`)** — `GET /api/v1/availability?skus=...` (batches >50 SKUs automatically)
- **Find Product (`find_product`)** — `GET /api/v1/products?search=...`

### Rate Limit Handling
HTTP `429 Too Many Requests` responses respect `Retry-After` (seconds or HTTP-date) with bounded exponential backoff retries.

## Development & Testing

```bash
npm install
npm test
npm run validate
```
