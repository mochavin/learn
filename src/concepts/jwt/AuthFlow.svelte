<script>
  // Hero illustration: the full JWT authentication flow across Client,
  // Auth server and API server. Everything derives from steps.index.
  import { fade } from 'svelte/transition';
  import Figure from '$lib/components/Figure.svelte';
  import Stepper from '$lib/components/Stepper.svelte';
  import { Diagram, Lifeline, Arrow, Packet, Glyph } from '$lib/diagram';
  import { info } from '$lib/info/info.svelte.js';
  import { Steps } from '$lib/steps.svelte.js';
  import { enter, dur } from '$lib/motion.js';
  import { STEPS, KEYS } from './flow-data.js';

  const steps = new Steps(STEPS.length);
  const step = $derived(STEPS[steps.index]);

  let w = $state(0);
  const compact = $derived(w < 540);
  const L = $derived.by(() => {
    const headW = compact ? 74 : 112;
    const pad = compact ? 42 : 76;
    const clientX = pad;
    const apiX = w - pad;
    const authX = Math.round((clientX + apiX) / 2);
    const rowH = compact ? 42 : 44;
    const rowStart = 44 + 26;
    return {
      headW,
      clientX,
      authX,
      apiX,
      rowH,
      rowStart,
      height: rowStart + 6 * rowH + 18,
    };
  });

  const xOf = (who) => (who === 'client' ? L.clientX : who === 'auth' ? L.authX : L.apiX);
  const rowY = (r) => L.rowStart + r * L.rowH + L.rowH / 2;

  const messages = [
    { i: 1, row: 1, from: 'client', to: 'auth', label: 'POST /login', short: '/login', token: false },
    { i: 3, row: 2, from: 'auth', to: 'client', label: '200 + JWT', short: 'JWT', token: true },
    { i: 4, row: 3, from: 'client', to: 'api', label: 'GET /orders (Bearer JWT)', short: 'Bearer JWT', token: true },
    { i: 6, row: 5, from: 'api', to: 'client', label: '200 OK (orders)', short: '200 OK', token: false },
  ];

  function geom(m) {
    const y = rowY(m.row);
    const a = xOf(m.from);
    const b = xOf(m.to);
    const dir = b > a ? 1 : -1;
    return { x1: a + dir * 2, x2: b - dir * 2, y };
  }

  const arrowInfo = (m) => {
    const s = STEPS[m.i];
    return {
      kind: m.token ? 'Carries JWT' : 'HTTPS message',
      title: s.label,
      body: s.narration.split(/(?<=\.)\s/)[0],
      note: m.token
        ? 'The token is Base64URL-encoded, not encrypted. TLS protects it on the wire.'
        : 'Protected in transit by TLS.',
    };
  };

  const dirLabel = (s) => {
    if (s.from && s.to) {
      const names = { client: 'Client', auth: 'Auth server', api: 'API server' };
      return `${names[s.from]} to ${names[s.to]}`;
    }
    return 'Local computation';
  };
  const wireLabel = (s) => (s.from ? (s.token ? 'Carries JWT' : 'No JWT yet') : 'Nothing on the wire');
</script>

