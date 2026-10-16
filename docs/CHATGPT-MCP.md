# MiniAI ↔ ChatGPT MCP (OAuth)

This branch adds a small, OAuth-protected MCP endpoint to the existing Vercel app. It does not change the MiniAI web UI or the existing chat API.

## Tools in this first version

- `mini_status`: reports service health and whether provider keys are configured. It never returns key values.
- `mini_chat`: sends a text prompt to the same primary/fallback provider family used by MiniAI's default chat profile. Calls may consume the configured provider quota.

There is deliberately no shell, arbitrary URL fetch, file-write, Git write, or deployment tool in this first version. Those should only be added after the OAuth flow and per-user authorization have been verified.

## Auth0 setup note

The Auth0 SPA application used by the MiniAI website is separate from the OAuth client used by ChatGPT/Claude. MCP clients must register using a supported mechanism such as Auth0 Dynamic Client Registration (DCR) or Client ID Metadata Documents (CIMD). Do not use the website origin as the MCP callback unless the MCP client explicitly supplies that exact redirect URI. For DCR, configure default API permissions so third-party clients can receive the `mini.use` scope, and enable Auth0's Resource Parameter Compatibility Profile when required for the MCP `resource` parameter.

## Required Vercel environment variables

Set these in the `miniai` Vercel project for Preview first, then Production after testing:

- `MCP_OAUTH_ISSUER`: exact HTTPS issuer URL from the OAuth authorization server. It must match the `iss` claim in access tokens.
- `MCP_OAUTH_JWKS_URL`: HTTPS JSON Web Key Set URL for the issuer.
- `MCP_OAUTH_AUDIENCE`: exact audience/resource identifier that the authorization server places in access tokens.
- `MCP_OAUTH_REQUIRED_SCOPE`: scope required for both tools; default is `mini.use`.
- `MCP_RESOURCE_URL`: optional canonical MCP resource URL; default `https://miniai-eta.vercel.app/api/mcp`.
- `MCP_RESOURCE_METADATA_URL`: optional URL of the protected-resource metadata document; default `https://miniai-eta.vercel.app/.well-known/oauth-protected-resource`.

Existing `POLARGRID_API_KEY` and/or `HCN_SEC_API_KEY` environment variables are reused by `mini_chat`. Do not put provider keys in frontend variables or commit them to Git.

### OAuth provider requirements

The authorization server must support an OAuth flow compatible with ChatGPT custom MCP connections, expose authorization-server metadata, support authorization-code + PKCE (S256), support Client ID Metadata Documents (CIMD) or Dynamic Client Registration (DCR), echo the requested `resource` value into the access token audience, and issue RS256-signed JWT access tokens with:

- `iss` matching `MCP_OAUTH_ISSUER`
- `aud` containing `MCP_OAUTH_AUDIENCE`
- `exp` and `sub`
- the configured scope (default `mini.use`) in `scope` or `scp`

The provider's JWKS URL must contain the corresponding public signing key. Opaque tokens, HS256 tokens, and providers that do not issue the required audience/scope are not supported by this initial verifier. OpenAI recommends using an established identity provider rather than implementing an authorization server from scratch. Auth0 has an official MCP authorization guide: https://github.com/auth0-lab/auth0-mcp-server. Follow the provider-specific setup instructions and allowlist the exact ChatGPT redirect URI shown in ChatGPT when creating the connection.

This repository does not currently contain an OAuth authorization server. The environment variables above configure MiniAI as the OAuth-protected **resource server**; they do not create the authorization server for you. Do not attempt the ChatGPT connection until an OAuth provider is selected and configured.

## Endpoints

- MCP: `POST https://miniai-eta.vercel.app/api/mcp`
- OAuth protected-resource metadata: `GET https://miniai-eta.vercel.app/.well-known/oauth-protected-resource`

The metadata endpoint returns HTTP 503 until the OAuth variables are configured. The MCP endpoint also fails closed with HTTP 503 until configured. Once configured, unauthenticated POST requests receive a real HTTP 401 `WWW-Authenticate` challenge pointing to the protected-resource metadata endpoint, which lets compatible MCP clients start OAuth discovery. Invalid/expired tokens receive HTTP 401; tokens missing the required scope receive HTTP 403.

## Connect in ChatGPT

1. Use ChatGPT on the web. Custom MCP connections are not available in the ChatGPT mobile app.
2. Open the custom MCP server / app creation flow available to your plan and workspace.
3. Use the MCP endpoint above and select OAuth.
4. Complete the provider authorization, scan tools, and test `mini_status` first.
5. Test `mini_chat` with a harmless prompt and check the provider's quota dashboard.
6. Only after that should additional tools be considered.

## Plan availability

OpenAI's current docs state that custom MCP apps with full write/modify support are available on ChatGPT Business and Enterprise/Edu. Pro users can connect custom MCP servers with read/fetch permissions. Feature availability and UI vary by plan/workspace; this repository cannot enable account permissions.

## Security notes

- Only RS256 JWTs with a matching issuer, audience, expiry, subject, and scope are accepted.
- Tool calls are rate-limited to 10 per minute per authenticated subject per serverless instance.
- Prompts are capped at 8,000 characters; request bodies are capped at 16 KiB.
- Provider errors and credentials are not returned to ChatGPT.
- Vercel serverless in-memory rate limiting is per instance, not a global quota. Configure provider-side spend/rate limits too.
- The endpoint does not expose shell commands, local Termux, arbitrary web browsing, file modification, or Git writes.
- Run the OAuth provider's own security review and test with a non-production/Preview deployment before enabling Production.
