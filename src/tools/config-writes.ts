import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

import { getApiClient } from '../logto-client.js';
import { redactJwtCustomizerData, redactSensitive } from '../lib/redact.js';
import { compactQuery, runApi } from '../lib/tool-helpers.js';
import { emailTemplateType } from './config.js';

const hookEventType = z.enum([
  'PostRegister',
  'PostSignIn',
  'PostSignInAdaptiveMfaTriggered',
  'PostResetPassword',
  'User.Created',
  'User.Deleted',
  'User.Data.Updated',
  'User.SuspensionStatus.Updated',
  'TrustedDevice.Created',
  'TrustedDevice.Deleted',
  'Role.Created',
  'Role.Deleted',
  'Role.Data.Updated',
  'Role.Scopes.Updated',
  'Scope.Created',
  'Scope.Deleted',
  'Scope.Data.Updated',
  'Organization.Created',
  'Organization.Deleted',
  'Organization.Data.Updated',
  'Organization.Membership.Updated',
  'OrganizationRole.Created',
  'OrganizationRole.Deleted',
  'OrganizationRole.Data.Updated',
  'OrganizationRole.Scopes.Updated',
  'OrganizationScope.Created',
  'OrganizationScope.Deleted',
  'OrganizationScope.Data.Updated',
  'Identifier.Lockout',
  'Message.RateLimited',
  'Grant.LimitExceeded',
]);

const connectorMetadata = z.object({
  target: z.string().optional(),
  name: z.record(z.string(), z.unknown()).optional(),
  logo: z.string().optional(),
  logoDark: z.string().nullable().optional(),
});

const hookConfig = z.object({
  url: z.string().url(),
  headers: z.record(z.string(), z.string()).optional(),
  retries: z.number().int().min(0).optional(),
});

const branding = z.object({
  displayName: z.string().optional(),
  logo: z.string().optional(),
  darkLogo: z.string().optional(),
});

const nameIdFormat = z.enum([
  'urn:oasis:names:tc:SAML:2.0:nameid-format:persistent',
  'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
  'urn:oasis:names:tc:SAML:2.0:nameid-format:transient',
  'urn:oasis:names:tc:SAML:1.1:nameid-format:unspecified',
]);

const samlAuthnRequestConfig = z.object({
  forceAuthn: z.boolean().optional(),
  requireSignedAuthnRequests: z.boolean().optional(),
  signingCertificate: z.string().optional(),
});

const emailTemplateDetails = z.object({
  subject: z.string().optional(),
  content: z.string().optional(),
  contentType: z.string().optional(),
  replyTo: z.string().optional(),
  sendFrom: z.string().optional(),
});

const accountCenterFieldAccess = z.enum(['Off', 'ReadOnly', 'Edit']);
const accountCenterFields = z.object({
  name: accountCenterFieldAccess.optional(),
  avatar: accountCenterFieldAccess.optional(),
  profile: accountCenterFieldAccess.optional(),
  email: accountCenterFieldAccess.optional(),
  phone: accountCenterFieldAccess.optional(),
  password: accountCenterFieldAccess.optional(),
  username: accountCenterFieldAccess.optional(),
  social: accountCenterFieldAccess.optional(),
  customData: accountCenterFieldAccess.optional(),
  mfa: accountCenterFieldAccess.optional(),
  passkey: accountCenterFieldAccess.optional(),
  session: accountCenterFieldAccess.optional(),
  trustedDevice: accountCenterFieldAccess.optional(),
});

const jwtTokenTypePath = z.enum(['access-token', 'client-credentials']);

