import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

export const READ_ONLY_TOOLS = new Set([
  'logto_health',
  'list_users',
  'get_user',
  'list_applications',
  'get_application',
  'list_organizations',
  'get_organization',
  'list_organization_members',
  'list_roles',
  'get_role',
  'list_user_roles',
  'list_resources',
  'get_resource',
  'list_resource_scopes',
]);

export type ToolPolicy = {
  allowAll: boolean;
  allowed: Set<string>;
};

/**
 * Parse LOGTO_TOOL_ALLOWLIST. An unset value exposes read-only tools only.
 * Set tool names separated by commas, or `*` to enable every tool.
 */
export function parseToolAllowlist(value: string | undefined): ToolPolicy {
  const trimmed = value?.trim();
  if (!trimmed) {
    return { allowAll: false, allowed: new Set(READ_ONLY_TOOLS) };
  }

  const names = trimmed
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);

  if (names.includes('*')) {
    return { allowAll: true, allowed: new Set() };
  }

  return { allowAll: false, allowed: new Set(names) };
}

export function isToolAllowed(name: string, policy: ToolPolicy): boolean {
  return policy.allowAll || policy.allowed.has(name);
}

export function withToolPolicy(server: McpServer, policy: ToolPolicy): McpServer {
  return new Proxy(server, {
    get(target, property) {
      if (property === 'registerTool') {
        return (name: string, config: unknown, callback: unknown) => {
          if (!isToolAllowed(name, policy)) {
            return undefined;
          }
          return (
            target.registerTool as unknown as (
              name: string,
              config: unknown,
              callback: unknown,
            ) => unknown
          )(name, config, callback);
        };
      }

      const value = Reflect.get(target, property, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}
