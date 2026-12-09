'use strict';

const { DEFAULT_BASE_URL, dockvantaRequest } = require('./lib/client');

async function testAuth(z, bundle) {
  const { data } = await dockvantaRequest(z, bundle, {
    method: 'GET',
    path: '/api/v1/me',
  });
  return data;
}

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'apiKey',
      label: 'API Key',
      type: 'password',
      required: true,
      helpText:
        'Your DockVanta API key (prefixed with `dvk_`). Generate one under Settings -> API Keys in DockVanta.',
    },
    {
      key: 'baseUrl',
      label: 'API Base URL',
      type: 'string',
      required: false,
      default: DEFAULT_BASE_URL,
      helpText:
        'DockVanta API origin URL. Leave default (`https://api.dockvanta.com`) for DockVanta Cloud.',
    },
  ],
  test: testAuth,
  connectionLabel: '{{tenantName}}',
};
