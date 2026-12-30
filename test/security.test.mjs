import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import { loadLogtoEnv, LogtoConfigError } from '../build/lib/env.js';
import { catchResult, fromApiResponse } from '../build/lib/respond.js';
import {
  isToolAllowed,
  parseToolAllowlist,
  withToolPolicy,
} from '../build/lib/tool-policy.js';

function resultPayload(result) {
  return JSON.parse(result.content[0].text);
}

const ENV_KEYS = [
  'LOGTO_APP_ID',
  'LOGTO_APP_SECRET',
  'LOGTO_CLIENT_ID',
  'LOGTO_CLIENT_SECRET',
  'LOGTO_ENDPOINT',
  'LOGTO_BASE_URL',
  'LOGTO_TENANT_ID',
  'LOGTO_API_INDICATOR',
];

function setCredentialEnv() {
  for (const key of ENV_KEYS) {
    delete process.env[key];
  }
  process.env.LOGTO_APP_ID = 'app-id';
  process.env.LOGTO_APP_SECRET = 'app-secret';
}

afterEach(() => {
  for (const key of ENV_KEYS) {
    delete process.env[key];
  }
});

test('rejects non-HTTPS Logto endpoints', () => {
  setCredentialEnv();
  process.env.LOGTO_ENDPOINT = 'http://logto.example.com';

  assert.throws(
    loadLogtoEnv,
    /LOGTO_ENDPOINT \/ LOGTO_BASE_URL must use https:\/\/\./,
  );
});

test('rejects invalid Logto endpoints', () => {
  setCredentialEnv();
  process.env.LOGTO_ENDPOINT = 'not-a-url';

  assert.throws(
    loadLogtoEnv,
    /LOGTO_ENDPOINT \/ LOGTO_BASE_URL must be a valid HTTPS URL\./,
  );
});

test('rejects non-HTTPS API indicators', () => {
  setCredentialEnv();
  process.env.LOGTO_ENDPOINT = 'https://logto.example.com';
  process.env.LOGTO_API_INDICATOR = 'http://api.example.com';

  assert.throws(loadLogtoEnv, /LOGTO_API_INDICATOR must use https:\/\/\./);
});

test('accepts HTTPS Logto endpoints', () => {
  setCredentialEnv();
  process.env.LOGTO_ENDPOINT = 'https://logto.example.com';

  const env = loadLogtoEnv();
  assert.equal(env.baseUrl, 'https://logto.example.com');
});

test('config errors use LogtoConfigError', () => {
  setCredentialEnv();
  process.env.LOGTO_ENDPOINT = 'http://logto.example.com';

  assert.throws(loadLogtoEnv, LogtoConfigError);
});

test('catchResult returns config errors and hides unexpected details', () => {
  setCredentialEnv();
  process.env.LOGTO_ENDPOINT = 'http://logto.example.com';

  let configError;
  try {
    loadLogtoEnv();
  } catch (error) {
    configError = error;
  }

  const configResult = catchResult(configError);
  assert.equal(
    resultPayload(configResult).error,
    'LOGTO_ENDPOINT / LOGTO_BASE_URL must use https://.',
  );

  const unexpectedResult = catchResult(new Error('tenant secret detail'));
  const unexpectedPayload = resultPayload(unexpectedResult);
  assert.equal(unexpectedPayload.error, 'Unexpected error');
  assert.equal(
    JSON.stringify(unexpectedResult).includes('tenant secret detail'),
    false,
  );
});

test('API errors expose only HTTP status and safe error code', () => {
  const result = fromApiResponse({
    error: { code: 'session_expired', message: 'tenant secret detail' },
    response: { status: 401 },
  });
  const payload = resultPayload(result);

  assert.deepEqual(payload, {
    error: 'Logto API error (HTTP 401)',
    details: { code: 'session_expired' },
  });
  assert.equal(JSON.stringify(result).includes('tenant secret detail'), false);
});

test('default allowlist is read-only', () => {
  const policy = parseToolAllowlist(undefined);

  assert.equal(isToolAllowed('list_users', policy), true);
  assert.equal(isToolAllowed('logto_health', policy), true);
  assert.equal(isToolAllowed('delete_user', policy), false);
  assert.equal(isToolAllowed('assign_user_roles', policy), false);
});

test('explicit allowlist enables only listed tools', () => {
  const policy = parseToolAllowlist('list_users, delete_user');

  assert.equal(isToolAllowed('list_users', policy), true);
  assert.equal(isToolAllowed('delete_user', policy), true);
  assert.equal(isToolAllowed('get_user', policy), false);
});

test('wildcard allowlist enables all tools', () => {
  const policy = parseToolAllowlist('*');

  assert.equal(isToolAllowed('delete_user', policy), true);
  assert.equal(isToolAllowed('assign_role_scopes', policy), true);
});

test('MCP server exposes only allowed tools', async () => {
  const server = new McpServer({ name: 'test', version: '1.0.0' });
  const filtered = withToolPolicy(server, parseToolAllowlist(undefined));

  filtered.registerTool(
    'list_users',
    { description: 'Read users' },
    async () => ({ content: [{ type: 'text', text: '[]' }] }),
  );
  filtered.registerTool(
    'delete_user',
    { description: 'Delete user' },
    async () => ({ content: [{ type: 'text', text: 'deleted' }] }),
  );

  const client = new Client({ name: 'test-client', version: '1.0.0' });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();

  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);

  try {
    const { tools } = await client.listTools();
    assert.deepEqual(
      tools.map((tool) => tool.name),
      ['list_users'],
    );
  } finally {
    await client.close();
    await server.close();
  }
});
