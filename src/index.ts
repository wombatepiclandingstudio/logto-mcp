#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

import { parseToolAllowlist, withToolPolicy } from './lib/tool-policy.js';
import { registerApplicationTools } from './tools/applications.js';
import { registerConfigTools } from './tools/config.js';
import { registerConfigWriteTools } from './tools/config-writes.js';
import { registerLogTools } from './tools/logs.js';
import { registerOrganizationAccessTools } from './tools/organization-access.js';
import { registerOrganizationTools } from './tools/organizations.js';
import { registerResourceTools } from './tools/resources.js';
import { registerRoleTools } from './tools/roles.js';
import { registerUserSecurityTools } from './tools/user-security.js';
import { registerUserTools } from './tools/users.js';

const server = new McpServer({
  name: 'logto',
  version: '3.1.0',
});

const toolServer = withToolPolicy(
  server,
  parseToolAllowlist(process.env.LOGTO_TOOL_ALLOWLIST),
);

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

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error: unknown) => {
  console.error('Fatal error in main():', error);
  process.exit(1);
});
