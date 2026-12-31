import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

import { LogtoConfigError } from './env.js';

type ApiErrorLike = {
  error?: unknown;
  response?: Response;
  data?: unknown;
};

export function jsonResult(data: unknown): CallToolResult {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

export function errorResult(message: string, details?: unknown): CallToolResult {
  const payload =
    details === undefined
      ? { error: message }
      : { error: message, details };
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(payload, null, 2),
      },
    ],
    isError: true,
  };
}

function safeApiErrorDetails(error: unknown): { code: string | number } | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  const code = (error as { code?: unknown }).code;
  if (typeof code === 'string' || typeof code === 'number') {
    return { code };
  }
  return undefined;
}

/**
 * Convert an openapi-fetch response into an MCP tool result.
 */
export function fromApiResponse(
  response: ApiErrorLike,
  emptySuccess: unknown = { ok: true },
  transform?: (data: unknown) => unknown,
): CallToolResult {
  if (response.error) {
    const status = response.response?.status;
    return errorResult(
      status
        ? `Logto API error (HTTP ${status})`
        : 'Logto API error',
      safeApiErrorDetails(response.error),
    );
  }

  if (response.data === undefined || response.data === null) {
    return jsonResult(emptySuccess);
  }

  return jsonResult(transform ? transform(response.data) : response.data);
}

export function catchResult(error: unknown): CallToolResult {
  if (error instanceof LogtoConfigError) {
    console.error('Configuration error:', error.message);
    return errorResult(error.message);
  }

  console.error(
    'Tool execution failed:',
    error instanceof Error ? error.name : typeof error,
  );
  return errorResult('Unexpected error');
}
