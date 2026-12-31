import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

import { getApiClient } from '../logto-client.js';
import { redactSensitive } from '../lib/redact.js';
import { compactQuery, runApi } from '../lib/tool-helpers.js';

const userId = z.string().describe('User ID');

export function registerUserSecurityTools(server: McpServer): void {
  server.registerTool(
    'list_user_identities',
    {
      description: 'List all social and SSO identities linked to a user.',
      inputSchema: { userId },
    },
    async ({ userId: id }) =>
      runApi(
        () =>
          getApiClient().GET('/api/users/{userId}/all-identities', {
            params: { path: { userId: id } },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'get_user_identity',
    {
      description: 'Get a specific social identity linked to a user.',
      inputSchema: {
        userId,
        target: z.string().describe('Identity target (e.g. connectorId:userId)'),
      },
    },
    async ({ userId: id, target }) =>
      runApi(
        () =>
          getApiClient().GET('/api/users/{userId}/identities/{target}', {
            params: { path: { userId: id, target } },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'get_user_custom_data',
    {
      description: 'Get custom data for a Logto user.',
      inputSchema: { userId },
    },
    async ({ userId: id }) =>
      runApi(() =>
        getApiClient().GET('/api/users/{userId}/custom-data', {
          params: { path: { userId: id } },
        }),
      ),
  );

  server.registerTool(
    'list_user_sessions',
    {
      description: 'List active sessions for a Logto user.',
      inputSchema: { userId },
    },
    async ({ userId: id }) =>
      runApi(() =>
        getApiClient().GET('/api/users/{userId}/sessions', {
          params: { path: { userId: id } },
        }),
      ),
  );

  server.registerTool(
    'get_user_session',
    {
      description: 'Get a specific active session for a Logto user.',
      inputSchema: {
        userId,
        sessionId: z.string().describe('Session ID'),
      },
    },
    async ({ userId: id, sessionId }) =>
      runApi(() =>
        getApiClient().GET('/api/users/{userId}/sessions/{sessionId}', {
          params: { path: { userId: id, sessionId } },
        }),
      ),
  );

  server.registerTool(
    'list_user_grants',
    {
      description: 'List non-expired grants for a Logto user.',
      inputSchema: {
        userId,
        appType: z
          .enum(['firstParty', 'thirdParty'])
          .optional()
          .describe('Filter by application type'),
      },
    },
    async ({ userId: id, appType }) =>
      runApi(() =>
        getApiClient().GET('/api/users/{userId}/grants', {
          params: {
            path: { userId: id },
            query: compactQuery({ appType }) as never,
          },
        }),
      ),
  );

  server.registerTool(
    'list_user_mfa_verifications',
    {
      description: 'List MFA verifications registered for a Logto user.',
      inputSchema: { userId },
    },
    async ({ userId: id }) =>
      runApi(() =>
        getApiClient().GET('/api/users/{userId}/mfa-verifications', {
          params: { path: { userId: id } },
        }),
      ),
  );

  server.registerTool(
    'list_user_organizations',
    {
      description: 'List organizations a Logto user belongs to, including their roles.',
      inputSchema: { userId },
    },
    async ({ userId: id }) =>
      runApi(() =>
        getApiClient().GET('/api/users/{userId}/organizations', {
          params: { path: { userId: id } },
        }),
      ),
  );

  server.registerTool(
    'user_has_password',
    {
      description: 'Check whether a Logto user has a password set.',
      inputSchema: { userId },
    },
    async ({ userId: id }) =>
      runApi(() =>
        getApiClient().GET('/api/users/{userId}/has-password', {
          params: { path: { userId: id } },
        }),
      ),
  );

  server.registerTool(
    'add_user_identity',
    {
      description: 'Link a social identity to a Logto user.',
      inputSchema: {
        userId,
        connectorId: z.string().describe('Logto social connector ID'),
        connectorData: z
          .record(z.string(), z.unknown())
          .describe('Connector callback data (e.g. code, state, redirectUri)'),
      },
    },
    async ({ userId: id, connectorId, connectorData }) =>
      runApi(
        () =>
          getApiClient().POST('/api/users/{userId}/identities', {
            params: { path: { userId: id } },
            body: { connectorId, connectorData } as never,
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'update_user_identity',
    {
      description: 'Replace a social identity linked to a Logto user.',
      inputSchema: {
        userId,
        target: z.string().describe('Identity target (e.g. connectorId:userId)'),
        identityUserId: z.string().describe('Social identity user ID'),
        details: z
          .record(z.string(), z.unknown())
          .optional()
          .describe('Social identity details'),
      },
    },
    async ({ userId: id, target, identityUserId, details }) =>
      runApi(
        () =>
          getApiClient().PUT('/api/users/{userId}/identities/{target}', {
            params: { path: { userId: id, target } },
            body: {
              userId: identityUserId,
              ...(details === undefined ? {} : { details }),
            } as never,
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'delete_user_identity',
    {
      description: 'Unlink a social identity from a Logto user.',
      inputSchema: {
        userId,
        target: z.string().describe('Identity target (e.g. connectorId:userId)'),
      },
    },
    async ({ userId: id, target }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/users/{userId}/identities/{target}', {
            params: { path: { userId: id, target } },
          }),
        { ok: true, userId: id, target },
      ),
  );

  server.registerTool(
    'update_user_custom_data',
    {
      description: 'Partially update custom data for a Logto user.',
      inputSchema: {
        userId,
        customData: z
          .record(z.string(), z.unknown())
          .describe('Partial custom data object to merge into the user custom data'),
      },
    },
    async ({ userId: id, customData }) =>
      runApi(() =>
        getApiClient().PATCH('/api/users/{userId}/custom-data', {
          params: { path: { userId: id } },
          body: { customData } as never,
        }),
      ),
  );

  server.registerTool(
    'delete_user_session',
    {
      description: 'Delete (revoke) a Logto user session.',
      inputSchema: {
        userId,
        sessionId: z.string().describe('Session ID'),
        revokeGrantsTarget: z
          .enum(['all', 'firstParty'])
          .optional()
          .describe('Which user grants to revoke with the session'),
      },
    },
    async ({ userId: id, sessionId, revokeGrantsTarget }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/users/{userId}/sessions/{sessionId}', {
            params: {
              path: { userId: id, sessionId },
              query: compactQuery({ revokeGrantsTarget }) as never,
            },
          }),
        { ok: true, userId: id, sessionId },
      ),
  );

  server.registerTool(
    'delete_user_grant',
    {
      description: 'Delete a grant from a Logto user.',
      inputSchema: {
        userId,
        grantId: z.string().describe('Grant ID'),
      },
    },
    async ({ userId: id, grantId }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/users/{userId}/grants/{grantId}', {
            params: { path: { userId: id, grantId } },
          }),
        { ok: true, userId: id, grantId },
      ),
  );

  server.registerTool(
    'delete_user_mfa_verification',
    {
      description: 'Delete an MFA verification from a Logto user.',
      inputSchema: {
        userId,
        verificationId: z.string().describe('MFA verification ID'),
      },
    },
    async ({ userId: id, verificationId }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/users/{userId}/mfa-verifications/{verificationId}', {
            params: { path: { userId: id, verificationId } },
          }),
        { ok: true, userId: id, verificationId },
      ),
  );
}
