# Auth0 setup for MiniAI MCP

This is the concrete identity-provider setup for the MiniAI MCP endpoint. It requires an Auth0 account/tenant owned by the MiniAI operator; the repository integration cannot create that tenant or accept the account's terms on the user's behalf.

## 1. Create an Auth0 API

1. Open Auth0 Dashboard → Applications → APIs → Create API.
2. Name: `MiniAI MCP`.
3. Identifier (this becomes the exact audience): use `https://miniai-eta.vercel.app/api/mcp`.
4. Choose RS256 signing.
5. In the API Permissions tab, add the permission/scope `mini.use`.
6. In the API settings, enable RBAC and "Add Permissions in the Access Token" if those options are available.
7. Configure the API's default permissions for third-party applications so dynamically registered MCP clients can receive `mini.use`. Auth0 DCR clients are separate third-party applications and otherwise may receive no API grants.

## 2. Enable ChatGPT-compatible OAuth client discovery

**Important:** the SPA client ID `EXq4H1yh3f815R3POiePKIdUVjtfDSBW` and its website callback URL are not automatically the OAuth client for ChatGPT/Claude. An MCP client uses its own registered client identity (typically Auth0 DCR, with a `tpc_` client ID). Do not add the MiniAI website URL as the MCP client's callback unless the MCP client explicitly gives you that exact redirect URI. The website's Allowed Callback/Logout/Web Origin settings are for the MiniAI browser app, not for the MCP client's redirect.

1. In Auth0 Dashboard, open Tenant Settings → Advanced.
2. Enable Dynamic Client Registration (DCR) if the client will register dynamically. In Auth0's DCR flow, the client supplies its own exact `redirect_uris`; Auth0 returns a separate third-party client ID. Alternatively configure a client-ID metadata document (CIMD) flow if the MCP client and tenant support it.
3. Enable the Resource Parameter Compatibility Profile if the ChatGPT authorization request sends the MCP `resource` parameter and Auth0 otherwise ignores it.
4. Ensure authorization-code with PKCE (S256) and refresh tokens are supported. If your tenant/API requires offline access, configure refresh/offline access so the MCP client can renew the connection after token expiry.
5. If the chosen Auth0 setup requires explicit callback URLs, add the exact redirect URI shown by ChatGPT when configuring the connection. Do not guess a callback URL.

Auth0 tenant and API settings vary; verify the discovery metadata before connecting. The issuer in access tokens must exactly match the issuer URL returned by Auth0 discovery.

## 3. Configure Vercel environment variables

The code now has public defaults for this tenant's issuer, JWKS URL, audience, and required scope, so these variables are not required just to initialize the MCP endpoint. The defaults are:

- `MCP_OAUTH_ISSUER`: `https://dev-57nq45ta3robs33n.us.auth0.com/`
- `MCP_OAUTH_JWKS_URL`: `https://dev-57nq45ta3robs33n.us.auth0.com/.well-known/jwks.json`
- `MCP_OAUTH_AUDIENCE`: `https://miniai-eta.vercel.app/api/mcp`
- `MCP_OAUTH_REQUIRED_SCOPE`: `mini.use`
- `MCP_RESOURCE_URL`: `https://miniai-eta.vercel.app/api/mcp`
- `MCP_RESOURCE_METADATA_URL`: `https://miniai-eta.vercel.app/.well-known/oauth-protected-resource`

The first two values follow Auth0's standard issuer/JWKS URL format, but the discovery document remains the source of truth: `https://dev-57nq45ta3robs33n.us.auth0.com/.well-known/openid-configuration`. Set environment variables only if the discovery document or your Auth0 API uses different values. Keep provider API keys server-side.

Important: the Auth0 API itself must still exist with identifier `https://miniai-eta.vercel.app/api/mcp` and permission `mini.use`, and the tenant must allow a compatible MCP OAuth client-registration flow (DCR or CIMD). These are Auth0 dashboard settings; code defaults cannot create them automatically.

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
- OAuth issuer, audience, JWKS, refresh behavior, and the ChatGPT connection cannot be validated until the Vercel variables are set and a real MCP client completes the OAuth flow.
- The MiniAI site's SPA callback URL is not a substitute for the callback URI supplied by ChatGPT or Claude.
- ChatGPT's current documentation says full custom MCP connections are available on Business and Enterprise/Edu workspaces; Pro has read/fetch permissions, and the Free plan may not offer this connection flow. Confirm the current account UI before expecting installation.
