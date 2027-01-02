#!/usr/bin/env node
import { loadLogtoEnv, LogtoConfigError } from '../build/lib/env.js';
import { parseToolAllowlist, READ_ONLY_TOOLS } from '../build/lib/tool-policy.js';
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

const registeredTools = new Set();
const toolStub = {
  registerTool(name) {
    registeredTools.add(name);
    return undefined;
  },
};

for (const register of [
  registerUserTools,
  registerUserSecurityTools,
  registerApplicationTools,
  registerOrganizationTools,
  registerOrganizationAccessTools,
  registerRoleTools,
  registerResourceTools,
  registerLogTools,
  registerConfigTools,
  registerConfigWriteTools,
]) {
  register(toolStub);
}

let failed = false;

try {
  const env = loadLogtoEnv();
  console.log('Environment: OK');
  console.log(`Mode: ${env.baseUrl ? 'self-hosted' : 'Logto Cloud'}`);
  console.log(`Tenant: ${env.tenantId}`);
} catch (error) {
  failed = true;
  console.log('Environment: ERROR');
  console.log(
    `Reason: ${
      error instanceof LogtoConfigError
        ? error.message
        : 'unexpected configuration error'
    }`,
  );
}

const rawAllowlist = process.env.LOGTO_TOOL_ALLOWLIST;
const policy = parseToolAllowlist(rawAllowlist);

if (policy.allowAll) {
  console.log('Allowlist: wildcard (*) - all tools including writes enabled');
} else if (!rawAllowlist?.trim()) {
  console.log(
    `Allowlist: unset - read-only default (${policy.allowed.size} tools)`,
  );
} else {
  const unknown = [...policy.allowed].filter(
    (name) => !registeredTools.has(name),
  );
  if (unknown.length > 0) {
    failed = true;
    console.log(`Allowlist: ERROR - unknown tool name(s): ${unknown.join(', ')}`);
  } else {
    const writes = [...policy.allowed].filter(
      (name) => !READ_ONLY_TOOLS.has(name),
    );
    console.log(
      `Allowlist: explicit - ${policy.allowed.size} tools (${writes.length} writes)`,
    );
  }
}

console.log(
  'Checklist: dedicated M2M application; rotate its secret if shared or exposed; use explicit allowlist names instead of * for writes.',
);

if (failed) {
  process.exitCode = 1;
}
