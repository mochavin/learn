<script>
  // Side-by-side comparison of stateful sessions vs stateless JWTs,
  // toggling between a normal API request and revoking a user session.
  import Figure from '$lib/components/Figure.svelte';
  import { info } from '$lib/info/info.svelte.js';

  let scenario = $state('request'); // 'request' | 'revoke'
</script>

<Figure title="Stateful session cookies vs stateless JWTs">
  {#snippet controls()}
    <div class="tabs" role="group" aria-label="Scenario">
      <button
        class="btn"
        aria-pressed={scenario === 'request'}
        onclick={() => (scenario = 'request')}
      >
        On every API request
      </button>
      <button
        class="btn"
        aria-pressed={scenario === 'revoke'}
        onclick={() => (scenario = 'revoke')}
      >
        On logout or ban
      </button>
    </div>
  {/snippet}

  <div class="grid">
    <section class="card">
      <div class="eyebrow">Opaque session ID</div>
      <h4>Server-side session</h4>
      {#if scenario === 'request'}
        <ol class="steps">
          <li use:info={{ kind: 'Step 1', title: 'Send random session ID', body: 'The browser sends a short, meaningless random ID in a Cookie header. It carries no user data.' }}>
            Client sends <code class="mono">sid=9f3c...7a1e</code>
          </li>
          <li class="focus" use:info={{ kind: 'Step 2', title: 'Session store lookup', body: 'The API queries Redis or a database on every request to turn the opaque ID into user data.' }}>
            API queries session store (Redis / DB)
          </li>
          <li use:info={{ kind: 'Step 3', title: 'Respond', body: 'If the row exists and has not expired, the request proceeds.' }}>
            Store returns user record -> <code class="mono">200 OK</code>
          </li>
        </ol>
        <p class="summary">Small cookie, instant control, but every API request depends on a shared store.</p>
      {:else}
        <ol class="steps">
          <li class="focus" use:info={{ kind: 'Revoke', title: 'Delete one row', body: 'Removing the session ID from Redis or the database invalidates it across all servers immediately.' }}>
            Server deletes <code class="mono">sid=9f3c...7a1e</code> from store
          </li>
          <li use:info={{ kind: 'Next request', title: 'Immediate 401', body: 'The very next request with that cookie misses the store and is rejected.' }}>
            Next request fails immediately -> <code class="mono">401</code>
          </li>
        </ol>
        <p class="summary">Revocation is trivial and immediate.</p>
      {/if}
    </section>

    <section class="card">
      <div class="eyebrow">Self-contained token</div>
      <h4>Stateless JWT</h4>
      {#if scenario === 'request'}
        <ol class="steps">
          <li use:info={{ kind: 'Step 1', title: 'Send full signed token', body: 'The token carries the claims inside it, so it is larger than a session ID (typically 200 to 800 bytes).' }}>
            Client sends <code class="mono">Bearer header.payload.sig</code>
          </li>
          <li class="focus" use:info={{ kind: 'Step 2', title: 'Verify with math alone', body: 'The API checks the signature with its cached public key and validates exp. Zero network hops to a database.' }}>
            API verifies signature locally (no DB)
          </li>
          <li use:info={{ kind: 'Step 3', title: 'Respond', body: 'Claims are trusted directly from the payload.' }}>
            Reads <code class="mono">sub</code> from payload -> <code class="mono">200 OK</code>
          </li>
        </ol>
        <p class="summary">Scales horizontally across independent services with zero store lookups.</p>
      {:else}
        <ol class="steps">
          <li class="warn" use:info={{ kind: 'Trade-off', title: 'Still cryptographically valid', body: 'Because the API does not check a database, an already-issued JWT keeps working until its exp timestamp passes.' }}>
            <span class="mono">x</span> Token remains valid until <code class="mono">exp</code> passes
          </li>
          <li use:info={{ kind: 'Mitigation', title: 'Short exp + refresh token', body: 'In practice, access JWTs live 5 to 15 minutes and are paired with a stateful refresh token stored in a database that can be revoked.' }}>
            Fix: short <code class="mono">exp</code> (5-15 min) + revocable refresh token
          </li>
        </ol>
        <p class="summary">If you add a JWT denylist checked on every request, you have rebuilt a session store.</p>
      {/if}
    </section>
  </div>
</Figure>

<style>
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s-2);
  }
  .grid {
    display: grid;
    gap: var(--s-4);
  }
  @media (min-width: 680px) {
    .grid {
      grid-template-columns: 1fr 1fr;
    }
  }
  .card {
    padding: var(--s-4);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .card h4 {
    margin: var(--s-1) 0 var(--s-3);
    font-size: var(--text-md);
    font-weight: 620;
  }
  .steps {
    list-style: none;
    margin: 0 0 var(--s-3);
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--s-2);
  }
  .steps li {
    padding: var(--s-2) var(--s-3);
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    background: var(--surface-raised);
    font-size: var(--text-xs);
    color: var(--fg);
  }
  :global([data-theme='dark']) .steps li {
    background: var(--bg);
  }
  .steps li.focus {
    border-color: var(--accent-line);
    background: var(--accent-soft);
    color: var(--accent);
  }
  .steps li.warn {
    border-left: 2px solid var(--fg);
  }
  .summary {
    margin: 0;
    font-size: var(--text-xs);
    color: var(--fg-muted);
    line-height: 1.5;
  }
</style>