export function registerConfigWriteTools(server: McpServer): void {
  // Connectors
  server.registerTool(
    'create_connector',
    {
      description:
        'Create a Logto connector. Config may contain secrets; values enter model context. Response is redacted.',
      inputSchema: {
        connectorId: z.string().describe('Connector factory ID'),
        id: z.string().optional().describe('Optional connector ID'),
        config: z.record(z.string(), z.unknown()).optional(),
        metadata: connectorMetadata.optional(),
        syncProfile: z.boolean().optional(),
        enableTokenStorage: z.boolean().optional(),
      },
    },
    async ({ connectorId, id, config, metadata, syncProfile, enableTokenStorage }) =>
      runApi(
        () =>
          getApiClient().POST('/api/connectors', {
            body: {
              connectorId,
              ...(id === undefined ? {} : { id }),
              ...(config === undefined ? {} : { config }),
              ...(metadata === undefined ? {} : { metadata }),
              ...(syncProfile === undefined ? {} : { syncProfile }),
              ...(enableTokenStorage === undefined ? {} : { enableTokenStorage }),
            } as never,
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'update_connector',
    {
      description:
        'Update a Logto connector by ID. Config may contain secrets; values enter model context. Response is redacted.',
      inputSchema: {
        id: z.string().describe('Connector ID'),
        config: z.record(z.string(), z.unknown()).optional(),
        metadata: connectorMetadata.optional(),
        syncProfile: z.boolean().optional(),
        enableTokenStorage: z.boolean().optional(),
      },
    },
    async ({ id, config, metadata, syncProfile, enableTokenStorage }) =>
      runApi(
        () =>
          getApiClient().PATCH('/api/connectors/{id}', {
            params: { path: { id } },
            body: {
              ...(config === undefined ? {} : { config }),
              ...(metadata === undefined ? {} : { metadata }),
              ...(syncProfile === undefined ? {} : { syncProfile }),
              ...(enableTokenStorage === undefined ? {} : { enableTokenStorage }),
            } as never,
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'delete_connector',
    {
      description: 'Delete a Logto connector by ID.',
      inputSchema: { id: z.string().describe('Connector ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/connectors/{id}', {
            params: { path: { id } },
          }),
        { ok: true, id },
      ),
  );

  // Hooks
  server.registerTool(
    'create_hook',
    {
      description:
        'Create a Logto webhook. Hook headers may contain secrets and enter model context. Response is redacted.',
      inputSchema: z
        .object({
          name: z.string().optional(),
          event: hookEventType.optional().describe('Legacy single hook event'),
          events: z.array(hookEventType).min(1).optional(),
          config: hookConfig,
          enabled: z.boolean().optional(),
        })
        .refine((data) => data.event !== undefined || data.events !== undefined, {
          message: 'event or events is required',
        }),
    },
    async ({ name, event, events, config, enabled }) =>
      runApi(
        () =>
          getApiClient().POST('/api/hooks', {
            body: {
              config,
              ...(name === undefined ? {} : { name }),
              ...(event === undefined ? {} : { event }),
              ...(events === undefined ? {} : { events }),
              ...(enabled === undefined ? {} : { enabled }),
            } as never,
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'update_hook',
    {
      description:
        'Update a Logto webhook by ID. Hook headers may contain secrets and enter model context. Response is redacted.',
      inputSchema: {
        id: z.string().describe('Hook ID'),
        name: z.string().optional(),
        event: hookEventType.nullable().optional(),
        events: z.array(hookEventType).min(1).optional(),
        config: hookConfig.optional(),
        enabled: z.boolean().optional(),
      },
    },
    async ({ id, name, event, events, config, enabled }) =>
      runApi(
        () =>
          getApiClient().PATCH('/api/hooks/{id}', {
            params: { path: { id } },
            body: {
              ...(name === undefined ? {} : { name }),
              ...(event === undefined ? {} : { event }),
              ...(events === undefined ? {} : { events }),
              ...(config === undefined ? {} : { config }),
              ...(enabled === undefined ? {} : { enabled }),
            } as never,
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'delete_hook',
    {
      description: 'Delete a Logto webhook by ID.',
      inputSchema: { id: z.string().describe('Hook ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/hooks/{id}', {
            params: { path: { id } },
          }),
        { ok: true, id },
      ),
  );

  // Domains
  server.registerTool(
    'create_domain',
    {
      description: 'Create a Logto custom domain.',
      inputSchema: { domain: z.string().min(1).describe('Custom domain name') },
    },
    async ({ domain }) =>
      runApi(
        () =>
          getApiClient().POST('/api/domains', {
            body: { domain },
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'delete_domain',
    {
      description: 'Delete a Logto custom domain by ID.',
      inputSchema: { id: z.string().describe('Domain ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/domains/{id}', {
            params: { path: { id } },
          }),
        { ok: true, id },
      ),
  );

  server.registerTool(
    'replace_domain_verification_files',
    {
      description: 'Replace verification files for a Logto custom domain.',
      inputSchema: {
        id: z.string().describe('Domain ID'),
        verificationFiles: z
          .record(z.string(), z.unknown())
          .describe('Verification file map'),
      },
    },
    async ({ id, verificationFiles }) =>
      runApi(
        () =>
          getApiClient().PUT('/api/domains/{id}/verification-files', {
            params: { path: { id } },
            body: { verificationFiles } as never,
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'cleanup_domains',
    {
      description: 'Delete stale Logto custom domains by age.',
      inputSchema: {
        staleDays: z.number().int().min(0).describe('Minimum stale age in days'),
      },
    },
    async ({ staleDays }) =>
      runApi(() =>
        getApiClient().POST('/api/domains/cleanup', {
          body: { staleDays },
        }),
      ),
  );

  // Enterprise SSO connectors
  server.registerTool(
    'create_sso_connector',
    {
      description:
        'Create an enterprise SSO connector. Config may contain secrets; values enter model context. Response is redacted.',
      inputSchema: {
        providerName: z.string().describe('SSO provider name'),
        connectorName: z.string().describe('SSO connector display name'),
        config: z.record(z.string(), z.unknown()).optional(),
        domains: z.array(z.string()).optional(),
        branding: branding.optional(),
        syncProfile: z.boolean().optional(),
        enableTokenStorage: z.boolean().optional(),
      },
    },
    async ({ providerName, connectorName, config, domains, branding: brand, syncProfile, enableTokenStorage }) =>
      runApi(
        () =>
          getApiClient().POST('/api/sso-connectors', {
            body: {
              providerName,
              connectorName,
              ...(config === undefined ? {} : { config }),
              ...(domains === undefined ? {} : { domains }),
              ...(brand === undefined ? {} : { branding: brand }),
              ...(syncProfile === undefined ? {} : { syncProfile }),
              ...(enableTokenStorage === undefined ? {} : { enableTokenStorage }),
            } as never,
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'update_sso_connector',
    {
      description:
        'Update an enterprise SSO connector by ID. Config may contain secrets; values enter model context. Response is redacted.',
      inputSchema: {
        id: z.string().describe('SSO connector ID'),
        connectorName: z.string().optional(),
        config: z.record(z.string(), z.unknown()).optional(),
        domains: z.array(z.string()).optional(),
        branding: branding.optional(),
        syncProfile: z.boolean().optional(),
        enableTokenStorage: z.boolean().optional(),
      },
    },
    async ({ id, connectorName, config, domains, branding: brand, syncProfile, enableTokenStorage }) =>
      runApi(
        () =>
          getApiClient().PATCH('/api/sso-connectors/{id}', {
            params: { path: { id } },
            body: {
              ...(connectorName === undefined ? {} : { connectorName }),
              ...(config === undefined ? {} : { config }),
              ...(domains === undefined ? {} : { domains }),
              ...(brand === undefined ? {} : { branding: brand }),
              ...(syncProfile === undefined ? {} : { syncProfile }),
              ...(enableTokenStorage === undefined ? {} : { enableTokenStorage }),
            } as never,
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'delete_sso_connector',
    {
      description: 'Delete an enterprise SSO connector by ID.',
      inputSchema: { id: z.string().describe('SSO connector ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/sso-connectors/{id}', {
            params: { path: { id } },
          }),
        { ok: true, id },
      ),
  );

  // SAML applications
  server.registerTool(
    'create_saml_application',
    {
      description:
        'Create a Logto SAML application. Certificate/key fields enter model context. Response is redacted.',
      inputSchema: {
        name: z.string(),
        description: z.string().nullable().optional(),
        customData: z.record(z.string(), z.unknown()).optional(),
        attributeMapping: z.record(z.string(), z.string()).optional(),
        entityId: z.string().nullable().optional(),
        acsUrl: z.string().nullable().optional(),
        encryption: z.record(z.string(), z.unknown()).nullable().optional(),
        authnRequestConfig: samlAuthnRequestConfig.nullable().optional(),
        nameIdFormat,
      },
    },
    async (args) =>
      runApi(
        () =>
          getApiClient().POST('/api/saml-applications', {
            body: args as never,
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'update_saml_application',
    {
      description:
        'Update a Logto SAML application by ID. Certificate/key fields enter model context. Response is redacted.',
      inputSchema: {
        id: z.string().describe('SAML application ID'),
        name: z.string().optional(),
        description: z.string().nullable().optional(),
        customData: z.record(z.string(), z.unknown()).optional(),
        appLevelAccessControlEnabled: z.boolean().optional(),
        attributeMapping: z.record(z.string(), z.string()).optional(),
        entityId: z.string().nullable().optional(),
        acsUrl: z.string().nullable().optional(),
        encryption: z.record(z.string(), z.unknown()).nullable().optional(),
        authnRequestConfig: samlAuthnRequestConfig.nullable().optional(),
        nameIdFormat: nameIdFormat.optional(),
      },
    },
    async ({ id, ...body }) =>
      runApi(
        () =>
          getApiClient().PATCH('/api/saml-applications/{id}', {
            params: { path: { id } },
            body: body as never,
          }),
        undefined,
        redactSensitive,
      ),
  );

  server.registerTool(
    'delete_saml_application',
    {
      description: 'Delete a Logto SAML application by ID.',
      inputSchema: { id: z.string().describe('SAML application ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/saml-applications/{id}', {
            params: { path: { id } },
          }),
        { ok: true, id },
      ),
  );

  // Custom phrases
  server.registerTool(
    'replace_custom_phrase',
    {
      description: 'Replace the custom phrase translations for a language tag.',
      inputSchema: {
        languageTag: z.string().describe('Language tag (e.g. en, fr, es-ES)'),
        translations: z
          .record(z.string(), z.unknown())
          .describe('Translation object for the language'),
      },
    },
    async ({ languageTag, translations }) =>
      runApi(() =>
        getApiClient().PUT('/api/custom-phrases/{languageTag}', {
          params: { path: { languageTag: languageTag as never } },
          body: translations as never,
        }),
      ),
  );

  server.registerTool(
    'delete_custom_phrase',
    {
      description: 'Delete the custom phrase translations for a language tag.',
      inputSchema: {
        languageTag: z.string().describe('Language tag (e.g. en, fr, es-ES)'),
      },
    },
    async ({ languageTag }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/custom-phrases/{languageTag}', {
            params: { path: { languageTag: languageTag as never } },
          }),
        { ok: true, languageTag },
      ),
  );

  // Sign-in experience
  server.registerTool(
    'update_sign_in_experience',
    {
      description:
        'Patch the Logto sign-in experience configuration. Pass only fields to update.',
      inputSchema: {
        removeUnusedDemoSocialConnector: z.string().optional(),
        settings: z
          .record(z.string(), z.unknown())
          .describe('Sign-in experience fields to update'),
      },
    },
    async ({ removeUnusedDemoSocialConnector, settings }) =>
      runApi(
        () =>
          getApiClient().PATCH('/api/sign-in-exp', {
            params: {
              query: compactQuery({ removeUnusedDemoSocialConnector }) as never,
            },
            body: settings as never,
          }),
        undefined,
        redactSensitive,
      ),
  );

  // Email templates
  server.registerTool(
    'replace_email_templates',
    {
      description: 'Replace one or more Logto email templates.',
      inputSchema: {
        templates: z
          .array(
            z.object({
              languageTag: z.string(),
              templateType: emailTemplateType,
              details: z.object({
                subject: z.string(),
                content: z.string(),
                contentType: z.string().optional(),
                replyTo: z.string().optional(),
                sendFrom: z.string().optional(),
              }),
            }),
          )
          .min(1),
      },
    },
    async ({ templates }) =>
      runApi(() =>
        getApiClient().PUT('/api/email-templates', {
          body: { templates } as never,
        }),
      ),
  );

  server.registerTool(
    'delete_email_templates',
    {
      description:
        'Delete Logto email templates matching a language tag and/or template type filter.',
      inputSchema: z
        .object({
          languageTag: z.string().optional(),
          templateType: emailTemplateType.optional(),
        })
        .refine((data) => data.languageTag !== undefined || data.templateType !== undefined, {
          message: 'languageTag or templateType is required',
        }),
    },
    async ({ languageTag, templateType }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/email-templates', {
            params: {
              query: compactQuery({ languageTag, templateType }) as never,
            },
          }),
        { ok: true },
      ),
  );

  server.registerTool(
    'delete_email_template',
    {
      description: 'Delete a Logto email template by ID.',
      inputSchema: { id: z.string().describe('Email template ID') },
    },
    async ({ id }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/email-templates/{id}', {
            params: { path: { id } },
          }),
        { ok: true, id },
      ),
  );

  server.registerTool(
    'update_email_template_details',
    {
      description: 'Update details of a Logto email template by ID.',
      inputSchema: {
        id: z.string().describe('Email template ID'),
        ...emailTemplateDetails.shape,
      },
    },
    async ({ id, ...details }) =>
      runApi(() =>
        getApiClient().PATCH('/api/email-templates/{id}/details', {
          params: { path: { id } },
          body: details as never,
        }),
      ),
  );

  // JWT customizers
  server.registerTool(
    'upsert_jwt_customizer',
    {
      description:
        'Create or replace a Logto JWT customizer. Environment variable values enter model context; responses blanket-redact them.',
      inputSchema: {
        tokenTypePath: jwtTokenTypePath,
        script: z.string().optional(),
        environmentVariables: z.record(z.string(), z.string()).optional(),
        contextSample: z.record(z.string(), z.unknown()).optional(),
        tokenSample: z.record(z.string(), z.unknown()).optional(),
        blockIssuanceOnError: z.boolean().optional(),
      },
    },
    async ({ tokenTypePath, ...body }) =>
      runApi(
        () =>
          getApiClient().PUT('/api/configs/jwt-customizer/{tokenTypePath}', {
            params: { path: { tokenTypePath } },
            body: body as never,
          }),
        undefined,
        redactJwtCustomizerData,
      ),
  );

  server.registerTool(
    'update_jwt_customizer',
    {
      description:
        'Partially update a Logto JWT customizer. Environment variable values enter model context; responses blanket-redact them.',
      inputSchema: {
        tokenTypePath: jwtTokenTypePath,
        script: z.string().optional(),
        environmentVariables: z.record(z.string(), z.string()).optional(),
        contextSample: z.record(z.string(), z.unknown()).optional(),
        tokenSample: z.record(z.string(), z.unknown()).optional(),
        blockIssuanceOnError: z.boolean().optional(),
      },
    },
    async ({ tokenTypePath, ...body }) =>
      runApi(
        () =>
          getApiClient().PATCH('/api/configs/jwt-customizer/{tokenTypePath}', {
            params: { path: { tokenTypePath } },
            body: body as never,
          }),
        undefined,
        redactJwtCustomizerData,
      ),
  );

  server.registerTool(
    'delete_jwt_customizer',
    {
      description: 'Delete a Logto JWT customizer by token type.',
      inputSchema: { tokenTypePath: jwtTokenTypePath },
    },
    async ({ tokenTypePath }) =>
      runApi(
        () =>
          getApiClient().DELETE('/api/configs/jwt-customizer/{tokenTypePath}', {
            params: { path: { tokenTypePath } },
          }),
        { ok: true, tokenTypePath },
      ),
  );

  // Account center
  server.registerTool(
    'update_account_center',
    {
      description: 'Update Logto account center settings (partial update).',
      inputSchema: {
        enabled: z.boolean().optional(),
        fields: accountCenterFields.optional(),
        webauthnRelatedOrigins: z.array(z.string()).optional(),
        deleteAccountUrl: z.record(z.string(), z.unknown()).nullable().optional(),
        customCss: z.string().nullable().optional(),
        profileFields: z.array(z.object({ name: z.string() })).nullable().optional(),
      },
    },
    async (body) =>
      runApi(
        () =>
          getApiClient().PATCH('/api/account-center', {
            body: body as never,
          }),
        undefined,
        redactSensitive,
      ),
  );

  // OIDC session settings (key rotation and key material stay excluded)
  server.registerTool(
    'update_oidc_session_config',
    {
      description: 'Update the Logto OIDC session configuration.',
      inputSchema: {
        ttl: z.number().int().min(1).describe('Session TTL in seconds'),
      },
    },
    async ({ ttl }) =>
      runApi(
        () =>
          getApiClient().PATCH('/api/configs/oidc/session', {
            body: { ttl } as never,
          }),
        undefined,
        redactSensitive,
      ),
  );
}
