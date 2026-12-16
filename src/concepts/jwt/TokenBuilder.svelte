<script>
  // Real HS256 JWT built and verified in the browser with WebCrypto HMAC-SHA256.
  import { fade } from 'svelte/transition';
  import Figure from '$lib/components/Figure.svelte';
  import Stepper from '$lib/components/Stepper.svelte';
  import { info } from '$lib/info/info.svelte.js';
  import { Steps } from '$lib/steps.svelte.js';
  import { dur } from '$lib/motion.js';

  const LABELS = ['Header', 'Payload', 'Signing input', 'HS256 signature', 'Compact JWT', 'Server verifies'];
  const steps = new Steps(LABELS.length);
  const at = $derived(steps.index);

  let sub = $state('user_42');
  let role = $state('user');
  let secret = $state('super-secret-signing-key');
  let tamper = $state(false);
  let expired = $state(false);
  let wrongKey = $state(false);

  const enc = new TextEncoder();

  function b64urlBytes(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlStr(str) {
    return b64urlBytes(enc.encode(str));
  }

  const now = Math.floor(Date.now() / 1000);
  const headerObj = { alg: 'HS256', typ: 'JWT' };
  const headerJson = JSON.stringify(headerObj);
  const headerB64 = b64urlStr(headerJson);

  const payloadObj = $derived({
    sub: sub || 'user_42',
    role,
    iat: now,
    exp: expired ? now - 60 : now + 900,
  });
  const payloadJson = $derived(JSON.stringify(payloadObj));
  const payloadB64 = $derived(b64urlStr(payloadJson));

  const tamperedObj = $derived({
    ...payloadObj,
    role: payloadObj.role === 'admin' ? 'superadmin' : 'admin',
  });
  const wirePayloadJson = $derived(tamper ? JSON.stringify(tamperedObj) : payloadJson);
  const wirePayloadB64 = $derived(tamper ? b64urlStr(wirePayloadJson) : payloadB64);

  const signingInput = $derived(`${headerB64}.${payloadB64}`);
  const wireSigningInput = $derived(`${headerB64}.${wirePayloadB64}`);

  let result = $state(null); // { sigB64, sigOk, claimsOk, reason }
  let run = 0;

  $effect(() => {
    const args = { secret, signingInput, wireSigningInput, wrongKey, expired };
    const id = ++run;
    (async () => {
      const signKeyBytes = enc.encode(args.secret || ' ');
      const signKey = await crypto.subtle.importKey(
        'raw',
        signKeyBytes,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
      );
      const sigBuf = new Uint8Array(await crypto.subtle.sign('HMAC', signKey, enc.encode(args.signingInput)));
      const sigB64 = b64urlBytes(sigBuf);

      const verifySecret = args.wrongKey ? `${args.secret}-wrong` : args.secret || ' ';
      const verifyKey = await crypto.subtle.importKey(
        'raw',
        enc.encode(verifySecret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['verify'],
      );
      const sigOk = await crypto.subtle.verify('HMAC', verifyKey, sigBuf, enc.encode(args.wireSigningInput));

      let reason = '';
      if (!sigOk) {
        reason = args.wrongKey
          ? 'Signature check failed. The server verified with a different secret, so the HMAC does not match.'
          : 'Signature check failed. The payload bytes were altered after signing, so the recomputed HMAC does not match the third segment.';
      } else if (args.expired) {
        reason = 'Signature is valid, but the exp claim is in the past. The server rejects the token with 401 Unauthorized.';
      }

      if (id === run) {
        result = { sigB64, sigOk, ok: sigOk && !args.expired, reason };
      }
    })();
  });
</script>

<Figure title="Building and verifying a real HS256 JWT">
  {#snippet controls()}
    <Stepper {steps} labels={LABELS} />
  {/snippet}

  <div class="inputs">
    <label class="field">
      <span class="eyebrow">sub (subject)</span>
      <input type="text" bind:value={sub} spellcheck="false" maxlength="32" />
    </label>
    <label class="field">
      <span class="eyebrow">role</span>
      <select bind:value={role}>
        <option value="user">user</option>
        <option value="admin">admin</option>
      </select>
    </label>
    <label class="field wide-field">
      <span class="eyebrow">HMAC secret</span>
      <input type="text" bind:value={secret} spellcheck="false" maxlength="64" />
    </label>
    <div class="buttons">
      <button
        class="btn"
        aria-pressed={tamper}
        onclick={() => (tamper = !tamper)}
        use:info={{ kind: 'Control', title: 'Tamper payload in transit', body: 'Replaces the role claim in the middle segment without re-signing. Anyone can decode and edit Base64URL, but the signature catches it immediately.' }}
      >
        Tamper payload
      </button>
      <button
        class="btn"
        aria-pressed={expired}
        onclick={() => (expired = !expired)}
        use:info={{ kind: 'Control', title: 'Expire token', body: 'Sets exp to 60 seconds in the past. Even with a valid signature, the server must reject expired tokens.' }}
      >
        Expire token
      </button>
      <button
        class="btn"
        aria-pressed={wrongKey}
        onclick={() => (wrongKey = !wrongKey)}
        use:info={{ kind: 'Control', title: 'Wrong server key', body: 'Verifies the token with a different secret than the one that signed it.' }}
      >
        Wrong key
      </button>
    </div>
  </div>

  <ol class="stages">
    <li class:now={at === 0} class:later={at < 0}>
      <div class="stage-head"><span class="n mono">1</span>Header JSON -> Base64URL</div>
      <div class="pair">
        <code
          class="box"
          use:info={{ kind: 'JSON', title: 'JOSE Header', body: 'Metadata describing how the token is signed. alg names the algorithm (HS256 = HMAC with SHA-256); typ is JWT.', fields: [['alg', 'HS256'], ['typ', 'JWT']] }}
        >
          {headerJson}
        </code>
        <span class="arrow-sym mono" aria-hidden="true">-></span>
        <code
          class="box encoded"
          class:accent={at === 0}
          use:info={{ kind: 'Base64URL', title: 'Encoded header', body: 'URL-safe Base64 (uses - and _ instead of + and /, with = padding stripped). Reversible by anyone, not encrypted.' }}
        >
          {headerB64}
        </code>
      </div>
    </li>

    <li class:now={at === 1} class:later={at < 1}>
      <div class="stage-head"><span class="n mono">2</span>Payload claims -> Base64URL (readable by anyone)</div>
      <div class="pair">
        <code
          class="box"
          use:info={{ kind: 'JSON', title: 'JWT Claims Set', body: 'Statements about the user and token lifetime. Base64URL is encoding, not encryption, so never put passwords or secrets here.', fields: [['sub', payloadObj.sub], ['role', payloadObj.role], ['exp', String(payloadObj.exp)]] }}
        >
          {payloadJson}
        </code>
        <span class="arrow-sym mono" aria-hidden="true">-></span>
        <code
          class="box encoded"
          class:accent={at === 1}
          use:info={{ kind: 'Base64URL', title: 'Encoded payload', body: 'Anyone who intercepts this string can run atob() and read every claim. Integrity comes from the signature, not secrecy.' }}
        >
          {payloadB64}
        </code>
      </div>
    </li>

    <li class:now={at === 2} class:later={at < 2}>
      <div class="stage-head"><span class="n mono">3</span>Signing input = base64url(header) + "." + base64url(payload)</div>
      <code
        class="box full"
        class:accent={at === 2}
        use:info={{ kind: 'Input', title: 'JWS Signing Input', body: 'The exact ASCII string fed into the MAC or signature function. Notice it signs the Base64URL text, including the dot, so header and payload boundaries cannot shift.' }}
      >
        {signingInput}
      </code>
    </li>

    <li class:now={at === 3} class:later={at < 3}>
      <div class="stage-head"><span class="n mono">4</span>Signature = Base64URL(HMAC-SHA256(signing input, secret))</div>
      {#if result}
        <code
          class="box full"
          class:accent={at === 3}
          use:info={{ kind: 'Signature', title: 'HMAC-SHA256 tag (32 bytes)', body: 'Computed live in your browser with WebCrypto. Change one character in sub, role or the secret and the entire 43-character Base64URL signature changes.' }}
        >
          {result.sigB64}
        </code>
      {/if}
    </li>

    <li class:now={at === 4} class:later={at < 4}>
      <div class="stage-head"><span class="n mono">5</span>Compact JWS serialization (on the wire)</div>
      {#if result}
        <div class="token mono">
          <span
            class="seg"
            use:info={{ kind: 'Segment 1', title: 'Header', body: 'Decoded: ' + headerJson }}
          >{headerB64}</span><span class="dot" aria-hidden="true">.</span><span
            class="seg"
            class:tampered={tamper}
            use:info={{ kind: 'Segment 2', title: tamper ? 'Payload (tampered!)' : 'Payload', body: 'Decoded on wire: ' + wirePayloadJson, note: tamper ? 'Role was altered in transit without re-signing.' : 'Matches what the auth server signed.' }}
          >{wirePayloadB64}</span><span class="dot" aria-hidden="true">.</span><span
            class="seg sig"
            use:info={{ kind: 'Segment 3', title: 'Signature', body: 'Covers segment 1 + "." + segment 2. Still corresponds to the original payload.' }}
          >{result.sigB64}</span>
        </div>
      {/if}
    </li>

    <li class:now={at === 5} class:later={at < 5}>
      <div class="stage-head"><span class="n mono">6</span>Verification at the API server</div>
      {#if result}
        {#key `${result.ok}-${result.reason}-${sub}-${role}`}
          <div class="verdict" class:fail={!result.ok} in:fade={{ duration: dur(200) }}>
            {#if result.ok}
              Signature verified with WebCrypto HMAC-SHA256 and <code>exp</code> is valid. Trusted claims: <span class="mono">sub="{payloadObj.sub}"</span>, <span class="mono">role="{payloadObj.role}"</span>.
            {:else}
              <span class="x mono" aria-hidden="true">x</span> {result.reason}
            {/if}
          </div>
        {/key}
      {/if}
    </li>
  </ol>
</Figure>

<style>
  .inputs {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--s-3) var(--s-4);
    margin-bottom: var(--s-5);
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 0 1 150px;
  }
  .wide-field {
    flex: 1 1 200px;
  }
  .field input,
  .field select {
    height: 32px;
    padding: 0 10px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--bg);
    color: var(--fg);
    font-family: var(--font-mono);
    font-size: var(--text-xs);
  }
  .field input:focus,
  .field select:focus {
    outline: none;
    border-color: var(--accent-line);
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s-2);
  }
  .stages {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--s-2);
  }
  .stages > li {
    padding: var(--s-3);
    border: 1px solid transparent;
    border-radius: var(--radius);
    transition: opacity var(--dur-ui) var(--ease), border-color var(--dur-ui) var(--ease);
  }
  .stages > li.now {
    border-color: var(--accent-line);
  }
  .stages > li.later {
    opacity: 0.3;
  }
  .stage-head {
    display: flex;
    align-items: baseline;
    gap: var(--s-2);
    margin-bottom: var(--s-2);
    font-weight: 560;
    font-size: var(--text-sm);
  }
  .n {
    display: inline-grid;
    place-items: center;
    width: 18px;
    height: 18px;
    border: 1px solid var(--line-strong);
    border-radius: 50%;
    font-size: 10px;
    color: var(--fg-muted);
    flex: none;
  }
  .now .n {
    border-color: var(--accent);
    color: var(--accent);
  }
  .pair {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s-2);
  }
  .arrow-sym {
    font-size: var(--text-xs);
    color: var(--fg-subtle);
  }
  .box {
    display: inline-block;
    padding: 6px 10px;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    background: var(--surface);
    font-size: var(--text-xs);
    color: var(--fg);
    overflow-wrap: anywhere;
    max-width: 100%;
  }
  .box.full {
    display: block;
  }
  .box.accent {
    border-color: var(--accent-line);
    background: var(--accent-soft);
    color: var(--accent);
  }
  .token {
    padding: 10px 12px;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-sm);
    background: var(--surface);
    font-size: var(--text-xs);
    line-height: 1.7;
    overflow-wrap: anywhere;
  }
  .seg {
    padding: 1px 2px;
    border-radius: 3px;
  }
  .seg.sig {
    color: var(--accent);
    background: var(--accent-soft);
  }
  .seg.tampered {
    text-decoration: line-through;
    border-bottom: 1px dashed var(--fg);
  }
  .dot {
    font-weight: 700;
    color: var(--fg-subtle);
    padding: 0 2px;
  }
  .verdict {
    padding: var(--s-2) var(--s-3);
    border-left: 2px solid var(--accent);
    background: var(--surface);
    color: var(--fg-muted);
    font-size: var(--text-sm);
    overflow-wrap: anywhere;
  }
  .verdict.fail {
    border-left-color: var(--fg);
    color: var(--fg);
  }
  .x {
    font-weight: 700;
    margin-right: 4px;
  }
</style>
