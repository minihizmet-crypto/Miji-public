# Auth0 setup for MiniAI MCP

This is the concrete identity-provider setup for the MiniAI MCP endpoint. It requires an Auth0 account/tenant owned by the MiniAI operator; the repository integration cannot create that tenant or accept the account's terms on the user's behalf.

## 1. Create an Auth0 API

1. Open Auth0 Dashboard → Applications → APIs → Create API.
2. Name: `MiniAI MCP`.
3. Identifier (this becomes the exact audience): use `https://miniai-eta.vercel.app/api/mcp`.
4. Choose RS256 signing.
5. In the API Permissions tab, add the permission/scope `mini.use`.
6. Enable the API's access-token permissions for the user/application used by the MCP connection.

## 2. Enable ChatGPT-compatible OAuth client discovery

1. In Auth0 Dashboard, open Tenant Settings → Advanced.
2. Enable Dynamic Client Registration if using DCR, or configure the Auth0 MCP/CIMD support documented by Auth0 for the tenant.
3. Enable the Resource Parameter Compatibility Profile if the ChatGPT authorization request sends the MCP `resource` parameter and Auth0 otherwise ignores it.
4. Ensure authorization-code with PKCE (S256) and refresh tokens are supported. Configure refresh/offline access so ChatGPT can renew the connection after token expiry.
5. If the chosen Auth0 setup requires explicit callback URLs, add the exact redirect URI shown by ChatGPT when configuring the connection. Do not guess a callback URL.

Auth0 tenant and API settings vary; verify the discovery metadata before connecting. The issuer in access tokens must exactly match the issuer URL returned by Auth0 discovery.

## 3. Configure Vercel environment variables

In Vercel → project `miniai` → Settings → Environment Variables, first add these to **Preview only**:

- `MCP_OAUTH_ISSUER`: the exact `issuer` value from `https://YOUR_AUTH0_DOMAIN/.well-known/openid-configuration` (including its trailing slash if present).
- `MCP_OAUTH_JWKS_URL`: the `jwks_uri` from that same discovery document.
- `MCP_OAUTH_AUDIENCE`: exactly `https://miniai-eta.vercel.app/api/mcp` if that is the API identifier you created.
- `MCP_OAUTH_REQUIRED_SCOPE`: `mini.use`.
- `MCP_RESOURCE_URL`: `https://miniai-eta.vercel.app/api/mcp`.
- `MCP_RESOURCE_METADATA_URL`: `https://miniai-eta.vercel.app/.well-known/oauth-protected-resource`.

Replace `YOUR_AUTH0_DOMAIN` with the actual tenant domain. Do not use these literal placeholder values as production settings. Keep provider API keys server-side. After Preview tests pass, mirror the correct values into Production and redeploy.

## 4. Validate discovery before connecting ChatGPT

Check the Auth0 discovery document and verify:
- `issuer` matches `MCP_OAUTH_ISSUER` exactly.
- `jwks_uri` matches `MCP_OAUTH_JWKS_URL`.
- `code_challenge_methods_supported` contains `S256`.
- the server supports a client registration method compatible with the ChatGPT UI (CIMD or DCR).
- refresh-token / offline-access capability is available if required by the tenant configuration.
- access tokens are RS256 JWTs with `iss`, `aud`, `exp`, `sub`, and the `mini.use` scope.

Auth0's MCP integration documentation:
- https://auth0.com/blog/auth0-auth-for-mcp-servers-generally-available/
- https://auth0.com/docs/get-started/applications/dynamic-client-registration
- https://support.auth0.com/center/s/article/mcp-audience-error-with-auth0

## 5. Connect from ChatGPT web

This is available only if the account/workspace permits custom MCP connections.

1. Open ChatGPT on the web, then Plugins → plus → Add custom MCP server.
2. Name it `MiniAI`.
3. Server URL: `https://miniai-eta.vercel.app/api/mcp`.
4. Choose OAuth and follow the authorization prompt.
5. Scan tools and test `mini_status`, then `mini_chat` with a harmless prompt.
6. Check Vercel logs and the model provider's usage page.

## Current limitations

- The current MCP tools are read-only relative to the MiniAI infrastructure. `mini_chat` generates a model response and may consume provider quota.
- No shell execution, arbitrary browsing, file edits, GitHub writes, or deployments are exposed.
- OAuth issuer, audience, JWKS, refresh behavior, and the ChatGPT connection cannot be validated until an operator creates/configures the Auth0 tenant and sets the Vercel variables.
- ChatGPT's current documentation says full custom MCP connections are available on Business and Enterprise/Edu workspaces; Pro has read/fetch permissions, and the Free plan may not offer this connection flow. Confirm the current account UI before expecting installation.
