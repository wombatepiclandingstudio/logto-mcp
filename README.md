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
      "args": ["-y", "@kdunin/logto-mcp@3.0.0"],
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

## Security

- Use a dedicated Logto M2M application. Rotate its secret after setup or exposure.
- Use HTTPS-only endpoints; Logto config rejects `http://` and invalid URLs before API calls.
- Keep `LOGTO_TOOL_ALLOWLIST` explicit. The default exposes read-only tools only.
  Writes require tool names or `*`.
- The allowlist limits exposed MCP tools, not the Logto token scope. The M2M role
  still has `all`.
- `create_user` accepts no password. Users are created without a password; set
  one through the Logto invite or password-reset flow.
- Restrict MCP tools in the client too. OpenCode rules are ordered, last match
  wins, and use `<server>_<tool>`. Example for server name `logto`:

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
    { "action": "logto_list_resource_scopes", "resource": "*", "effect": "allow" }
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
| `list_applications` / `get_application` / `create_application` / `update_application` / `delete_application` | Applications (`update_application` also sets refresh/ID token settings) |
| `list_organizations` / `get_organization` / `create_organization` / `update_organization` / `delete_organization` | Organizations |
| `list_organization_members` / `add_organization_members` / `remove_organization_member` | Organization members |
| `list_roles` / `get_role` / `create_role` / `update_role` / `delete_role` | Roles |
| `list_user_roles` / `assign_user_roles` | User ↔ role assignment |
| `list_resources` / `get_resource` / `create_resource` / `update_resource` / `delete_resource` | API resources |
| `list_resource_scopes` / `create_resource_scope` / `delete_resource_scope` | API resource permissions |
| `assign_role_scopes` | Role ↔ permission assignment |

## Development

```bash
npm run build   # compile TypeScript to build/
npm test        # build and run security tests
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
