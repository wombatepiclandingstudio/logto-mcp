import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

import { getApiClient } from '../logto-client.js';
import { redactJwtCustomizerData, redactSensitive } from '../lib/redact.js';
import { compactQuery, paginationSchema, runApi } from '../lib/tool-helpers.js';

export const emailTemplateType = z.enum([
  'SignIn',
  'Register',
  'ForgotPassword',
  'OrganizationInvitation',
  'Generic',
  'UserPermissionValidation',
  'BindNewIdentifier',
  'MfaVerification',
  'BindMfa',
]);

export function registerConfigTools(server: McpServer): void {
  server.registerTool(
    'list_connector_factories',
    {
      description: 'List available Logto connector factories.',
    },
    async () =>
      runApi(
        () => getApiClient().GET('/api/connector-factories'),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'get_connector_factory',
    {
      description: 'Get a Logto connector factory by ID.',
      inputSchema: { id: z.string().describe('Connector factory ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().GET('/api/connector-factories/{id}', {
            params: { path: { id } },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'list_connectors',
    {
      description: 'List Logto connectors with optional target filter.',
      inputSchema: {
        target: z
          .string()
          .optional()
          .describe('Filter connectors by target (e.g. sign-in or user)'),
      },
    },
    async ({ target }) =>
      runApi(
        () =>
          getApiClient().GET('/api/connectors', {
            params: { query: compactQuery({ target }) as never },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'get_connector',
    {
      description: 'Get a Logto connector by ID (secrets redacted).',
      inputSchema: { id: z.string().describe('Connector ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().GET('/api/connectors/{id}', {
            params: { path: { id } },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'list_hooks',
    {
      description: 'List Logto hooks with optional execution stats.',
      inputSchema: {
        includeExecutionStats: z
          .boolean()
          .optional()
          .describe('Include hook execution statistics'),
        ...paginationSchema,
      },
    },
    async ({ includeExecutionStats, page, page_size }) =>
      runApi(
        () =>
          getApiClient().GET('/api/hooks', {
            params: {
              query: compactQuery({
                includeExecutionStats,
                page,
                page_size,
              }) as never,
            },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'get_hook',
    {
      description: 'Get a Logto hook by ID (secrets redacted).',
      inputSchema: {
        id: z.string().describe('Hook ID'),
        includeExecutionStats: z.boolean().optional(),
      },
    },
    async ({ id, includeExecutionStats }) =>
      runApi(
        () =>
          getApiClient().GET('/api/hooks/{id}', {
            params: {
              path: { id },
              query: compactQuery({ includeExecutionStats }) as never,
            },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'list_hook_recent_logs',
    {
      description: 'List recent execution logs for a Logto hook.',
      inputSchema: {
        id: z.string().describe('Hook ID'),
        logKey: z.string().optional(),
        enableCap: z.string().optional(),
        start_time: z.string().optional().describe('Lower bound in unix milliseconds'),
        end_time: z.string().optional().describe('Upper bound in unix milliseconds'),
        ...paginationSchema,
      },
    },
    async ({ id, logKey, enableCap, start_time, end_time, page, page_size }) =>
      runApi(
        () =>
          getApiClient().GET('/api/hooks/{id}/recent-logs', {
            params: {
              path: { id },
              query: compactQuery({
                logKey,
                enableCap,
                start_time,
                end_time,
                page,
                page_size,
              }) as never,
            },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'list_domains',
    {
      description: 'List custom domains configured in Logto.',
    },
    async () =>
      runApi(() => getApiClient().GET('/api/domains'), undefined, redactSensitive),
  );

  server.registerTool(
    'get_domain',
    {
      description: 'Get a Logto custom domain by ID.',
      inputSchema: { id: z.string().describe('Domain ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().GET('/api/domains/{id}', {
            params: { path: { id } },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'list_sso_connector_providers',
    {
      description: 'List available enterprise SSO connector providers.',
    },
    async () =>
      runApi(
        () => getApiClient().GET('/api/sso-connector-providers'),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'list_sso_connectors',
    {
      description: 'List enterprise SSO connectors with pagination.',
      inputSchema: { ...paginationSchema },
    },
    async ({ page, page_size }) =>
      runApi(
        () =>
          getApiClient().GET('/api/sso-connectors', {
            params: { query: compactQuery({ page, page_size }) as never },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'get_sso_connector',
    {
      description: 'Get an enterprise SSO connector by ID (secrets redacted).',
      inputSchema: { id: z.string().describe('SSO connector ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().GET('/api/sso-connectors/{id}', {
            params: { path: { id } },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'get_saml_application',
    {
      description: 'Get a Logto SAML application by ID (secrets redacted).',
      inputSchema: { id: z.string().describe('SAML application ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().GET('/api/saml-applications/{id}', {
            params: { path: { id } },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'list_custom_phrases',
    {
      description: 'List Logto custom phrase language packs.',
    },
    async () => runApi(() => getApiClient().GET('/api/custom-phrases')),
  );

  server.registerTool(
    'get_custom_phrase',
    {
      description: 'Get a Logto custom phrase pack by language tag.',
      inputSchema: {
        languageTag: z.string().describe('Language tag (e.g. en, fr, es-ES)'),
      },
    },
    async ({ languageTag }) =>
      runApi(() =>
        getApiClient().GET('/api/custom-phrases/{languageTag}', {
          params: { path: { languageTag: languageTag as never } },
        }),
      ),
  );

  server.registerTool(
    'list_custom_profile_fields',
    {
      description: 'List custom profile fields configured in Logto.',
    },
    async () =>
      runApi(
        () => getApiClient().GET('/api/custom-profile-fields'),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'get_custom_profile_field',
    {
      description: 'Get a Logto custom profile field by name.',
      inputSchema: { name: z.string().describe('Custom profile field name') },
    },
    async ({ name }) =>
      runApi(
        () =>
          getApiClient().GET('/api/custom-profile-fields/{name}', {
            params: { path: { name } },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'list_email_templates',
    {
      description: 'List Logto email templates with optional filters.',
      inputSchema: {
        languageTag: z.string().optional(),
        templateType: emailTemplateType.optional(),
      },
    },
    async ({ languageTag, templateType }) =>
      runApi(
        () =>
          getApiClient().GET('/api/email-templates', {
            params: {
              query: compactQuery({ languageTag, templateType }) as never,
            },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'get_email_template',
    {
      description: 'Get a Logto email template by ID.',
      inputSchema: { id: z.string().describe('Email template ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().GET('/api/email-templates/{id}', {
            params: { path: { id } },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'get_sign_in_experience',
    {
      description: 'Get the Logto sign-in experience configuration (secrets redacted).',
    },
    async () =>
      runApi(
        () => getApiClient().GET('/api/sign-in-exp'),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'list_jwt_customizers',
    {
      description: 'List Logto JWT customizers.',
    },
    async () =>
      runApi(
        () => getApiClient().GET('/api/configs/jwt-customizer'),
        undefined,
        redactJwtCustomizerData,
      ),
  );

  server.registerTool(
    'get_jwt_customizer',
    {
      description: 'Get a Logto JWT customizer by token type.',
      inputSchema: {
        tokenTypePath: z
          .enum(['access-token', 'client-credentials'])
          .describe('Token type path'),
      },
    },
    async ({ tokenTypePath }) =>
      runApi(
        () =>
          getApiClient().GET('/api/configs/jwt-customizer/{tokenTypePath}', {
            params: { path: { tokenTypePath } },
          }),
        undefined,
        redactJwtCustomizerData,
      ),
  );

  server.registerTool(
    'get_account_center',
    {
      description: 'Get Logto account center settings (secrets redacted).',
    },
    async () =>
      runApi(
        () => getApiClient().GET('/api/account-center'),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'get_captcha_provider',
    {
      description: 'Get the Logto captcha provider configuration (secrets redacted).',
    },
    async () =>
      runApi(
        () => getApiClient().GET('/api/captcha-provider'),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'get_oidc_session_config',
    {
      description: 'Get Logto OIDC session configuration.',
    },
    async () =>
      runApi(
        () => getApiClient().GET('/api/configs/oidc/session'),
        undefined,
        redactSensitive,
      ),
  );
}
