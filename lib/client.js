'use strict';

const { createHmac, timingSafeEqual } = require('node:crypto');

const DEFAULT_BASE_URL = 'https://api.dockvanta.com';
const DEFAULT_WEBHOOK_TOLERANCE_SECONDS = 300;
const MAX_AVAILABILITY_SKUS_PER_REQUEST = 50;
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_INITIAL_RETRY_DELAY_MS = 500;
const DEFAULT_MAX_RETRY_DELAY_MS = 30000;

const WEBHOOK_EVENT_TYPES = [
  'order.received',
  'order.dispatched',
  'shipment.created',
  'inventory.adjusted',
  'short_pick.call_requested',
  'return.completed',
];

/**
 * Normalizes the DockVanta API base URL, falling back to https://api.dockvanta.com.
 */
function normalizeBaseUrl(baseUrl) {
  const raw = typeof baseUrl === 'string' && baseUrl.trim() ? baseUrl.trim() : DEFAULT_BASE_URL;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Invalid DockVanta base URL: "${raw}"`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`Unsupported DockVanta base URL protocol: "${parsed.protocol}"`);
  }
  return raw.replace(/\/+$/, '');
}

/**
 * Normalizes a SKU list from a comma-separated string or array of strings.
 */
function normalizeSkuList(skus) {
  const raw = Array.isArray(skus) ? skus : String(skus || '').split(',');
  const seen = new Set();
  const normalized = [];
  for (const entry of raw) {
    const sku = String(entry || '').trim();
    if (sku && !seen.has(sku)) {
      seen.add(sku);
      normalized.push(sku);
    }
  }
  return normalized;
}

/**
 * Case-insensitive header lookup across plain objects, arrays, or Fetch Headers.
 */
function lookupHeader(headers, name) {
  if (!headers) {
    return undefined;
  }
  if (typeof headers.get === 'function') {
    const val = headers.get(name);
    return val === null ? undefined : val;
  }
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target) {
      return Array.isArray(value) ? value[0] : value;
    }
  }
  return undefined;
}

/**
 * Parses an HTTP Retry-After header (seconds or HTTP-date) into milliseconds.
 */
function parseRetryAfterMs(headerValue, nowMs = Date.now()) {
  if (headerValue === undefined || headerValue === null) {
    return undefined;
  }
  const trimmed = String(headerValue).trim();
  if (!trimmed) {
    return undefined;
  }
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds * 1000) : undefined;
  }
  const parsedDateMs = Date.parse(trimmed);
  if (!Number.isNaN(parsedDateMs)) {
    return Math.max(0, parsedDateMs - nowMs);
  }
  return undefined;
}

function sleep(ms) {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createZapierError(z, message, name, status) {
  if (z && z.errors) {
    if (status === 401 && typeof z.errors.RefreshAuthError === 'function') {
      return new z.errors.RefreshAuthError(message);
    }
    if (typeof z.errors.Error === 'function') {
      return new z.errors.Error(message, name, status);
    }
  }
  const err = new Error(message);
  err.name = name || 'DockvantaApiError';
  err.status = status;
  return err;
}

function extractErrorMessage(response) {
  const body = response && response.data !== undefined ? response.data : response && response.json;
  if (body && typeof body === 'object') {
    return (
      body.detail ||
      body.message ||
      body.title ||
      body.error ||
      `DockVanta API returned HTTP ${response.status}`
    );
  }
  if (typeof response?.content === 'string' && response.content.trim()) {
    try {
      const parsed = JSON.parse(response.content);
      return (
        parsed.detail ||
        parsed.message ||
        parsed.title ||
        parsed.error ||
        `DockVanta API returned HTTP ${response.status}`
      );
    } catch {
      return response.content.trim();
    }
  }
  return `DockVanta API returned HTTP ${response?.status ?? 'unknown'}`;
}

/**
 * Zapier beforeRequest middleware injecting authentication and JSON headers.
 */
function addAuthHeaders(request, z, bundle) {
  request.headers = request.headers || {};
  if (bundle?.authData?.apiKey) {
    request.headers['X-Dockvanta-Api-Key'] = String(bundle.authData.apiKey).trim();
  }
  if (!request.headers.Accept) {
    request.headers.Accept = 'application/json';
  }
  return request;
}

/**
 * Performs an HTTP request against the DockVanta Public API v1 with 429 Retry-After backoff.
 */
async function dockvantaRequest(z, bundle, options) {
  const baseUrl = normalizeBaseUrl(bundle?.authData?.baseUrl);
  const path = options.path.startsWith('/') ? options.path : `/${options.path}`;
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  const initialDelayMs = options.initialRetryDelayMs ?? DEFAULT_INITIAL_RETRY_DELAY_MS;
  const maxDelayMs = options.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
  const sleepFn = options.sleepFn ?? sleep;

  const cleanParams = {};
  if (options.params) {
    for (const [key, value] of Object.entries(options.params)) {
      if (value !== undefined && value !== null && value !== '') {
        cleanParams[key] = value;
      }
    }
  }

  for (let attempt = 0; ; attempt++) {
    const reqConfig = {
      method: options.method || 'GET',
      url: `${baseUrl}${path}`,
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(bundle?.authData?.apiKey
          ? { 'X-Dockvanta-Api-Key': String(bundle.authData.apiKey).trim() }
          : {}),
        ...(options.headers || {}),
      },
      ...(Object.keys(cleanParams).length > 0 ? { params: cleanParams } : {}),
      ...(options.body !== undefined ? { body: options.body } : {}),
      skipThrowForStatus: true,
    };

    const response = await z.request(reqConfig);

    if (response.status === 429 && attempt < maxRetries) {
      const retryAfterHeader =
        typeof response.getHeader === 'function'
          ? response.getHeader('Retry-After')
          : lookupHeader(response.headers, 'retry-after');
      const parsedDelay = parseRetryAfterMs(retryAfterHeader);
      const exponentialDelay = initialDelayMs * Math.pow(2, attempt);
      const delayMs = Math.min(maxDelayMs, parsedDelay !== undefined ? parsedDelay : exponentialDelay);
      await sleepFn(delayMs);
      continue;
    }

    if (response.status >= 400) {
      const message = extractErrorMessage(response);
      if (response.status === 401) {
        throw createZapierError(z, message, 'AuthenticationError', 401);
      }
      if (response.status === 429) {
        throw createZapierError(z, `Rate limit exceeded: ${message}`, 'RateLimitError', 429);
      }
      throw createZapierError(z, message, 'DockvantaApiError', response.status);
    }

    if (response.status === 204 || response.status === 205) {
      return { data: undefined, headers: response.headers || {}, status: response.status };
    }

    let data = response.data;
    if (data === undefined && typeof response.content === 'string' && response.content.trim()) {
      try {
        data = JSON.parse(response.content);
      } catch {
        data = response.content;
      }
    }

    return {
      data,
      headers: response.headers || {},
      status: response.status,
    };
  }
}

/**
 * Computes the `v1=<hex>` HMAC-SHA256 signature for DockVanta webhooks.
 */
function computeWebhookSignature(signingSecret, timestamp, rawBody) {
  const secret = String(signingSecret || '').trim();
  if (!secret) {
    throw new Error('signingSecret must be a non-empty string.');
  }
  const ts = String(timestamp ?? '').trim();
  if (!ts) {
    throw new Error('timestamp must be a non-empty string or integer.');
  }
  const bodyUtf8 =
    typeof rawBody === 'string' ? rawBody : Buffer.from(rawBody || '').toString('utf8');
  const digest = createHmac('sha256', Buffer.from(secret, 'utf8'))
    .update(`${ts}.${bodyUtf8}`, 'utf8')
    .digest('hex');
  return `v1=${digest}`;
}

/**
 * Verifies X-Dockvanta-Timestamp and X-Dockvanta-Signature against the raw UTF-8 body
 * using constant-time comparison and a 300-second replay window.
 */
function verifyWebhookSignature({
  rawBody,
  headers,
  signingSecret,
  timestamp,
  signature,
  toleranceSeconds = DEFAULT_WEBHOOK_TOLERANCE_SECONDS,
  nowSeconds,
}) {
  const secret = String(signingSecret || '').trim();
  if (!secret) {
    return { valid: false, reason: 'missing_secret' };
  }

  const rawTimestamp = String(
    timestamp ?? lookupHeader(headers, 'x-dockvanta-timestamp') ?? '',
  ).trim();
  if (!rawTimestamp) {
    return { valid: false, reason: 'missing_timestamp' };
  }

  const rawSignature = String(
    signature ?? lookupHeader(headers, 'x-dockvanta-signature') ?? '',
  ).trim();
  if (!rawSignature) {
    return { valid: false, reason: 'missing_signature' };
  }

  if (!/^-?\d+$/.test(rawTimestamp)) {
    return { valid: false, reason: 'invalid_timestamp' };
  }

  const parsedTimestamp = Number(rawTimestamp);
  if (!Number.isSafeInteger(parsedTimestamp)) {
    return { valid: false, reason: 'invalid_timestamp' };
  }

  if (!Number.isFinite(toleranceSeconds) || toleranceSeconds < 0) {
    return { valid: false, reason: 'timestamp_out_of_window' };
  }

  const currentSeconds = nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(currentSeconds - parsedTimestamp) > toleranceSeconds) {
    return { valid: false, reason: 'timestamp_out_of_window' };
  }

  if (!rawSignature.startsWith('v1=')) {
    return { valid: false, reason: 'invalid_scheme' };
  }

  const expected = computeWebhookSignature(secret, rawTimestamp, rawBody);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(rawSignature, 'utf8');
  if (expectedBuf.length !== actualBuf.length || !timingSafeEqual(expectedBuf, actualBuf)) {
    return { valid: false, reason: 'signature_mismatch' };
  }

  return { valid: true, timestamp: parsedTimestamp };
}

module.exports = {
  DEFAULT_BASE_URL,
  DEFAULT_WEBHOOK_TOLERANCE_SECONDS,
  MAX_AVAILABILITY_SKUS_PER_REQUEST,
  WEBHOOK_EVENT_TYPES,
  normalizeBaseUrl,
  normalizeSkuList,
  lookupHeader,
  parseRetryAfterMs,
  addAuthHeaders,
  dockvantaRequest,
  computeWebhookSignature,
  verifyWebhookSignature,
  createZapierError,
};
