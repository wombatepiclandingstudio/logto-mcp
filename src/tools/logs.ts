import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

import { getApiClient } from '../logto-client.js';
import { catchResult, fromApiResponse, jsonResult } from '../lib/respond.js';
import { compactQuery, paginationSchema, runApi } from '../lib/tool-helpers.js';

export function registerLogTools(server: McpServer): void {
  server.registerTool(
    'list_logs',
    {
      description: 'List Logto audit logs with optional filters and pagination.',
      inputSchema: {
        userId: z.string().optional().describe('Filter by user ID'),
        applicationId: z.string().optional().describe('Filter by application ID'),
        logKey: z.string().optional().describe('Filter by log key'),
        enableCap: z
          .string()
          .optional()
          .describe('Set to "true" to cap large audit log counts at 10001'),
        start_time: z
          .string()
          .optional()
          .describe('Inclusive lower bound on createdAt in unix milliseconds'),
        end_time: z
          .string()
          .optional()
          .describe('Inclusive upper bound on createdAt in unix milliseconds'),
        ...paginationSchema,
      },
    },
    async ({ userId, applicationId, logKey, enableCap, start_time, end_time, page, page_size }) =>
      runApi(() =>
        getApiClient().GET('/api/logs', {
          params: {
            query: compactQuery({
              userId,
              applicationId,
              logKey,
              enableCap,
              start_time,
              end_time,
              page,
              page_size,
            }) as never,
          },
        }),
      ),
  );

  server.registerTool(
    'get_log',
    {
      description: 'Get a Logto audit log entry by ID.',
      inputSchema: {
        id: z.string().describe('Log ID'),
      },
    },
    async ({ id }) =>
      runApi(() =>
        getApiClient().GET('/api/logs/{id}', {
          params: { path: { id } },
        }),
      ),
  );

  server.registerTool(
    'get_dashboard_stats',
    {
      description: 'Get Logto dashboard user statistics (total, new, active).',
      inputSchema: {
        activeDate: z
          .string()
          .optional()
          .describe('Optional date for active user counts (YYYY-MM-DD)'),
      },
    },
    async ({ activeDate }) => {
      try {
        const client = getApiClient();
        const [total, created, active] = await Promise.all([
          client.GET('/api/dashboard/users/total'),
          client.GET('/api/dashboard/users/new'),
          client.GET('/api/dashboard/users/active', {
            params: { query: compactQuery({ date: activeDate }) as never },
          }),
        ]);

        for (const response of [total, created, active]) {
          if (response.error) return fromApiResponse(response);
        }

        return jsonResult({
          total: total.data,
          new: created.data,
          active: active.data,
        });
      } catch (error) {
        return catchResult(error);
      }
    },
  );
}
