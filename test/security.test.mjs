import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { afterEach, test } from 'node:test';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import { loadLogtoEnv, LogtoConfigError } from '../build/lib/env.js';
import {
  redactJwtCustomizerData,
  redactSensitive,
} from '../build/lib/redact.js';
import { catchResult, fromApiResponse } from '../build/lib/respond.js';
import {
  isToolAllowed,
  parseToolAllowlist,
  READ_ONLY_TOOLS,
  withToolPolicy,
} from '../build/lib/tool-policy.js';
import { registerApplicationTools } from '../build/tools/applications.js';
import { registerConfigTools } from '../build/tools/config.js';
import { registerConfigWriteTools } from '../build/tools/config-writes.js';
import { registerLogTools } from '../build/tools/logs.js';
import { registerOrganizationAccessTools } from '../build/tools/organization-access.js';
import { registerOrganizationTools } from '../build/tools/organizations.js';
import { registerResourceTools } from '../build/tools/resources.js';
import { registerRoleTools } from '../build/tools/roles.js';
import { registerUserSecurityTools } from '../build/tools/user-security.js';
import { registerUserTools } from '../build/tools/users.js';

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

test('default allowlist includes new read-only tools and hides writes', () => {
  const policy = parseToolAllowlist(undefined);

  for (const tool of [
    'list_logs',
    'get_dashboard_stats',
    'list_user_identities',
    'list_organization_invitations',
    'list_connector_factories',
    'get_connector',
    'get_sign_in_experience',
  ]) {
    assert.equal(isToolAllowed(tool, policy), true, tool);
  }
  for (const tool of [
    'add_user_identity',
    'delete_user_session',
    'create_organization_invitation',
    'update_application_custom_data',
    'create_connector',
    'update_sign_in_experience',
    'update_oidc_session_config',
  ]) {
    assert.equal(isToolAllowed(tool, policy), false, tool);
  }
});

test('wildcard allowlist enables new write tools', () => {
  const policy = parseToolAllowlist('*');

  assert.equal(isToolAllowed('add_user_identity', policy), true);
  assert.equal(isToolAllowed('create_organization_invitation', policy), true);
  assert.equal(isToolAllowed('create_connector', policy), true);
  assert.equal(isToolAllowed('delete_hook', policy), true);
});

test('redaction hides secret-like values but keeps token storage flags', () => {
  const redacted = redactSensitive({
    secret: 'connector-secret',
    nested: {
      privateKey: 'private-key-material',
      tokenSecret: 'token-secret',
      accessToken: 'access-token',
      tokenStorage: { enabled: true },
      enableTokenStorage: true,
    },
    items: [{ password: 'secret-password' }],
    config: {
      auth: {
        pass: 'smtp-pass',
        passphrase: 'smtp-passphrase',
      },
    },
  });

  assert.equal(redacted.secret, '[REDACTED]');
  assert.equal(redacted.nested.privateKey, '[REDACTED]');
  assert.equal(redacted.nested.tokenSecret, '[REDACTED]');
  assert.equal(redacted.nested.accessToken, '[REDACTED]');
  assert.deepEqual(redacted.nested.tokenStorage, { enabled: true });
  assert.equal(redacted.nested.enableTokenStorage, true);
  assert.equal(redacted.items[0].password, '[REDACTED]');
  assert.equal(redacted.config.auth.pass, '[REDACTED]');
  assert.equal(redacted.config.auth.passphrase, '[REDACTED]');
  assert.equal(
    JSON.stringify(redacted).includes('connector-secret'),
    false,
  );
  assert.equal(JSON.stringify(redacted).includes('smtp-pass'), false);
});

test('redaction preserves non-secret password configuration', () => {
  const redacted = redactSensitive({
    passwordPolicy: { length: 8, check: [{ type: 'min-length' }] },
    forgotPasswordMethods: ['email'],
    fields: { password: 'Edit', email: 'Edit' },
  });

  assert.deepEqual(redacted.passwordPolicy, {
    length: 8,
    check: [{ type: 'min-length' }],
  });
  assert.deepEqual(redacted.forgotPasswordMethods, ['email']);
  assert.equal(redacted.fields.password, 'Edit');
  assert.equal(redacted.fields.email, 'Edit');
});

