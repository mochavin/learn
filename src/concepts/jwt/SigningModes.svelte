<script>
  // Compare symmetric (HS256) vs asymmetric (RS256/ES256 + JWKS) signing.
  import Figure from '$lib/components/Figure.svelte';
  import { Diagram, Node, Arrow } from '$lib/diagram';

  let mode = $state('asymmetric'); // 'symmetric' | 'asymmetric'
  let w = $state(0);
  const compact = $derived(w < 540);

  const L = $derived.by(() => {
    const pad = compact ? 10 : 28;
    const boxW = compact ? Math.max(96, Math.floor((w - pad * 2 - 44) / 2)) : 180;
    const leftX = pad;
    const rightX = w - pad - boxW;
    return {
      boxW,
      leftX,
      rightX,
      height: mode === 'asymmetric' ? 236 : 196,
    };
  });
</script>

<Figure title="Symmetric (HS256) vs asymmetric (RS256 / ES256) signing">
  {#snippet controls()}
    <div class="tabs" role="group" aria-label="Signing mode">
      <button
        class="btn"
        aria-pressed={mode === 'symmetric'}
        onclick={() => (mode = 'symmetric')}
      >
        Symmetric (HS256)
      </button>
      <button
        class="btn"
        aria-pressed={mode === 'asymmetric'}
        onclick={() => (mode = 'asymmetric')}
      >
        Asymmetric (ES256 / RS256)
      </button>
    </div>
  {/snippet}

  <Diagram
    bind:width={w}
    height={L.height}
    label={mode === 'symmetric'
      ? 'Symmetric HS256 diagram where Auth server and all API services share the same secret key'
      : 'Asymmetric ES256 diagram where Auth server keeps the private key and API services verify with the public key from JWKS'}
  >
    {#snippet children()}
      {#if mode === 'symmetric'}
        <Node
          x={L.leftX}
          y={74}
          w={L.boxW}
          h={48}
          label="Auth server"
          sub="shared secret K"
          tone="accent"
          info={{ kind: 'Issuer', title: 'Auth server (HS256)', body: 'Signs tokens with HMAC-SHA256 using the shared secret K.' }}
        />
        <Node
          x={L.rightX}
          y={28}
          w={L.boxW}
          h={48}
          label="Orders API"
          sub="same secret K"
          tone="default"
          info={{ kind: 'Verifier', title: 'Orders API (holds K)', body: 'Verifies tokens using the exact same secret K. Because K can both verify and sign, if Orders API is compromised an attacker can forge tokens for any service.' }}
        />
        <Node
          x={L.rightX}
          y={120}
          w={L.boxW}
          h={48}
          label="Billing API"
          sub="same secret K"
          tone="default"
          info={{ kind: 'Verifier', title: 'Billing API (holds K)', body: 'Also needs a copy of K. Rotating K requires updating the auth server and every verifier in lockstep.' }}
        />

        <Arrow
          x1={L.leftX + L.boxW + 4}
          y1={88}
          x2={L.rightX - 4}
          y2={56}
          label={compact ? 'K' : 'shared secret K'}
          tone="accent"
          dashed
          info={{ kind: 'Key distribution', title: 'Shared secret', body: 'Every service that verifies HS256 tokens must possess the signing secret. Best kept to a single monolith or tightly trusted internal boundary.' }}
        />
        <Arrow
          x1={L.leftX + L.boxW + 4}
          y1={108}
          x2={L.rightX - 4}
          y2={140}
          label={compact ? 'K' : 'shared secret K'}
          tone="accent"
          dashed
          info={{ kind: 'Key distribution', title: 'Same secret everywhere', body: 'No separation between who can issue tokens and who can verify them.' }}
        />
      {:else}
        <Node
          x={L.leftX}
          y={28}
          w={L.boxW}
          h={48}
          label="Auth server"
          sub="private key (signs)"
          tone="accent"
          info={{ kind: 'Issuer', title: 'Auth server (private key)', body: 'Only the auth server holds the private key. Nobody else can mint valid tokens.' }}
        />
        <Node
          x={L.leftX}
          y={144}
          w={L.boxW}
          h={48}
          label={compact ? 'JWKS' : '/.well-known/jwks.json'}
          sub="public keys (kid)"
          tone="default"
          mono={!compact}
          info={{ kind: 'Endpoint', title: 'JWKS (JSON Web Key Set)', body: 'Public endpoint listing active public keys indexed by kid (key ID). APIs cache it and refresh when they see a new kid during key rotation.' }}
        />
        <Node
          x={L.rightX}
          y={28}
          w={L.boxW}
          h={48}
          label="Orders API"
          sub="public key (verifies)"
          tone="default"
          info={{ kind: 'Verifier', title: 'Orders API (public key)', body: 'Can verify signatures using the public key, but cannot forge tokens. Compromising Orders API does not let an attacker impersonate users to Billing API.' }}
        />
        <Node
          x={L.rightX}
          y={144}
          w={L.boxW}
          h={48}
          label="Billing API"
          sub="public key (verifies)"
          tone="default"
          info={{ kind: 'Verifier', title: 'Billing API (public key)', body: 'Independently fetches and caches the public key from JWKS. Zero shared secrets to coordinate.' }}
        />

        <Arrow
          x1={L.leftX + L.boxW / 2}
          y1={78}
          x2={L.leftX + L.boxW / 2}
          y2={140}
          label="publishes"
          tone="default"
          info={{ kind: 'Publication', title: 'Publish public key', body: 'The auth server publishes only the public half of its key pair. During rotation it lists both the old and new public keys until old tokens expire.' }}
        />
        <Arrow
          x1={L.leftX + L.boxW + 4}
          y1={158}
          x2={L.rightX - 4}
          y2={64}
          label={compact ? 'pub' : 'public key'}
          tone="accent"
          dashed
          info={{ kind: 'Fetch & cache', title: 'Public key to Orders API', body: 'Fetched over HTTPS and cached in memory. Matched via the kid header in incoming JWTs.' }}
        />
        <Arrow
          x1={L.leftX + L.boxW + 4}
          y1={168}
          x2={L.rightX - 4}
          y2={168}
          label={compact ? 'pub' : 'public key'}
          tone="accent"
          dashed
          info={{ kind: 'Fetch & cache', title: 'Public key to Billing API', body: 'Any third-party or internal service can verify tokens without ever touching a secret.' }}
        />
      {/if}
    {/snippet}
  </Diagram>

  {#snippet footer()}
    <p class="note">
      {#if mode === 'symmetric'}
        With <code>HS256</code>, signing and verification use the exact same secret. It is fast and simple inside one service, but every verifier can also forge tokens.
      {:else}
        With <code>ES256</code> or <code>RS256</code>, only the auth server can sign. Any API service can verify locally with the public key from <code>/.well-known/jwks.json</code>, and key rotation is zero-downtime via <code>kid</code>.
      {/if}
    </p>
  {/snippet}
</Figure>

<style>
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s-2);
  }
  .note {
    margin: 0;
    padding-top: var(--s-3);
    border-top: 1px solid var(--line);
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
</style>
