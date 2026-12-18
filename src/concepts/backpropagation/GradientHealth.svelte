<script>
  import Figure from '$lib/components/Figure.svelte';
  import Formula from '$lib/components/Formula.svelte';
  import { info } from '$lib/info/info.svelte.js';

  const LAYERS = 8;

  const PRESETS = [
    {
      id: 'healthy',
      label: 'Healthy ReLU',
      activation: 'relu',
      scale: 1.0,
      deadAt: null,
      summary:
        'Open ReLU has local derivative 1.0. With balanced weights (scale 1.0), the gradient passes cleanly all the way from Layer 8 back to Layer 1.',
    },
    {
      id: 'vanishing',
      label: 'Vanishing (Sigmoid)',
      activation: 'sigmoid',
      scale: 1.0,
      deadAt: null,
      summary:
        'Sigmoid has a maximum derivative of 0.25 (at z = 0). Multiplying by <= 0.25 at every layer shrinks the gradient exponentially: early layers barely move.',
    },
    {
      id: 'exploding',
      label: 'Exploding (w = 1.6)',
      activation: 'relu',
      scale: 1.6,
      deadAt: null,
      summary:
        'When the average layer factor exceeds 1, repeated multiplication grows exponentially. Large gradients cause huge weight steps, oscillating loss and NaN overflow.',
    },
    {
      id: 'dead',
      label: 'Dead ReLU (L5)',
      activation: 'relu',
      scale: 1.0,
      deadAt: 5,
      summary:
        'If a ReLU neuron receives z <= 0, its local derivative is 0. Multiplying by 0 zeroes out the gradient for that neuron and blocks every earlier layer on that path.',
    },
  ];

  let activation = $state('sigmoid');
  let scale = $state(1.0);
  let deadAt = $state(null);
  let activePreset = $state('vanishing');

  function applyPreset(p) {
    activePreset = p.id;
    activation = p.activation;
    scale = p.scale;
    deadAt = p.deadAt;
  }

  function onSliderInput(e) {
    scale = parseFloat(e.currentTarget.value);
    activePreset = '';
  }

  // Compute backward chain from Layer 8 (closest to Loss) down to Layer 1 (closest to input).
  const rows = $derived.by(() => {
    const actDeriv = activation === 'sigmoid' ? 0.25 : 1.0;
    const list = new Array(LAYERS);
    let grad = 1.0;
    for (let layer = LAYERS; layer >= 1; layer--) {
      const isDead = deadAt !== null && layer === deadAt;
      const localDeriv = isDead ? 0 : actDeriv;
      const factor = scale * localDeriv;
      grad = grad * factor;
      list[layer - 1] = {
        layer,
        localDeriv,
        factor,
        grad,
        isDead,
        blocked: grad === 0,
        vanished: grad > 0 && grad < 0.01,
        exploded: grad > 5.0,
      };
    }
    return list;
  });

  const statusText = $derived.by(() => {
    const first = rows[0];
    if (first.blocked) return 'Blocked: gradient hits 0 at Layer ' + deadAt + ' and never reaches Layers 1 to ' + (deadAt - 1) + '.';
    if (first.vanished) return 'Vanishing: Layer 1 receives ' + fmtGrad(first.grad) + ' of the loss gradient, so early layers stop learning.';
    if (first.exploded) return 'Exploding: Layer 1 receives ' + fmtGrad(first.grad) + 'x the loss gradient, risking unstable updates or NaN.';
    return 'Healthy: gradients stay near order 1 across all 8 layers, so early and late layers learn at similar speeds.';
  });

  function fmtGrad(v) {
    if (v === 0) return '0.000';
    if (v < 0.001) return v.toExponential(1);
    if (v >= 100) return v.toFixed(0);
    if (v >= 10) return v.toFixed(1);
    return v.toFixed(3);
  }

  function barWidth(v) {
    if (v <= 0) return 0;
    // Map [0..1] linearly to [0..60%], and values > 1 up to 100% smoothly so exploding is unmistakable.
    if (v <= 1) return Math.max(1.5, v * 60);
    return Math.min(100, 60 + Math.log10(v) * 24);
  }

  function layerInfo(r) {
    const hops = LAYERS - r.layer + 1;
    return {
      kind: `Layer ${r.layer} of ${LAYERS}`,
      title: `Gradient |dL/dz_${r.layer}| = ${fmtGrad(r.grad)}`,
      body: r.isDead
        ? 'This ReLU neuron had `z <= 0` during the forward pass, so its local derivative is `0`. Any upstream gradient multiplied by `0` becomes `0`.'
        : r.blocked
          ? `Blocked downstream by the dead ReLU at Layer ${deadAt}. No error signal reaches this layer on this path.`
          : `Reached after ${hops} backward multiplication${hops > 1 ? 's' : ''} from the loss. Each layer multiplies the running gradient by \`|w * f'(z)| = ${r.factor.toFixed(2)}\`.`,
      fields: [
        ['weight scale |w|', scale.toFixed(1)],
        ["activation f'(z)", r.localDeriv.toFixed(2)],
        ['layer factor', r.factor.toFixed(2)],
        ['cumulative |dL/dz|', fmtGrad(r.grad)],
      ],
    };
  }
