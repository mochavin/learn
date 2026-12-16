// Content for the hero JWT authentication flow: one entry per step.
// Kept apart from the component so the copy is easy to review and edit.

export const STEPS = [
  {
    id: 'start',
    label: 'Keys in place',
    narration:
      'The client is not logged in yet. The auth server holds the private signing key (or shared secret). The API server already has the matching verification key, fetched once from the auth server\'s JWKS endpoint and cached.',
    fields: [
      ['auth server', 'holds signing key', 'Private key (RS256/ES256) or shared HMAC secret (HS256). Only the issuer needs this to mint tokens.'],
      ['api server', 'holds verify key', 'Public key from /.well-known/jwks.json (or the shared secret for HS256). Lets the API verify tokens locally without calling the auth server.'],
    ],
  },
  {
    id: 'login',
    label: 'POST /login',
    from: 'client',
    to: 'auth',
    token: false,
    narration:
      'The client sends credentials (a password, passkey assertion or OAuth authorization code) to the auth server over HTTPS. TLS protects the credentials in transit.',
    fields: [
      ['endpoint', 'POST /login', 'Handled by the identity provider or auth service, not the downstream API.'],
      ['credentials', 'email + password', 'Verified once against the user database. After this, the API will rely on the signed token instead of re-checking credentials.'],
    ],
  },
  {
    id: 'sign',
    label: 'Sign the JWT',
    from: null,
    to: null,
    actor: 'auth',
    narration:
      'The auth server checks the credentials, builds a JSON header and payload with claims about the user, Base64URL-encodes both, and signs `header.payload` with its private key.',
    fields: [
      ['header', '{"alg":"ES256","typ":"JWT","kid":"k1"}', 'Names the signing algorithm and the key ID (kid) so verifiers know which public key to pick.'],
      ['sub', '"user_42"', 'Subject: the unique identifier of the authenticated user.'],
      ['iss / aud', 'auth.example / api.example', 'Issuer and audience. Bind the token to who minted it and which API is meant to accept it.'],
      ['exp', 'now + 15m', 'Expiration timestamp (Unix seconds). Kept short because a signed JWT cannot easily be recalled once issued.'],
      ['signature', 'ES256(header.payload, privKey)', 'Cryptographic proof that the auth server wrote these exact bytes. Changing one character invalidates it.'],
    ],
  },
  {
    id: 'issue',
    label: 'Return JWT',
    from: 'auth',
    to: 'client',
    token: true,
    narration:
      'The auth server sends the compact three-part string back to the client. Anyone who holds this string can read the Base64URL payload, so sensitive secrets never belong inside a JWT.',
    fields: [
      ['token format', 'header.payload.signature', 'Three Base64URL-encoded segments joined by dots. Safe to send in an HTTP header without escaping.'],
      ['storage', 'memory or HttpOnly cookie', 'Browser apps prefer an HttpOnly, Secure cookie (or in-memory storage) over localStorage so XSS scripts cannot steal the token.'],
    ],
  },
  {
    id: 'request',
    label: 'API request',
    from: 'client',
    to: 'api',
    token: true,
    narration:
      'When the client calls a protected endpoint, it attaches the JWT in the `Authorization` header using the `Bearer` scheme. The token travels on every request.',
    fields: [
      ['request', 'GET /orders', 'Any protected API call across any microservice that trusts the issuer.'],
      ['Authorization', 'Bearer eyJhbGci...SflKxw', 'The standard HTTP header for bearer tokens (RFC 6750). Whoever bears the token is granted its claims.'],
    ],
  },
  {
    id: 'verify',
    label: 'Verify locally',
    from: null,
    to: null,
    actor: 'api',
    narration:
      'The API server splits the token on its two dots, checks the signature using its cached public key, and validates the claims (`exp`, `iss`, `aud`, `alg`). No database query and no call to the auth server.',
    fields: [
      ['1. algorithm', 'alg === "ES256"', 'Pinned by server config, never blindly trusted from the token header. Blocks the alg=none and key-confusion attacks.'],
      ['2. signature', 'verify(header.payload, sig, pubKey)', 'Recomputes or verifies the signature over the exact raw header.payload bytes. Fails if even one bit changed.'],
      ['3. claims', 'exp > now, iss, aud match', 'Checks that the token has not expired, came from the expected issuer, and was minted for this API.'],
    ],
  },
  {
    id: 'response',
    label: '200 OK',
    from: 'api',
    to: 'client',
    token: false,
    narration:
      'All checks pass. The API reads `sub` and `scope` straight from the verified payload and returns the protected data. Because verification is pure math, any number of API instances can verify tokens independently.',
    fields: [
      ['status', '200 OK', 'Served without hitting a session store or waiting on the auth server.'],
      ['identity', 'sub = "user_42"', 'Trusted because the signature covers the payload.'],
    ],
  },
];

export const KEYS = [
  {
    side: 'auth',
    step: 0,
    row: 0,
    label: 'signing key',
    info: {
      kind: 'Key',
      title: 'Signing key (private)',
      body: 'Held only by the auth server. Used to sign `base64url(header) + "." + base64url(payload)`. If leaked, an attacker can forge any user identity.',
    },
  },
  {
    side: 'api',
    step: 0,
    row: 0,
    label: 'verify key',
    info: {
      kind: 'Key',
      title: 'Verification key (public)',
      body: 'Cached by the API server from the auth server\'s JWKS endpoint. It can verify signatures, never create them.',
    },
  },
  {
    side: 'client',
    step: 3,
    row: 3,
    label: 'jwt',
    info: {
      kind: 'Token',
      title: 'Signed JWT',
      body: 'A self-contained bearer token (`header.payload.signature`). The client stores it and presents it on each API request until `exp` passes.',
    },
  },
];
