import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

import { getApiClient } from '../logto-client.js';
import { compactQuery, paginationSchema, runApi } from '../lib/tool-helpers.js';

const orgId = z.string().describe('Organization ID');
const organizationRoleType = z.enum(['User', 'MachineToMachine']);
const messagePayload = z.union([
  z.boolean(),
  z.object({
    code: z.string().optional(),
    link: z.string().optional(),
    locale: z.string().optional(),
    uiLocales: z.string().optional(),
  }),
]);

export function registerOrganizationAccessTools(server: McpServer): void {
  // Organization roles
  server.registerTool(
    'list_organization_roles',
    {
      description: 'List Logto organization roles with optional search and pagination.',
      inputSchema: {
        q: z.string().optional().describe('Filter by partial role ID or name'),
        ...paginationSchema,
      },
    },
    async ({ q, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/organization-roles', {
          params: { query: compactQuery({ q, page, page_size }) as never },
        }),
      ),
  );

  server.registerTool(
    'get_organization_role',
    {
      description: 'Get a Logto organization role by ID.',
      inputSchema: { id: z.string().describe('Organization role ID') },
    },
    async ({ id }) =>
      runApi(() =>
        getApiClient().GET('/api/organization-roles/{id}', {
          params: { path: { id } },
        }),
      ),
  );

  server.registerTool(
    'create_organization_role',
    {
      description: 'Create a Logto organization role.',
      inputSchema: {
        name: z.string().describe('Role name'),
        description: z.string().nullable().optional(),
        type: organizationRoleType.optional(),
        organizationScopeIds: z.array(z.string()).describe('Organization scope IDs'),
        resourceScopeIds: z.array(z.string()).describe('API resource scope IDs'),
      },
    },
    async ({ name, description, type, organizationScopeIds, resourceScopeIds }) =>
      runApi(() =>
        getApiClient().POST('/api/organization-roles', {
          body: {
            name,
            organizationScopeIds,
            resourceScopeIds,
            ...(description === undefined ? {} : { description }),
            ...(type === undefined ? {} : { type }),
          } as never,
        }),
      ),
  );

  server.registerTool(
    'update_organization_role',
    {
      description: 'Update a Logto organization role by ID (partial update).',
      inputSchema: {
        id: z.string().describe('Organization role ID'),
        name: z.string().optional(),
        description: z.string().nullable().optional(),
        type: organizationRoleType.optional(),
      },
    },
    async ({ id, name, description, type }) =>
      runApi(() =>
        getApiClient().PATCH('/api/organization-roles/{id}', {
          params: { path: { id } },
          body: {
            ...(name === undefined ? {} : { name }),
            ...(description === undefined ? {} : { description }),
            ...(type === undefined ? {} : { type }),
          } as never,
        }),
      ),
  );

  server.registerTool(
    'delete_organization_role',
    {
      description: 'Delete a Logto organization role by ID.',
      inputSchema: { id: z.string().describe('Organization role ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/organization-roles/{id}', {
            params: { path: { id } },
          }),
        { ok: true, id },
      ),
  );

  // Organization scopes
  server.registerTool(
    'list_organization_scopes',
    {
      description: 'List Logto organization scopes with optional search and pagination.',
      inputSchema: {
        q: z.string().optional().describe('Filter by partial scope ID or name'),
        ...paginationSchema,
      },
    },
    async ({ q, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/organization-scopes', {
          params: { query: compactQuery({ q, page, page_size }) as never },
        }),
      ),
  );

  server.registerTool(
    'get_organization_scope',
    {
      description: 'Get a Logto organization scope by ID.',
      inputSchema: { id: z.string().describe('Organization scope ID') },
    },
    async ({ id }) =>
      runApi(() =>
        getApiClient().GET('/api/organization-scopes/{id}', {
          params: { path: { id } },
        }),
      ),
  );

  server.registerTool(
    'create_organization_scope',
    {
      description: 'Create a Logto organization scope.',
      inputSchema: {
        name: z.string().describe('Scope name'),
        description: z.string().nullable().optional(),
      },
    },
    async ({ name, description }) =>
      runApi(() =>
        getApiClient().POST('/api/organization-scopes', {
          body: {
            name,
            ...(description === undefined ? {} : { description }),
          } as never,
        }),
      ),
  );

  server.registerTool(
    'update_organization_scope',
    {
      description: 'Update a Logto organization scope by ID (partial update).',
      inputSchema: {
        id: z.string().describe('Organization scope ID'),
        name: z.string().optional(),
        description: z.string().nullable().optional(),
      },
    },
    async ({ id, name, description }) =>
      runApi(() =>
        getApiClient().PATCH('/api/organization-scopes/{id}', {
          params: { path: { id } },
          body: {
            ...(name === undefined ? {} : { name }),
            ...(description === undefined ? {} : { description }),
          } as never,
        }),
      ),
  );

  server.registerTool(
    'delete_organization_scope',
    {
      description: 'Delete a Logto organization scope by ID.',
      inputSchema: { id: z.string().describe('Organization scope ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/organization-scopes/{id}', {
            params: { path: { id } },
          }),
        { ok: true, id },
      ),
  );

  // Organization role scope links
  server.registerTool(
    'list_organization_role_scopes',
    {
      description: 'List organization scopes assigned to an organization role.',
      inputSchema: {
        id: z.string().describe('Organization role ID'),
        ...paginationSchema,
      },
    },
    async ({ id, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/organization-roles/{id}/scopes', {
          params: { path: { id }, query: compactQuery({ page, page_size }) as never },
        }),
      ),
  );

  server.registerTool(
    'assign_organization_role_scopes',
    {
      description: 'Assign organization scopes to an organization role.',
      inputSchema: {
        id: z.string().describe('Organization role ID'),
        organizationScopeIds: z.array(z.string()).min(1).describe('Organization scope IDs'),
      },
    },
    async ({ id, organizationScopeIds }) =>
      runApi(() =>
        getApiClient().POST('/api/organization-roles/{id}/scopes', {
          params: { path: { id } },
          body: { organizationScopeIds },
        }),
      ),
  );

  server.registerTool(
    'remove_organization_role_scope',
    {
      description: 'Remove an organization scope from an organization role.',
      inputSchema: {
        id: z.string().describe('Organization role ID'),
        organizationScopeId: z.string().describe('Organization scope ID'),
      },
    },
    async ({ id, organizationScopeId }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/organization-roles/{id}/scopes/{organizationScopeId}', {
            params: { path: { id, organizationScopeId } },
          }),
        { ok: true, id, organizationScopeId },
      ),
  );

  server.registerTool(
    'list_organization_role_resource_scopes',
    {
      description: 'List API resource scopes assigned to an organization role.',
      inputSchema: {
        id: z.string().describe('Organization role ID'),
        ...paginationSchema,
      },
    },
    async ({ id, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/organization-roles/{id}/resource-scopes', {
          params: { path: { id }, query: compactQuery({ page, page_size }) as never },
        }),
      ),
  );

  server.registerTool(
    'assign_organization_role_resource_scopes',
    {
      description: 'Assign API resource scopes to an organization role.',
      inputSchema: {
        id: z.string().describe('Organization role ID'),
        scopeIds: z.array(z.string()).min(1).describe('API resource scope IDs'),
      },
    },
    async ({ id, scopeIds }) =>
      runApi(() =>
        getApiClient().POST('/api/organization-roles/{id}/resource-scopes', {
          params: { path: { id } },
          body: { scopeIds },
        }),
      ),
  );

  server.registerTool(
    'remove_organization_role_resource_scope',
    {
      description: 'Remove an API resource scope from an organization role.',
      inputSchema: {
        id: z.string().describe('Organization role ID'),
        scopeId: z.string().describe('Scope ID'),
      },
    },
    async ({ id, scopeId }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/organization-roles/{id}/resource-scopes/{scopeId}', {
            params: { path: { id, scopeId } },
          }),
        { ok: true, id, scopeId },
      ),
  );

  // Organization member roles and derived scopes
  server.registerTool(
    'list_organization_user_roles',
    {
      description: 'List organization roles assigned to an organization member.',
      inputSchema: {
        id: orgId,
        userId: z.string().describe('User ID'),
        ...paginationSchema,
      },
    },
    async ({ id, userId, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/organizations/{id}/users/{userId}/roles', {
          params: {
            path: { id, userId },
            query: compactQuery({ page, page_size }) as never,
          },
        }),
      ),
  );

  server.registerTool(
    'assign_organization_user_roles',
    {
      description: 'Assign organization roles to an organization member.',
      inputSchema: {
        id: orgId,
        userId: z.string().describe('User ID'),
        organizationRoleIds: z.array(z.string()).min(1).describe('Organization role IDs'),
      },
    },
    async ({ id, userId, organizationRoleIds }) =>
      runApi(() =>
        getApiClient().POST('/api/organizations/{id}/users/{userId}/roles', {
          params: { path: { id, userId } },
          body: { organizationRoleIds },
        }),
      ),
  );

  server.registerTool(
    'remove_organization_user_role',
    {
      description: 'Remove an organization role from an organization member.',
      inputSchema: {
        id: orgId,
        userId: z.string().describe('User ID'),
        organizationRoleId: z.string().describe('Organization role ID'),
      },
    },
    async ({ id, userId, organizationRoleId }) =>
      runApi(
        () =>
          getApiClient().DELETE(
            '/api/organizations/{id}/users/{userId}/roles/{organizationRoleId}',
            { params: { path: { id, userId, organizationRoleId } } },
          ),
        { ok: true, id, userId, organizationRoleId },
      ),
  );

  server.registerTool(
    'list_organization_user_scopes',
    {
      description: 'List organization scopes derived from an organization member roles.',
      inputSchema: {
        id: orgId,
        userId: z.string().describe('User ID'),
      },
    },
    async ({ id, userId }) =>
      runApi(() =>
        getApiClient().GET('/api/organizations/{id}/users/{userId}/scopes', {
          params: { path: { id, userId } },
        }),
      ),
  );

  // Organization invitations
  server.registerTool(
    'list_organization_invitations',
    {
      description: 'List Logto organization invitations with optional filters.',
      inputSchema: {
        organizationId: z.string().optional(),
        inviterId: z.string().optional(),
        invitee: z.string().optional(),
      },
    },
    async (args) =>
      runApi(() =>
        getApiClient().GET('/api/organization-invitations', {
          params: { query: compactQuery(args) as never },
        }),
      ),
  );

  server.registerTool(
    'get_organization_invitation',
    {
      description: 'Get a Logto organization invitation by ID.',
      inputSchema: { id: z.string().describe('Invitation ID') },
    },
    async ({ id }) =>
      runApi(() =>
        getApiClient().GET('/api/organization-invitations/{id}', {
          params: { path: { id } },
        }),
      ),
  );

  server.registerTool(
    'create_organization_invitation',
    {
      description: 'Create a Logto organization invitation.',
      inputSchema: {
        invitee: z.string().email().describe('Invitee email address'),
        organizationId: z.string().describe('Organization ID'),
        expiresAt: z.number().int().describe('Expiry time in unix milliseconds'),
        inviterId: z.string().nullable().optional(),
        organizationRoleIds: z.array(z.string()).optional(),
        messagePayload: messagePayload.describe(
          'Invitation message payload, or false to skip sending an email',
        ),
      },
    },
    async ({ invitee, organizationId, expiresAt, inviterId, organizationRoleIds, messagePayload: message }) =>
      runApi(() =>
        getApiClient().POST('/api/organization-invitations', {
          body: {
            invitee,
            organizationId,
            expiresAt,
            messagePayload: message,
            ...(inviterId === undefined ? {} : { inviterId }),
            ...(organizationRoleIds === undefined ? {} : { organizationRoleIds }),
          } as never,
        }),
      ),
  );

  server.registerTool(
    'delete_organization_invitation',
    {
      description: 'Delete a Logto organization invitation by ID.',
      inputSchema: { id: z.string().describe('Invitation ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/organization-invitations/{id}', {
            params: { path: { id } },
          }),
        { ok: true, id },
      ),
  );

  server.registerTool(
    'update_organization_invitation_status',
    {
      description: 'Accept or revoke a Logto organization invitation.',
      inputSchema: {
        id: z.string().describe('Invitation ID'),
        status: z.enum(['Accepted', 'Revoked']),
        acceptedUserId: z.string().nullable().optional(),
      },
    },
    async ({ id, status, acceptedUserId }) =>
      runApi(() =>
        getApiClient().PUT('/api/organization-invitations/{id}/status', {
          params: { path: { id } },
          body: {
            status,
            ...(acceptedUserId === undefined ? {} : { acceptedUserId }),
          },
        }),
      ),
  );

  server.registerTool(
    'send_organization_invitation_message',
    {
      description: 'Send or resend the message for a Logto organization invitation.',
      inputSchema: {
        id: z.string().describe('Invitation ID'),
        code: z.string().optional(),
        link: z.string().optional(),
        locale: z.string().optional(),
        uiLocales: z.string().optional(),
      },
    },
    async ({ id, code, link, locale, uiLocales }) =>
      runApi(() =>
        getApiClient().POST('/api/organization-invitations/{id}/message', {
          params: { path: { id } },
          body: compactQuery({ code, link, locale, uiLocales }) as never,
        }),
      ),
  );

  // JIT settings
  server.registerTool(
    'list_organization_jit_email_domains',
    {
      description: 'List just-in-time provisioning email domains for an organization.',
      inputSchema: { id: orgId, ...paginationSchema },
    },
    async ({ id, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/organizations/{id}/jit/email-domains', {
          params: { path: { id }, query: compactQuery({ page, page_size }) as never },
        }),
      ),
  );

  server.registerTool(
    'add_organization_jit_email_domain',
    {
      description: 'Add a just-in-time provisioning email domain to an organization.',
      inputSchema: {
        id: orgId,
        emailDomain: z.string().describe('Email domain'),
      },
    },
    async ({ id, emailDomain }) =>
      runApi(() =>
        getApiClient().POST('/api/organizations/{id}/jit/email-domains', {
          params: { path: { id } },
          body: { emailDomain },
        }),
      ),
  );

  server.registerTool(
    'remove_organization_jit_email_domain',
    {
      description: 'Remove a just-in-time provisioning email domain from an organization.',
      inputSchema: {
        id: orgId,
        emailDomain: z.string().describe('Email domain'),
      },
    },
    async ({ id, emailDomain }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/organizations/{id}/jit/email-domains/{emailDomain}', {
            params: { path: { id, emailDomain } },
          }),
        { ok: true, id, emailDomain },
      ),
  );

  server.registerTool(
    'list_organization_jit_roles',
    {
      description: 'List just-in-time provisioning roles for an organization.',
      inputSchema: { id: orgId, ...paginationSchema },
    },
    async ({ id, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/organizations/{id}/jit/roles', {
          params: { path: { id }, query: compactQuery({ page, page_size }) as never },
        }),
      ),
  );

  server.registerTool(
    'add_organization_jit_roles',
    {
      description: 'Add just-in-time provisioning roles to an organization.',
      inputSchema: {
        id: orgId,
        organizationRoleIds: z.array(z.string()).min(1).describe('Organization role IDs'),
      },
    },
    async ({ id, organizationRoleIds }) =>
      runApi(() =>
        getApiClient().POST('/api/organizations/{id}/jit/roles', {
          params: { path: { id } },
          body: { organizationRoleIds },
        }),
      ),
  );

  server.registerTool(
    'remove_organization_jit_role',
    {
      description: 'Remove a just-in-time provisioning role from an organization.',
      inputSchema: {
        id: orgId,
        organizationRoleId: z.string().describe('Organization role ID'),
      },
    },
    async ({ id, organizationRoleId }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/organizations/{id}/jit/roles/{organizationRoleId}', {
            params: { path: { id, organizationRoleId } },
          }),
        { ok: true, id, organizationRoleId },
      ),
  );

  server.registerTool(
    'list_organization_jit_sso_connectors',
    {
      description: 'List just-in-time provisioning SSO connectors for an organization.',
      inputSchema: { id: orgId, ...paginationSchema },
    },
    async ({ id, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/organizations/{id}/jit/sso-connectors', {
          params: { path: { id }, query: compactQuery({ page, page_size }) as never },
        }),
      ),
  );

  server.registerTool(
    'add_organization_jit_sso_connectors',
    {
      description: 'Add just-in-time provisioning SSO connectors to an organization.',
      inputSchema: {
        id: orgId,
        ssoConnectorIds: z.array(z.string()).min(1).describe('SSO connector IDs'),
      },
    },
    async ({ id, ssoConnectorIds }) =>
      runApi(() =>
        getApiClient().POST('/api/organizations/{id}/jit/sso-connectors', {
          params: { path: { id } },
          body: { ssoConnectorIds },
        }),
      ),
  );

  server.registerTool(
    'remove_organization_jit_sso_connector',
    {
      description: 'Remove a just-in-time provisioning SSO connector from an organization.',
      inputSchema: {
        id: orgId,
        ssoConnectorId: z.string().describe('SSO connector ID'),
      },
    },
    async ({ id, ssoConnectorId }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/organizations/{id}/jit/sso-connectors/{ssoConnectorId}', {
            params: { path: { id, ssoConnectorId } },
          }),
        { ok: true, id, ssoConnectorId },
      ),
  );

  // Organization applications
  server.registerTool(
    'list_organization_applications',
    {
      description: 'List applications associated with a Logto organization.',
      inputSchema: {
        id: orgId,
        q: z.string().optional().describe('Filter by partial application ID or name'),
        ...paginationSchema,
      },
    },
    async ({ id, q, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/organizations/{id}/applications', {
          params: {
            path: { id },
            query: compactQuery({ q, page, page_size }) as never,
          },
        }),
      ),
  );

  server.registerTool(
    'add_organization_applications',
    {
      description: 'Associate applications with a Logto organization.',
      inputSchema: {
        id: orgId,
        applicationIds: z.array(z.string()).min(1).describe('Application IDs'),
      },
    },
    async ({ id, applicationIds }) =>
      runApi(() =>
        getApiClient().POST('/api/organizations/{id}/applications', {
          params: { path: { id } },
          body: { applicationIds },
        }),
      ),
  );

  server.registerTool(
    'remove_organization_application',
    {
      description: 'Remove an application association from a Logto organization.',
      inputSchema: {
        id: orgId,
        applicationId: z.string().describe('Application ID'),
      },
    },
    async ({ id, applicationId }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/organizations/{id}/applications/{applicationId}', {
            params: { path: { id, applicationId } },
          }),
        { ok: true, id, applicationId },
      ),
  );

  server.registerTool(
    'list_organization_application_roles',
    {
      description: 'List organization roles assigned to an organization application.',
      inputSchema: {
        id: orgId,
        applicationId: z.string().describe('Application ID'),
        ...paginationSchema,
      },
    },
    async ({ id, applicationId, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/organizations/{id}/applications/{applicationId}/roles', {
          params: {
            path: { id, applicationId },
            query: compactQuery({ page, page_size }) as never,
          },
        }),
      ),
  );

  server.registerTool(
    'assign_organization_application_roles',
    {
      description: 'Assign organization roles to an organization application.',
      inputSchema: {
        id: orgId,
        applicationId: z.string().describe('Application ID'),
        organizationRoleIds: z.array(z.string()).min(1).describe('Organization role IDs'),
      },
    },
    async ({ id, applicationId, organizationRoleIds }) =>
      runApi(() =>
        getApiClient().POST(
          '/api/organizations/{id}/applications/{applicationId}/roles',
          {
            params: { path: { id, applicationId } },
            body: { organizationRoleIds },
          },
        ),
      ),
  );

  server.registerTool(
    'remove_organization_application_role',
    {
      description: 'Remove an organization role from an organization application.',
      inputSchema: {
        id: orgId,
        applicationId: z.string().describe('Application ID'),
        organizationRoleId: z.string().describe('Organization role ID'),
      },
    },
    async ({ id, applicationId, organizationRoleId }) =>
      runApi(
        () =>
          getApiClient().DELETE(
            '/api/organizations/{id}/applications/{applicationId}/roles/{organizationRoleId}',
            { params: { path: { id, applicationId, organizationRoleId } } },
          ),
        { ok: true, id, applicationId, organizationRoleId },
      ),
  );
}