</script>

<Figure
  title="Gradient magnitude across an 8-layer network"
  caption="Backpropagation multiplies local derivatives across every layer. Values slightly below 1 decay exponentially toward 0; values slightly above 1 explode."
>
  {#snippet controls()}
    <div class="controls-wrap">
      <div class="presets" role="group" aria-label="Gradient scenarios">
        {#each PRESETS as p}
          <button class="btn" class:active={activePreset === p.id} onclick={() => applyPreset(p)}>
            {p.label}
          </button>
        {/each}
      </div>

      <label class="slider-row">
        <span class="mono">Weight scale |w| = {scale.toFixed(1)}</span>
        <input type="range" min="0.4" max="1.8" step="0.1" value={scale} oninput={onSliderInput} />
      </label>
    </div>
  {/snippet}

  <div class="sim">
    <div class="chain-eq">
      <Formula tex={String.raw`\left|\frac{\partial L}{\partial z_1}\right| = \left|\frac{\partial L}{\partial z_8}\right| \prod_{k=1}^{8} \left|w_k \, f'(z_k)\right|`} />
    </div>

    <div class="direction-note mono">
      <span>Input (Layer 1)</span>
      <span>&lt;-- backward chain multiplication --</span>
      <span>Loss (Layer 8)</span>
    </div>

    <div class="bars">
      {#each rows as r}
        <div class="row" class:problem={r.blocked || r.vanished || r.exploded} use:info={layerInfo(r)}>
          <div class="layer-col mono">L{r.layer}</div>
          <div class="factor-col mono">x{r.factor.toFixed(2)}</div>
          <div class="track">
            <div class="ref-line" title="1.0 reference"></div>
            {#if r.blocked}
              <div class="dead-tag mono">x blocked (0)</div>
            {:else}
              <div
                class="fill"
                class:accent={!r.vanished && !r.exploded}
                class:exploded={r.exploded}
                style:width="{barWidth(r.grad)}%"
              ></div>
            {/if}
          </div>
          <div class="val-col mono" class:strike={r.blocked}>{fmtGrad(r.grad)}</div>
        </div>
      {/each}
    </div>

    <div class="status" class:alert={rows[0].blocked || rows[0].vanished || rows[0].exploded} aria-live="polite">
      {statusText}
    </div>
  </div>
</Figure>

<style>
  .controls-wrap {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--s-3);
  }
  .presets {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s-1);
  }
  .btn {
    font-size: var(--text-xs);
  }
  .btn.active {
    border-color: var(--accent-line);
    background: var(--accent-soft);
    color: var(--accent);
  }
  .slider-row {
    display: flex;
    align-items: center;
    gap: var(--s-2);
    font-size: var(--text-xs);
    color: var(--fg-muted);
  }
  .slider-row input {
    accent-color: var(--accent);
    width: 110px;
  }
  .sim {
    display: flex;
    flex-direction: column;
    gap: var(--s-3);
  }
  .chain-eq {
    padding: var(--s-2) var(--s-3);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    overflow-x: auto;
  }
  .direction-note {
    display: flex;
    justify-content: space-between;
    gap: var(--s-2);
    font-size: 11px;
    color: var(--fg-subtle);
    flex-wrap: wrap;
  }
  .bars {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .row {
    display: grid;
    grid-template-columns: 32px 48px 1fr 62px;
    align-items: center;
    gap: var(--s-2);
    padding: 4px 6px;
    border-radius: var(--radius-sm);
    border: 1px solid transparent;
  }
  .row:hover {
    border-color: var(--accent-line);
    background: var(--accent-soft);
  }
  .layer-col {
    font-size: var(--text-xs);
    font-weight: 600;
    color: var(--fg);
  }
  .factor-col {
    font-size: 11px;
    color: var(--fg-subtle);
  }
  .track {
    position: relative;
    height: 18px;
    border-radius: var(--radius-sm);
    background: var(--surface);
    border: 1px solid var(--line);
    overflow: hidden;
    display: flex;
    align-items: center;
  }
  .ref-line {
    position: absolute;
    left: 60%;
    top: 0;
    bottom: 0;
    width: 1px;
    background: var(--line-strong);
  }
  .fill {
    height: 100%;
    background: var(--fg-subtle);
    transition: width var(--dur-ui) var(--ease);
  }
  .fill.accent {
    background: var(--accent);
  }
  .fill.exploded {
    background: var(--fg);
  }
  .dead-tag {
    padding-left: 8px;
    font-size: 11px;
    color: var(--fg-muted);
  }
  .val-col {
    text-align: right;
    font-size: var(--text-xs);
    color: var(--fg);
  }
  .val-col.strike {
    text-decoration: line-through;
    color: var(--fg-subtle);
  }
  .status {
    padding: var(--s-3);
    border-radius: var(--radius);
    border: 1px solid var(--line);
    background: var(--surface);
    font-size: var(--text-sm);
    color: var(--fg-muted);
  }
  .status.alert {
    border-left: 3px solid var(--fg);
    color: var(--fg);
  }
</style>
