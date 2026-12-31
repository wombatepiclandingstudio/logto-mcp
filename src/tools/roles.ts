import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

import { getApiClient } from '../logto-client.js';
import { catchResult, fromApiResponse } from '../lib/respond.js';
import { compactQuery, runApi } from '../lib/tool-helpers.js';

const roleType = z.enum(['User', 'MachineToMachine']);

export function registerRoleTools(server: McpServer): void {
  server.registerTool(
    'list_roles',
    {
      description: 'List Logto API resource roles with optional filters and pagination.',
      inputSchema: {
        type: roleType.optional().describe('Filter by role type'),
        search: z.string().optional().describe('Search query'),
        page: z.number().int().min(1).optional(),
        page_size: z.number().int().min(1).max(100).optional(),
      },
    },
    async ({ type, search, page, page_size }) => {
      try {
        const query: Record<string, unknown> = {};
        if (type) query.type = type;
        if (page !== undefined) query.page = page;
        if (page_size !== undefined) query.page_size = page_size;
        if (search) query.search = search;

        const response = await getApiClient().GET('/api/roles', {
          params: { query: query as never },
        });
        return fromApiResponse(response);
      } catch (error) {
        return catchResult(error);
      }
    },
  );

  server.registerTool(
    'get_role',
    {
      description: 'Get a Logto role by ID.',
      inputSchema: {
        id: z.string().describe('Role ID'),
      },
    },
    async ({ id }) => {
      try {
        const response = await getApiClient().GET('/api/roles/{id}', {
          params: { path: { id } },
        });
        return fromApiResponse(response);
      } catch (error) {
        return catchResult(error);
      }
    },
  );

  server.registerTool(
    'create_role',
    {
      description: 'Create a Logto API resource role.',
      inputSchema: {
        name: z.string().describe('Unique role name'),
        description: z.string().describe('Role description'),
        type: roleType.optional().describe('Role type (default User)'),
        isDefault: z
          .boolean()
          .optional()
          .describe('Whether new users get this role by default'),
        scopeIds: z
          .array(z.string())
          .optional()
          .describe('Initial API resource scope IDs'),
      },
    },
    async ({ name, description, type, isDefault, scopeIds }) => {
      try {
        const body: Record<string, unknown> = { name, description };
        if (type !== undefined) body.type = type;
        if (isDefault !== undefined) body.isDefault = isDefault;
        if (scopeIds !== undefined) body.scopeIds = scopeIds;

        const response = await getApiClient().POST('/api/roles', {
          body: body as never,
        });
        return fromApiResponse(response);
      } catch (error) {
        return catchResult(error);
      }
    },
  );

  server.registerTool(
    'update_role',
    {
      description: 'Update a Logto role by ID (partial update).',
      inputSchema: {
        id: z.string().describe('Role ID'),
        name: z.string().optional(),
        description: z.string().optional(),
        isDefault: z.boolean().optional(),
      },
    },
    async ({ id, name, description, isDefault }) => {
      try {
        const body: Record<string, unknown> = {};
        if (name !== undefined) body.name = name;
        if (description !== undefined) body.description = description;
        if (isDefault !== undefined) body.isDefault = isDefault;

        const response = await getApiClient().PATCH('/api/roles/{id}', {
          params: { path: { id } },
          body: body as never,
        });
        return fromApiResponse(response);
      } catch (error) {
        return catchResult(error);
      }
    },
  );

  server.registerTool(
    'delete_role',
    {
      description: 'Delete a Logto role by ID.',
      inputSchema: {
        id: z.string().describe('Role ID'),
      },
    },
    async ({ id }) => {
      try {
        const response = await getApiClient().DELETE('/api/roles/{id}', {
          params: { path: { id } },
        });
        return fromApiResponse(response, { ok: true, id });
      } catch (error) {
        return catchResult(error);
      }
    },
  );

  server.registerTool(
    'list_user_roles',
    {
      description: 'List API resource roles assigned to a user.',
      inputSchema: {
        userId: z.string().describe('User ID'),
        page: z.number().int().min(1).optional(),
        page_size: z.number().int().min(1).max(100).optional(),
      },
    },
    async ({ userId, page, page_size }) => {
      try {
        const query: Record<string, number> = {};
        if (page !== undefined) query.page = page;
        if (page_size !== undefined) query.page_size = page_size;

        const response = await getApiClient().GET('/api/users/{userId}/roles', {
          params: {
            path: { userId },
            query,
          },
        });
        return fromApiResponse(response);
      } catch (error) {
        return catchResult(error);
      }
    },
  );

  server.registerTool(
    'assign_user_roles',
    {
      description:
        'Assign API resource roles to a user (adds to existing roles).',
      inputSchema: {
        userId: z.string().describe('User ID'),
        roleIds: z.array(z.string()).min(1).describe('Role IDs to assign'),
      },
    },
    async ({ userId, roleIds }) => {
      try {
        const response = await getApiClient().POST('/api/users/{userId}/roles', {
          params: { path: { userId } },
          body: { roleIds },
        });
        return fromApiResponse(response);
      } catch (error) {
        return catchResult(error);
      }
    },
  );

  server.registerTool(
    'remove_user_role',
    {
      description: 'Remove an API resource role from a user.',
      inputSchema: {
        userId: z.string().describe('User ID'),
        roleId: z.string().describe('Role ID'),
      },
    },
    async ({ userId, roleId }) => {
      try {
        const response = await getApiClient().DELETE(
          '/api/users/{userId}/roles/{roleId}',
          { params: { path: { userId, roleId } } },
        );
        return fromApiResponse(response, { ok: true, userId, roleId });
      } catch (error) {
        return catchResult(error);
      }
    },
  );

  server.registerTool(
    'list_role_users',
    {
      description: 'List users assigned to a Logto role.',
      inputSchema: {
        id: z.string().describe('Role ID'),
        page: z.number().int().min(1).optional(),
        page_size: z.number().int().min(1).max(100).optional(),
      },
    },
    async ({ id, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/roles/{id}/users', {
          params: { path: { id }, query: compactQuery({ page, page_size }) as never },
        }),
      ),
  );

  server.registerTool(
    'assign_role_users',
    {
      description: 'Assign users to a Logto role.',
      inputSchema: {
        id: z.string().describe('Role ID'),
        userIds: z.array(z.string()).min(1).describe('User IDs to assign'),
      },
    },
    async ({ id, userIds }) =>
      runApi(() =>
        getApiClient().POST('/api/roles/{id}/users', {
          params: { path: { id } },
          body: { userIds },
        }),
      ),
  );

  server.registerTool(
    'remove_role_user',
    {
      description: 'Remove a user from a Logto role.',
      inputSchema: {
        id: z.string().describe('Role ID'),
        userId: z.string().describe('User ID'),
      },
    },
    async ({ id, userId }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/roles/{id}/users/{userId}', {
            params: { path: { id, userId } },
          }),
        { ok: true, id, userId },
      ),
  );

  server.registerTool(
    'list_role_applications',
    {
      description: 'List applications assigned to a Logto role.',
      inputSchema: {
        id: z.string().describe('Role ID'),
        page: z.number().int().min(1).optional(),
        page_size: z.number().int().min(1).max(100).optional(),
      },
    },
    async ({ id, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/roles/{id}/applications', {
          params: { path: { id }, query: compactQuery({ page, page_size }) as never },
        }),
      ),
  );

  server.registerTool(
    'assign_role_applications',
    {
      description: 'Assign applications to a Logto role.',
      inputSchema: {
        id: z.string().describe('Role ID'),
        applicationIds: z.array(z.string()).min(1).describe('Application IDs to assign'),
      },
    },
    async ({ id, applicationIds }) =>
      runApi(() =>
        getApiClient().POST('/api/roles/{id}/applications', {
          params: { path: { id } },
          body: { applicationIds },
        }),
      ),
  );

  server.registerTool(
    'remove_role_application',
    {
      description: 'Remove an application from a Logto role.',
      inputSchema: {
        id: z.string().describe('Role ID'),
        applicationId: z.string().describe('Application ID'),
      },
    },
    async ({ id, applicationId }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/roles/{id}/applications/{applicationId}', {
            params: { path: { id, applicationId } },
          }),
        { ok: true, id, applicationId },
      ),
  );

  server.registerTool(
    'list_role_scopes',
    {
      description: 'List API resource scopes assigned to a Logto role.',
      inputSchema: {
        id: z.string().describe('Role ID'),
        page: z.number().int().min(1).optional(),
        page_size: z.number().int().min(1).max(100).optional(),
      },
    },
    async ({ id, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/roles/{id}/scopes', {
          params: { path: { id }, query: compactQuery({ page, page_size }) as never },
        }),
      ),
  );

  server.registerTool(
    'remove_role_scope',
    {
      description: 'Remove an API resource scope from a Logto role.',
      inputSchema: {
        id: z.string().describe('Role ID'),
        scopeId: z.string().describe('Scope ID'),
      },
    },
    async ({ id, scopeId }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/roles/{id}/scopes/{scopeId}', {
            params: { path: { id, scopeId } },
          }),
        { ok: true, id, scopeId },
      ),
  );
}