test('redaction blankets JWT customizer environment variables', () => {
  const redacted = redactJwtCustomizerData({
    script: 'return token;',
    environmentVariables: {
      STRIPE_KEY: 'stripe-secret',
      DATABASE_URL: 'postgres://user:pass@example.com/db',
    },
  });

  assert.equal(redacted.script, 'return token;');
  assert.equal(redacted.environmentVariables, '[REDACTED]');
  assert.equal(JSON.stringify(redacted).includes('stripe-secret'), false);
  assert.equal(JSON.stringify(redacted).includes('postgres://'), false);
});

async function listRegisteredToolNames(allowlist) {
  const server = new McpServer({ name: 'test', version: '1.0.0' });
  const toolServer = withToolPolicy(server, parseToolAllowlist(allowlist));

  registerUserTools(toolServer);
  registerUserSecurityTools(toolServer);
  registerApplicationTools(toolServer);
  registerOrganizationTools(toolServer);
  registerOrganizationAccessTools(toolServer);
  registerRoleTools(toolServer);
  registerResourceTools(toolServer);
  registerLogTools(toolServer);
  registerConfigTools(toolServer);
  registerConfigWriteTools(toolServer);

  const client = new Client({ name: 'test-client', version: '1.0.0' });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();

  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);

  try {
    const { tools } = await client.listTools();
    return tools.map((tool) => tool.name).sort();
  } finally {
    await client.close();
    await server.close();
  }
}

test('built server registers read-only tools by default', async () => {
  const names = await listRegisteredToolNames(undefined);

  assert.equal(names.length, READ_ONLY_TOOLS.size);
  assert.deepEqual(names, [...READ_ONLY_TOOLS].sort());
  assert.equal(names.includes('add_user_identity'), false);
});

test('built server registers all tools with wildcard allowlist', async () => {
  const names = await listRegisteredToolNames('*');

  assert.equal(names.length, 165);
  assert.equal(new Set(names).size, names.length);
  assert.equal(names.includes('list_logs'), true);
  assert.equal(names.includes('add_user_identity'), true);
  assert.equal(names.includes('create_organization_invitation'), true);
  assert.equal(names.includes('create_connector'), true);
  assert.equal(names.includes('update_sign_in_experience'), true);
});

function runCheckConfig(env = {}) {
  return spawnSync(process.execPath, ['scripts/check-config.mjs'], {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: {
      ...process.env,
      LOGTO_APP_ID: 'script-app-id',
      LOGTO_APP_SECRET: 'script-secret-value',
      LOGTO_CLIENT_ID: '',
      LOGTO_CLIENT_SECRET: '',
      LOGTO_ENDPOINT: '',
      LOGTO_BASE_URL: '',
      LOGTO_TENANT_ID: 'tenant-123',
      LOGTO_API_INDICATOR: '',
      LOGTO_TOOL_ALLOWLIST: '',
      ...env,
    },
  });
}

function assertNoSecretLeak(result) {
  assert.equal(result.stdout.includes('script-secret-value'), false);
  assert.equal(result.stderr.includes('script-secret-value'), false);
}

test('check-config script reports read-only default without secrets', () => {
  const result = runCheckConfig();

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Environment: OK/);
  assert.match(result.stdout, /Allowlist: unset - read-only default/);
  assertNoSecretLeak(result);
});

test('check-config script reports explicit and wildcard allowlists', () => {
  const explicit = runCheckConfig({
    LOGTO_TOOL_ALLOWLIST: 'list_users,create_hook',
  });
  assert.equal(explicit.status, 0, explicit.stderr);
  assert.match(explicit.stdout, /Allowlist: explicit - 2 tools \(1 writes\)/);
  assertNoSecretLeak(explicit);

  const wildcard = runCheckConfig({ LOGTO_TOOL_ALLOWLIST: '*' });
  assert.equal(wildcard.status, 0, wildcard.stderr);
  assert.match(wildcard.stdout, /Allowlist: wildcard/);
  assertNoSecretLeak(wildcard);
});

test('check-config script rejects invalid env and unknown tool names', () => {
  const badEnv = runCheckConfig({ LOGTO_ENDPOINT: 'http://insecure.example' });
  assert.equal(badEnv.status, 1);
  assert.match(badEnv.stdout, /Environment: ERROR/);
  assertNoSecretLeak(badEnv);

  const unknown = runCheckConfig({ LOGTO_TOOL_ALLOWLIST: 'list_user' });
  assert.equal(unknown.status, 1);
  assert.match(unknown.stdout, /unknown tool name\(s\): list_user/);
  assertNoSecretLeak(unknown);
});

test('explicit allowlist registers only listed tools', async () => {
  const names = await listRegisteredToolNames('delete_user,list_logs');

  assert.deepEqual(names, ['delete_user', 'list_logs']);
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
