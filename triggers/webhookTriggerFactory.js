'use strict';

const {
  createZapierError,
  dockvantaRequest,
  verifyWebhookSignature,
} = require('../lib/client');

function normalizeWebhookPayload(rawPayload, defaultEventType) {
  if (!rawPayload || typeof rawPayload !== 'object') {
    return {
      id: `${defaultEventType}-${Date.now()}`,
      eventType: defaultEventType,
    };
  }

  // Standard DockVanta WebhookEnvelope: { id, type, createdAt, tenantId, data }
  if (rawPayload.data && typeof rawPayload.data === 'object' && rawPayload.type) {
    const data = rawPayload.data;
    return {
      ...data,
      id: rawPayload.id || data.saleOrderId || data.shipmentPreparationId || data.receivalId || data.id,
      eventType: rawPayload.type,
      createdAt: rawPayload.createdAt,
      tenantId: rawPayload.tenantId,
    };
  }

  return {
    ...rawPayload,
    id: rawPayload.id || rawPayload.event_id || rawPayload.saleOrderId,
    eventType: rawPayload.event_type || rawPayload.type || defaultEventType,
  };
}

/**
 * Creates a Zapier REST Hook trigger definition backed by /api/v1/webhooks
 * with HMAC-SHA256 verification and GET polling fallback in performList.
 */
function createWebhookTrigger({
  key,
  noun,
  label,
  description,
  eventType,
  listPath,
  defaultListParams = {},
  inputFields = [],
  sample,
  outputFields,
}) {
  async function performSubscribe(z, bundle) {
    const { data } = await dockvantaRequest(z, bundle, {
      method: 'POST',
      path: '/api/v1/webhooks',
      body: {
        name: `Zapier: ${eventType}`,
        targetUrl: bundle.targetUrl,
        eventTypes: [eventType],
        description: `Zapier REST Hook subscription for ${eventType}`,
        status: 'active',
      },
    });

    return {
      id: data.id,
      signingSecret: data.signingSecret,
      eventTypes: data.eventTypes,
      targetUrl: data.targetUrl,
    };
  }

  async function performUnsubscribe(z, bundle) {
    const subscriptionId = bundle?.subscribeData?.id;
    if (!subscriptionId) {
      return {};
    }

    try {
      await dockvantaRequest(z, bundle, {
        method: 'DELETE',
        path: `/api/v1/webhooks/${encodeURIComponent(subscriptionId)}`,
      });
    } catch (err) {
      if (err?.status !== 404) {
        throw err;
      }
    }

    return {};
  }

  async function perform(z, bundle) {
    const signingSecret = bundle?.subscribeData?.signingSecret;
    const rawBody =
      bundle?.rawRequest?.content !== undefined
        ? bundle.rawRequest.content
        : JSON.stringify(bundle?.cleanedRequest ?? {});
    const headers = bundle?.rawRequest?.headers || {};

    const verification = verifyWebhookSignature({
      rawBody,
      headers,
      signingSecret,
    });

    if (!verification.valid) {
      throw createZapierError(
        z,
        `DockVanta webhook signature verification failed: ${verification.reason}`,
        'InvalidWebhookSignature',
        401,
      );
    }

    let payload = bundle?.cleanedRequest;
    if ((!payload || Object.keys(payload).length === 0) && typeof rawBody === 'string' && rawBody.trim()) {
      payload = JSON.parse(rawBody);
    }

    const record = normalizeWebhookPayload(payload, eventType);
    return [record];
  }

  async function performList(z, bundle) {
    const params = {
      ...defaultListParams,
      ...(bundle?.inputData || {}),
      limit: bundle?.inputData?.limit || 25,
      page: bundle?.meta?.page ? bundle.meta.page + 1 : 1,
    };

    const { data } = await dockvantaRequest(z, bundle, {
      method: 'GET',
      path: listPath,
      params,
    });

    const items = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
    return items.map((item) => ({
      ...item,
      eventType,
    }));
  }

  return {
    key,
    noun,
    display: {
      label,
      description,
    },
    operation: {
      type: 'hook',
      inputFields,
      performSubscribe,
      performUnsubscribe,
      perform,
      performList,
      sample,
      outputFields,
    },
  };
}

module.exports = {
  createWebhookTrigger,
  normalizeWebhookPayload,
};