<Figure title="JWT authentication, step by step">
  {#snippet controls()}
    <Stepper {steps} labels={STEPS.map((s) => s.label)} />
  {/snippet}

  <div class="flow">
    <div class="drawing">
      <Diagram bind:width={w} height={L.height} label="Sequence diagram of JWT issuance by an auth server and stateless verification by an API server">
        {#snippet children()}
          <Lifeline
            x={L.clientX}
            w={L.headW}
            length={L.height - 44}
            label="Client"
            sub={compact ? '' : 'browser / app'}
            tone={step.from === 'client' || step.to === 'client' ? 'accent' : 'default'}
            info={{ kind: 'Participant', title: 'Client', body: 'A browser, mobile app or service. Logs in once, stores the JWT and sends it in the Authorization header on each API call.' }}
          />
          <Lifeline
            x={L.authX}
            w={L.headW}
            length={L.height - 44}
            label={compact ? 'Auth' : 'Auth server'}
            sub={compact ? '' : 'issuer'}
            tone={step.from === 'auth' || step.to === 'auth' || step.actor === 'auth' ? 'accent' : 'default'}
            info={{ kind: 'Participant', title: 'Auth server (issuer)', body: 'Verifies user credentials and signs JWTs with its private key. Never needs to be contacted during ordinary API requests.' }}
          />
          <Lifeline
            x={L.apiX}
            w={L.headW}
            length={L.height - 44}
            label={compact ? 'API' : 'API server'}
            sub={compact ? '' : 'verifier'}
            tone={step.from === 'api' || step.to === 'api' || step.actor === 'api' ? 'accent' : 'default'}
            info={{ kind: 'Participant', title: 'API server (resource server)', body: 'Verifies incoming JWTs locally using the issuer\'s public key. No session table or round trip to the auth server.' }}
          />

          <!-- Key badges along lifelines -->
          {#each KEYS as k}
            {#if steps.index >= k.step}
              {@const cx = xOf(k.side)}
              {@const cy = rowY(k.row)}
              {@const active = steps.index === k.step}
              <g class="badge" class:accent={active} use:info={k.info} in:fade={enter(0)}>
                {#if compact}
                  <circle class="frame" cx={cx} cy={cy} r="11" />
                  <Glyph name={k.side === 'client' ? 'cert' : 'key'} x={cx} y={cy} size={12} tone={active ? 'accent' : 'default'} />
                {:else}
                  {@const bw = k.side === 'client' ? 58 : 96}
                  <rect class="frame" x={cx - bw / 2} y={cy - 12} width={bw} height="24" rx="12" />
                  <Glyph name={k.side === 'client' ? 'cert' : 'key'} x={cx - bw / 2 + 15} y={cy} size={12} tone={active ? 'accent' : 'default'} />
                  <text class="ink" x={cx - bw / 2 + 28} y={cy + 4}>{k.label}</text>
                {/if}
              </g>
            {/if}
          {/each}

          <!-- Messages -->
          {#each messages as m (m.i)}
            {#if steps.index >= m.i}
              {@const g = geom(m)}
              {@const current = steps.index === m.i}
              <Arrow
                x1={g.x1}
                y1={g.y}
                x2={g.x2}
                y2={g.y}
                label={compact ? m.short : m.label}
                tone={current ? 'accent' : 'default'}
                draw
                info={arrowInfo(m)}
              />
              {#if current}
                {#key steps.version}
                  <Packet x1={g.x1} y1={g.y} x2={g.x2} y2={g.y} locked={m.token} />
                {/key}
              {/if}
            {/if}
          {/each}

          <!-- Local action: Auth server signs JWT -->
          {#if steps.index >= 2}
            {@const active = steps.index === 2}
            {@const cy = rowY(1.55)}
            {@const bw = compact ? 74 : 114}
            <g
              class="action"
              class:accent={active}
              use:info={{ kind: 'Local step', title: 'Sign header.payload', body: 'Auth server encodes the JSON header and payload to Base64URL and signs them with its private key.' }}
              in:fade={enter(0)}
            >
              <rect class="frame" x={L.authX - bw / 2} y={cy - 12} width={bw} height="24" rx="6" />
              <Glyph name="key" x={L.authX - bw / 2 + 14} y={cy} size={12} tone={active ? 'accent' : 'default'} />
              <text class="ink" x={L.authX - bw / 2 + 26} y={cy + 4}>{compact ? 'Sign' : 'Sign JWT'}</text>
            </g>
          {/if}

          <!-- Local action: API server verifies JWT statelessly -->
          {#if steps.index >= 5}
            {@const active = steps.index === 5}
            {@const cy = rowY(4)}
            {@const bw = compact ? 78 : 124}
            <g
              class="action"
              class:accent={active}
              use:info={{ kind: 'Stateless check', title: 'Verify signature & claims', body: 'API checks the signature against its cached public key and validates exp, iss and aud. No database lookup.' }}
              in:fade={enter(0)}
            >
              <rect class="frame" x={L.apiX - bw / 2} y={cy - 12} width={bw} height="24" rx="6" />
              <Glyph name="check" x={L.apiX - bw / 2 + 14} y={cy} size={12} tone={active ? 'accent' : 'default'} />
              <text class="ink" x={L.apiX - bw / 2 + 26} y={cy + 4}>{compact ? 'Verify' : 'Verify locally'}</text>
            </g>
          {/if}
        {/snippet}
      </Diagram>
    </div>

    <div class="inspector" aria-live="polite">
      {#key steps.index}
        <div in:fade={{ duration: dur(220) }}>
          <div class="eyebrow">{dirLabel(step)} · {wireLabel(step)}</div>
          <h4>{step.label}</h4>
          <p class="narration">{step.narration}</p>
          {#if step.fields.length}
            <ul class="fields">
              {#each step.fields as [k, v, d]}
                <li use:info={{ kind: step.from ? 'Field' : 'Detail', title: k, body: d, fields: [['value', v]] }}>
                  <span class="k mono">{k}</span>
                  <span class="v mono">{v}</span>
                </li>
              {/each}
            </ul>
          {/if}
        </div>
      {/key}
    </div>
  </div>

  {#snippet footer()}
    <div class="legend">
      <span use:info={{ kind: 'Legend', title: 'Key', body: 'Signing key on the auth server (private) and verification key on the API server (public or shared).' }}>
        <svg width="14" height="14" aria-hidden="true" viewBox="-7 -7 14 14"><Glyph name="key" x={0} y={0} size={13} /></svg>
        signing / verify key
      </span>
      <span use:info={{ kind: 'Legend', title: 'Signed token', body: 'A compact header.payload.signature string carried by the client and sent in the Authorization header.' }}>
        <svg width="14" height="14" aria-hidden="true" viewBox="-7 -7 14 14"><Glyph name="cert" x={0} y={0} size={13} /></svg>
        JWT held by client
      </span>
      <span use:info={{ kind: 'Legend', title: 'Local verification', body: 'Verified with math alone using the cached key. No call to the auth server or session database.' }}>
        <svg width="14" height="14" aria-hidden="true" viewBox="-7 -7 14 14"><Glyph name="check" x={0} y={0} size={12} /></svg>
        stateless verification
      </span>
    </div>
  {/snippet}
</Figure>

<style>
  .flow {
    display: grid;
    gap: var(--s-5);
    container-type: inline-size;
  }
  .drawing {
    min-width: 0;
  }
  @media (min-width: 1120px) {
    .flow {
      grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
      align-items: start;
    }
    .inspector {
      position: sticky;
      top: 80px;
    }
  }
  .badge .frame,
  .action .frame {
    fill: var(--surface-raised);
    stroke: var(--line-strong);
    stroke-width: 1.25;
  }
  :global([data-theme='dark']) .badge .frame,
  :global([data-theme='dark']) .action .frame {
    fill: var(--surface);
  }
  .badge.accent .frame,
  .action.accent .frame {
    stroke: var(--accent);
    fill: var(--accent-soft);
  }
  .badge text,
  .action text {
    font-size: 12px;
    font-weight: 550;
  }
  .badge.accent text,
  .action.accent text {
    fill: var(--accent);
  }

  .inspector {
    min-height: 200px;
  }
  .inspector h4 {
    margin: var(--s-1) 0 var(--s-2);
    font-size: var(--text-lg);
    font-weight: 620;
    letter-spacing: -0.01em;
  }
  .narration {
    margin: 0 0 var(--s-4);
    color: var(--fg-muted);
    font-size: var(--text-sm);
    line-height: 1.6;
  }
  .fields {
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: 1px solid var(--line);
  }
  .fields li {
    display: grid;
    grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
    gap: var(--s-3);
    padding: 7px 6px;
    border-bottom: 1px solid var(--line);
    font-size: var(--text-xs);
    border-radius: 0;
  }
  .fields .k {
    font-weight: 550;
    overflow-wrap: anywhere;
  }
  .fields .v {
    color: var(--fg-muted);
    overflow-wrap: anywhere;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s-2) var(--s-5);
    padding-top: var(--s-3);
    border-top: 1px solid var(--line);
    font-size: var(--text-xs);
    color: var(--fg-muted);
  }
  .legend span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 4px;
  }
  .legend svg {
    overflow: visible;
  }
</style>
