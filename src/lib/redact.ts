const SENSITIVE_EXACT_KEYS = new Set([
  'secret',
  'password',
  'passwd',
  'pass',
  'passphrase',
  'privatekey',
  'signingkey',
  'apikey',
  'credential',
  'cookie',
  'authorization',
  'certificate',
]);

const SAFE_CONFIG_KEYS = new Set([
  'fields',
  'tokenstorage',
  'enabletokenstorage',
  'passwordpolicy',
  'passwordless',
  'passwordminlength',
  'forgotpassword',
  'forgotpasswordmethods',
]);

function normalizeKey(key: string): string {
  return key.replace(/[_\-.\s]/g, '').toLowerCase();
}

function isSensitiveKey(key: string): boolean {
  const normalized = normalizeKey(key);
  if (SAFE_CONFIG_KEYS.has(normalized)) {
    return false;
  }
  if (SENSITIVE_EXACT_KEYS.has(normalized)) {
    return true;
  }
  if (
    [
      'secret',
      'passwd',
      'passphrase',
      'privatekey',
      'signingkey',
      'apikey',
      'credential',
      'cookie',
      'authorization',
      'certificate',
    ].some((pattern) => normalized.includes(pattern))
  ) {
    return true;
  }
  if (normalized.includes('password')) {
    return true;
  }
  return normalized === 'token' || normalized.endsWith('token');
}

function redactSecretEntry(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactSecretEntry);
  }
  if (value && typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      output[key] = redactSecretEntry(entry);
    }
    return output;
  }
  return typeof value === 'string' || typeof value === 'number'
    ? '[REDACTED]'
    : value;
}

function redactValue(value: unknown, parentKey?: string): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => redactValue(entry, parentKey));
  }
  if (!value || typeof value !== 'object') {
    return value;
  }

  const parentIsFields = parentKey !== undefined && normalizeKey(parentKey) === 'fields';
  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!parentIsFields && isSensitiveKey(key)) {
      output[key] = redactSecretEntry(entry);
    } else {
      output[key] = redactValue(entry, key);
    }
  }
  return output;
}

/**
 * Redact secret-like scalar fields before returning configuration payloads to a model.
 */
export function redactSensitive(value: unknown): unknown {
  return redactValue(value);
}

function scrubEnvironmentVariables(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(scrubEnvironmentVariables);
  }
  if (!value || typeof value !== 'object') {
    return value;
  }

  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    output[key] =
      normalizeKey(key) === 'environmentvariables'
        ? '[REDACTED]'
        : scrubEnvironmentVariables(entry);
  }
  return output;
}

/**
 * Redact JWT customizer payloads, including arbitrary environment variable names.
 */
export function redactJwtCustomizerData(value: unknown): unknown {
  return redactSensitive(scrubEnvironmentVariables(value));
}
