import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';

import { catchResult, fromApiResponse } from './respond.js';

export const paginationSchema = {
  page: z.number().int().min(1).optional().describe('Page number (starts from 1)'),
  page_size: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe('Entries per page (default 20)'),
};

export function compact(values: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) result[key] = value;
  }
  return result;
}

export function compactQuery(values: Record<string, unknown>): Record<string, unknown> {
  const query: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) continue;
    query[key] = typeof value === 'boolean' ? String(value) : value;
  }
  return query;
}

type ApiResponseLike = Parameters<typeof fromApiResponse>[0];

export async function runApi(
  call: () => Promise<ApiResponseLike>,
  emptySuccess?: unknown,
  transform?: (data: unknown) => unknown,
): Promise<CallToolResult> {
  try {
    return fromApiResponse(await call(), emptySuccess, transform);
  } catch (error) {
    return catchResult(error);
  }
}
