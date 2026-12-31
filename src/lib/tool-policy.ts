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
  'list_logs',
  'get_log',
  'get_dashboard_stats',
  'list_user_identities',
  'get_user_identity',
  'get_user_custom_data',
  'list_user_sessions',
  'get_user_session',
  'list_user_grants',
  'list_user_mfa_verifications',
  'list_user_organizations',
  'user_has_password',
  'list_role_users',
  'list_role_applications',
  'list_role_scopes',
  'list_application_roles',
  'list_application_organizations',
  'list_organization_roles',
  'get_organization_role',
  'list_organization_scopes',
  'get_organization_scope',
  'list_organization_role_scopes',
  'list_organization_role_resource_scopes',
  'list_organization_user_roles',
  'list_organization_user_scopes',
  'list_organization_invitations',
  'get_organization_invitation',
  'list_organization_jit_email_domains',
  'list_organization_jit_roles',
  'list_organization_jit_sso_connectors',
  'list_organization_applications',
  'list_organization_application_roles',
  'list_connector_factories',
  'get_connector_factory',
  'list_connectors',
  'get_connector',
  'list_hooks',
  'get_hook',
  'list_hook_recent_logs',
  'list_domains',
  'get_domain',
  'list_sso_connector_providers',
  'list_sso_connectors',
  'get_sso_connector',
  'get_saml_application',
  'list_custom_phrases',
  'get_custom_phrase',
  'list_custom_profile_fields',
  'get_custom_profile_field',
  'list_email_templates',
  'get_email_template',
  'get_sign_in_experience',
  'list_jwt_customizers',
  'get_jwt_customizer',
  'get_account_center',
  'get_captcha_provider',
  'get_oidc_session_config',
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
