# Logto MCP Server

A [Model Context Protocol](https://modelcontextprotocol.io/) server that exposes the [Logto Management API](https://docs.logto.io/integrate-logto/interact-with-management-api) to MCP clients (Cursor, Claude Desktop, etc.).

Built with:

- [`@modelcontextprotocol/sdk`](https://modelcontextprotocol.io/docs/develop/build-server#typescript) (stdio transport)
- [`@logto/api`](https://www.npmjs.com/package/@logto/api) Management SDK

## Prerequisites

1. A Logto instance (self-hosted OSS or Cloud)
2. A dedicated **Machine-to-machine** application in Console → Applications
3. An M2M role that includes **Logto Management API** permissions (`all`)

The Management API scope is broad (`all`). Restrict which tools are exposed with
`LOGTO_TOOL_ALLOWLIST` and client permissions. Rotate the M2M application secret
after setup or exposure.

See [Interact with Management API](https://docs.logto.io/integrate-logto/interact-with-management-api) for details.

## Setup

```bash
npm ci --ignore-scripts
npm run build
npm test
```

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `LOGTO_APP_ID` / `LOGTO_CLIENT_ID` | Yes | M2M application ID |
| `LOGTO_APP_SECRET` / `LOGTO_CLIENT_SECRET` | Yes | M2M application secret |
| `LOGTO_ENDPOINT` / `LOGTO_BASE_URL` | OSS | Self-hosted Logto base URL. Must use `https://`. |
| `LOGTO_TENANT_ID` | Cloud | Cloud tenant ID (OSS defaults to `default`) |
| `LOGTO_API_INDICATOR` | No | OSS default: `https://default.logto.app/api`. Must use `https://` when set. |
| `LOGTO_TOOL_ALLOWLIST` | No | Comma-separated tool names. Unset exposes read-only tools only. Set `*` to enable all tools. |

Endpoints without `https://` and invalid URLs are rejected when Logto config
loads. Copy `.env.example` as a reference. For MCP clients, pass variables in
the `env` block (below).

### Self-hosted / OSS

```env
LOGTO_ENDPOINT=https://your.logto.endpoint
LOGTO_APP_ID=...
LOGTO_APP_SECRET=...
# Optional: LOGTO_TENANT_ID=default
# Optional: LOGTO_API_INDICATOR=https://default.logto.app/api
# Optional: comma-separated tools, or * for all tools (default: read-only)
# LOGTO_TOOL_ALLOWLIST=logto_health,list_users,get_user
```

### Logto Cloud

```env
LOGTO_TENANT_ID=your-tenant-id
LOGTO_APP_ID=...
LOGTO_APP_SECRET=...
```

## Cursor / Claude Desktop / MetaMCP config

Local build:

```json
{
  "mcpServers": {
    "logto": {
      "command": "node",
      "args": ["C:/path/to/logto-mcp/build/index.js"],
      "env": {
        "LOGTO_ENDPOINT": "https://your.logto.endpoint",
        "LOGTO_APP_ID": "your-m2m-app-id",
        "LOGTO_APP_SECRET": "your-m2m-app-secret"
      }
    }
  }
}
```

From a reviewed local clone (recommended):

```bash
git clone https://github.com/KDunin/logto-mcp.git
cd logto-mcp
git checkout <reviewed-commit-sha>
npm ci --ignore-scripts
npm run build
```

Use the local build configuration above with the absolute path to
`build/index.js`. Do not use `npx -y github:KDunin/logto-mcp`: it pulls HEAD and
runs the package `prepare` script.

From GitHub Packages (after a release is published):

```bash
# once in ~/.npmrc (needs a PAT with read:packages)
echo "@kdunin:registry=https://npm.pkg.github.com" >> ~/.npmrc
echo "//npm.pkg.github.com/:_authToken=YOUR_GH_PAT" >> ~/.npmrc
```

```json
{
  "mcpServers": {
    "logto": {
      "command": "npx",
      "args": ["-y", "@kdunin/logto-mcp@3.1.0"],
      "env": {
        "LOGTO_ENDPOINT": "https://your.logto.endpoint",
        "LOGTO_APP_ID": "your-m2m-app-id",
        "LOGTO_APP_SECRET": "your-m2m-app-secret"
      }
    }
  }
}
```

Use an absolute path to `build/index.js` for local runs. Pin an exact package
version and verify the release artifact before use. After changing env or
rebuilding, restart the MCP client.

## Operational hardening checklist

1. Create a Logto M2M application used only by this server. Do not reuse an application that serves users or other integrations.
2. Rotate the M2M secret after initial setup, and immediately if it was shared, logged, or committed. Keep secrets in your MCP client's `env` block or secret manager, never in the repository.
3. Run `npm run check:config` to verify Logto configuration and see the effective allowlist. Export the same variables in the shell that runs the script; it reads `process.env` only and prints no secrets. Unknown allowlist names fail the check.
4. Leave `LOGTO_TOOL_ALLOWLIST` unset for read-only access. For writes, list only required tool names instead of using `*`. Prefer explicit names and client-side `ask` rules for deletes and privilege assignments.
5. Restrict tools in the MCP client as well as the server. See the permission example under [Security](#security).
6. Rebuild and restart the MCP client after changing environment variables or allowlist entries.

## Security

- Use a dedicated Logto M2M application. Rotate its secret after setup or exposure.
- Use HTTPS-only endpoints; Logto config rejects `http://` and invalid URLs before API calls.
- Keep `LOGTO_TOOL_ALLOWLIST` explicit. The default exposes read-only tools only.
  Writes require tool names or `*`.
- The allowlist limits exposed MCP tools, not the Logto token scope. The M2M role
  still has `all`.
- `create_user` accepts no password. Users are created without a password; set
  one through the Logto invite or password-reset flow.
- Configuration inspection tools redact secret-like fields (secrets, passwords,
  private/signing keys, credentials, and token fields) before returning data.
- Write tools that accept secret-bearing input (connector and SSO config, hook
  headers, SAML keys, JWT customizer environment variables) pass those values
  through model context. Responses from those tools are redacted, but treat
  write-capable MCP sessions as sensitive.
- Secret-bearing or auth-internal endpoints are intentionally excluded: personal
  access tokens, application/SAML/SSO secrets and signing keys, OIDC key
  rotation, verification codes, one-time tokens, and password updates.
- Restrict MCP tools in the client too. OpenCode rules are ordered, last match
  wins, and use `<server>_<tool>`. The example below allows a representative
  read-only subset; add a rule for every tool from the table you want exposed:

```json
{
  "permissions": [
    { "action": "logto_*", "resource": "*", "effect": "deny" },
    { "action": "logto_logto_health", "resource": "*", "effect": "allow" },
    { "action": "logto_list_users", "resource": "*", "effect": "allow" },
    { "action": "logto_get_user", "resource": "*", "effect": "allow" },
    { "action": "logto_list_applications", "resource": "*", "effect": "allow" },
    { "action": "logto_get_application", "resource": "*", "effect": "allow" },
    { "action": "logto_list_organizations", "resource": "*", "effect": "allow" },
    { "action": "logto_get_organization", "resource": "*", "effect": "allow" },
    { "action": "logto_list_organization_members", "resource": "*", "effect": "allow" },
    { "action": "logto_list_roles", "resource": "*", "effect": "allow" },
    { "action": "logto_get_role", "resource": "*", "effect": "allow" },
    { "action": "logto_list_user_roles", "resource": "*", "effect": "allow" },
    { "action": "logto_list_resources", "resource": "*", "effect": "allow" },
    { "action": "logto_get_resource", "resource": "*", "effect": "allow" },
    { "action": "logto_list_resource_scopes", "resource": "*", "effect": "allow" },
    { "action": "logto_list_logs", "resource": "*", "effect": "allow" },
    { "action": "logto_get_log", "resource": "*", "effect": "allow" },
    { "action": "logto_get_dashboard_stats", "resource": "*", "effect": "allow" },
    { "action": "logto_list_user_identities", "resource": "*", "effect": "allow" },
    { "action": "logto_list_user_sessions", "resource": "*", "effect": "allow" },
    { "action": "logto_list_user_grants", "resource": "*", "effect": "allow" },
    { "action": "logto_list_connectors", "resource": "*", "effect": "allow" },
    { "action": "logto_get_sign_in_experience", "resource": "*", "effect": "allow" }
  ]
}
```

Add a specific `allow` or `ask` rule after the broad deny only for write tools
you need. For deletes and privilege assignments, prefer `ask`.

## Tools

By default only read-only tools are registered. Set `LOGTO_TOOL_ALLOWLIST` to
specific tool names to enable writes, or `*` to enable every tool.

| Tool | Description |
|------|-------------|
| `logto_health` | Verify M2M credentials |
| `list_users` / `get_user` / `create_user` / `update_user` / `delete_user` | Users |
| `list_user_identities` / `get_user_identity` / `add_user_identity` / `update_user_identity` / `delete_user_identity` | User social identities |
| `get_user_custom_data` / `update_user_custom_data` | User custom data |
| `list_user_sessions` / `get_user_session` / `delete_user_session` | User sessions |
| `list_user_grants` / `delete_user_grant` | User grants |
| `list_user_mfa_verifications` / `delete_user_mfa_verification` | User MFA verifications |
| `list_user_organizations` / `user_has_password` | User organizations and password presence |
| `list_applications` / `get_application` / `create_application` / `update_application` / `delete_application` | Applications (`update_application` also sets refresh/ID token settings) |
| `list_application_roles` / `assign_application_roles` / `replace_application_roles` / `remove_application_role` | Application role assignments |
| `update_application_custom_data` / `list_application_organizations` | Application custom data and organizations |
| `list_organizations` / `get_organization` / `create_organization` / `update_organization` / `delete_organization` | Organizations |
| `list_organization_members` / `add_organization_members` / `remove_organization_member` | Organization members |
| `list_organization_roles` / `get_organization_role` / `create_organization_role` / `update_organization_role` / `delete_organization_role` | Organization roles |
| `list_organization_scopes` / `get_organization_scope` / `create_organization_scope` / `update_organization_scope` / `delete_organization_scope` | Organization scopes |
| `list_organization_role_scopes` / `assign_organization_role_scopes` / `remove_organization_role_scope` | Organization role ↔ scope assignments |
| `list_organization_role_resource_scopes` / `assign_organization_role_resource_scopes` / `remove_organization_role_resource_scope` | Organization role ↔ API scope assignments |
| `list_organization_user_roles` / `assign_organization_user_roles` / `remove_organization_user_role` / `list_organization_user_scopes` | Organization member roles and derived scopes |
| `list_organization_invitations` / `get_organization_invitation` / `create_organization_invitation` / `delete_organization_invitation` / `update_organization_invitation_status` / `send_organization_invitation_message` | Organization invitations |
| `list_organization_jit_email_domains` / `add_organization_jit_email_domain` / `remove_organization_jit_email_domain` | Organization JIT email domains |
| `list_organization_jit_roles` / `add_organization_jit_roles` / `remove_organization_jit_role` | Organization JIT roles |
| `list_organization_jit_sso_connectors` / `add_organization_jit_sso_connectors` / `remove_organization_jit_sso_connector` | Organization JIT SSO connectors |
| `list_organization_applications` / `add_organization_applications` / `remove_organization_application` | Organization applications |
| `list_organization_application_roles` / `assign_organization_application_roles` / `remove_organization_application_role` | Organization application roles |
| `list_roles` / `get_role` / `create_role` / `update_role` / `delete_role` | Roles |
| `list_user_roles` / `assign_user_roles` / `remove_user_role` | User ↔ role assignment |
| `list_role_users` / `assign_role_users` / `remove_role_user` | Role users |
| `list_role_applications` / `assign_role_applications` / `remove_role_application` | Role applications |
| `list_role_scopes` / `assign_role_scopes` / `remove_role_scope` | Role ↔ permission assignment |
| `list_resources` / `get_resource` / `create_resource` / `update_resource` / `delete_resource` | API resources |
| `set_default_resource` | Default API resource flag |
| `list_resource_scopes` / `create_resource_scope` / `update_resource_scope` / `delete_resource_scope` | API resource permissions |
| `list_logs` / `get_log` / `get_dashboard_stats` | Audit logs and dashboard stats |
| `list_connector_factories` / `get_connector_factory` / `list_connectors` / `get_connector` | Connector inspection (secrets redacted) |
| `list_hooks` / `get_hook` / `list_hook_recent_logs` | Hook inspection (secrets redacted) |
| `list_domains` / `get_domain` | Custom domain inspection |
| `list_sso_connector_providers` / `list_sso_connectors` / `get_sso_connector` | Enterprise SSO connector inspection (secrets redacted) |
| `get_saml_application` | SAML application inspection (secrets redacted) |
| `list_custom_phrases` / `get_custom_phrase` | Custom phrases |
| `list_custom_profile_fields` / `get_custom_profile_field` | Custom profile fields |
| `list_email_templates` / `get_email_template` | Email templates |
| `get_sign_in_experience` / `get_account_center` / `get_captcha_provider` / `get_oidc_session_config` | Sign-in, account center, captcha, and OIDC session config (secrets redacted) |
| `list_jwt_customizers` / `get_jwt_customizer` | JWT customizers |
| `create_connector` / `update_connector` / `delete_connector` | Connector writes (config values enter model context; responses redacted) |
| `create_hook` / `update_hook` / `delete_hook` | Webhook writes (headers enter model context; responses redacted) |
| `create_domain` / `delete_domain` / `replace_domain_verification_files` / `cleanup_domains` | Custom domain writes |
| `create_sso_connector` / `update_sso_connector` / `delete_sso_connector` | Enterprise SSO connector writes (responses redacted) |
| `create_saml_application` / `update_saml_application` / `delete_saml_application` | SAML application writes (responses redacted) |
| `replace_custom_phrase` / `delete_custom_phrase` | Custom phrase writes |
| `update_sign_in_experience` | Patch sign-in experience settings |
| `replace_email_templates` / `delete_email_templates` / `delete_email_template` / `update_email_template_details` | Email template writes |
| `upsert_jwt_customizer` / `update_jwt_customizer` / `delete_jwt_customizer` | JWT customizer writes (responses redact environment variables) |
| `update_account_center` | Patch account center settings |
| `update_oidc_session_config` | Update OIDC session TTL (key rotation excluded) |

## Development

```bash
npm run build   # compile TypeScript to build/
npm test        # build and run security tests
npm run check:config  # validate env and print safe allowlist summary
npm start       # run stdio server (expects MCP client on stdin)
npm run dev     # tsc --watch
```

Logging goes to **stderr** only so stdout stays reserved for MCP JSON-RPC.

## Releasing

Releases are automated by [`.github/workflows/release.yml`](.github/workflows/release.yml) when you push a version tag.

1. Bump `version` in `package.json` (must match the tag without the `v` prefix).
2. Commit, then tag and push:

```bash
git tag v1.0.1
git push origin v1.0.1
```

The workflow will:

- Build the package
- Create a GitHub Release with notes and the `.tgz` artifact
- Attest the `.tgz` build provenance
- Publish to **GitHub Packages** as `@kdunin/logto-mcp` (stable tags only; uses `GITHUB_TOKEN`, no npmjs login)

The workflow pins actions to commit SHAs. Verify the release artifact with
`gh attestation verify kdunin-logto-mcp-*.tgz --repo KDunin/logto-mcp`.

`ENEEDAUTH` against `registry.npmjs.org` means you were targeting the public npm registry. This project publishes to `https://npm.pkg.github.com` instead.

Prerelease tags like `v1.0.1-beta.1` create a GitHub prerelease and skip package publish.

## License

MIT
