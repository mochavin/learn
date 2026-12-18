<script>
  import Figure from '$lib/components/Figure.svelte';
  import { Diagram, Node, Arrow } from '$lib/diagram';
  import { info } from '$lib/info/info.svelte.js';

  let mode = $state('reverse'); // 'reverse' | 'forward'
  let activeW = $state(0); // 0..3 when in forward mode
  let w = $state(0);
  const compact = $derived(w < 520);

  const WEIGHTS = ['w1', 'w2', 'w3', 'w4'];

  const layout = $derived.by(() => {
    const usable = Math.max(280, w);
    const pad = compact ? 6 : 16;
    const nw = compact ? 62 : 84;
    const x0 = pad;
    const x1 = usable * 0.43 - nw / 2;
    const x2 = usable - pad - nw;
    return {
      h: 230,
      nw,
      nh: 36,
      x0,
      x1,
      x2,
      wy: [16, 70, 124, 178],
      hy: [43, 151],
      ly: 97,
    };
  });

  function weightInfo(i) {
    const name = WEIGHTS[i];
    return {
      kind: 'Parameter',
      title: `Weight ${name}`,
      body:
        mode === 'reverse'
          ? `In reverse mode, \`dL/d${name}\` is obtained during the single backward sweep by reusing the upstream gradient already computed at the hidden node.`
          : activeW === i
            ? `Currently active in forward mode: this entire pass through the network produces only \`dL/d${name}\`.`
            : `Not computed in this forward pass. You must run another full pass through the network just to get \`dL/d${name}\`.`,
      fields: [
        ['mode', mode === 'reverse' ? 'reverse (backprop)' : 'forward'],
        ['computed in pass 1', mode === 'reverse' || activeW === i ? 'yes' : 'no (waiting)'],
      ],
    };
  }

  const hiddenInfo = (idx) => ({
    kind: 'Shared node',
    title: `Hidden activation h${idx + 1}`,
    body:
      mode === 'reverse'
        ? `Backpropagation computes \`dL/dh${idx + 1}\` once, then reuses it for every weight that feeds into \`h${idx + 1}\`. That reuse is the entire reason backprop is fast.`
        : `Forward mode pushes \`dh${idx + 1}/dw${activeW + 1}\` forward from one chosen weight. When you move to the next weight, the work here has to be repeated.`,
  });

  const lossInfo = {
    kind: 'Scalar output',
    title: 'Scalar loss L',
    body: 'Training optimizes a single number (many inputs, 1 output). Reverse-mode differentiation costs O(outputs), so 1 scalar loss means 1 backward pass for all weights.',
    fields: [
      ['inputs (weights)', 'N (millions)'],
      ['outputs (loss)', '1 scalar'],
      ['reverse passes', '1'],
      ['forward passes', 'N'],
    ],
  };

  const scaleInfo = {
    kind: 'Complexity',
    title: 'Why neural networks require reverse mode',
    body: 'Forward-mode differentiation scales with the number of inputs (`N` parameters). Reverse-mode scales with the number of outputs (`1` scalar loss).',
  };
</script>

<Figure
  title="Forward-mode vs reverse-mode differentiation"
  caption="When millions of weights feed into a single scalar loss, walking backward reuses shared intermediate derivatives and computes every gradient in one pass."
>
  {#snippet controls()}
    <div class="bar">
      <div class="seg-group" role="tablist" aria-label="Differentiation direction">
        <button
          class="btn"
          class:active={mode === 'reverse'}
          role="tab"
          aria-selected={mode === 'reverse'}
          onclick={() => (mode = 'reverse')}
        >
          Reverse mode (backprop)
        </button>
        <button
          class="btn"
          class:active={mode === 'forward'}
          role="tab"
          aria-selected={mode === 'forward'}
          onclick={() => (mode = 'forward')}
        >
          Forward mode (per weight)
        </button>
      </div>

      {#if mode === 'forward'}
        <div class="w-pick" role="group" aria-label="Choose weight to differentiate">
          <span class="pick-label">Nudge:</span>
          {#each WEIGHTS as name, i}
            <button class="btn small mono" class:active={activeW === i} onclick={() => (activeW = i)}>{name}</button>
          {/each}
        </div>
      {/if}
    </div>
  {/snippet}

  <div class="wrap">
    <Diagram bind:width={w} height={layout.h} label="Comparison of forward-mode and reverse-mode gradient flow">
      {#snippet children()}
        <!-- Weights column -->
        {#each WEIGHTS as name, i}
          {@const active = mode === 'reverse' || activeW === i}
          <Node
            x={layout.x0}
            y={layout.wy[i]}
            w={layout.nw}
            h={layout.nh}
            label={name}
            sub={active ? `dL/d${name}` : 'pending'}
            tone={active ? 'accent' : 'ghost'}
            mono
            info={weightInfo(i)}
          />
        {/each}

        <!-- Hidden nodes column -->
        {#each [0, 1] as hi}
          {@const hActive = mode === 'reverse' || Math.floor(activeW / 2) === hi}
          <Node
            x={layout.x1}
            y={layout.hy[hi]}
            w={layout.nw}
            h={layout.nh}
            label={`h${hi + 1}`}
            sub={mode === 'reverse' ? `dL/dh${hi + 1}` : hActive ? `dh${hi + 1}/d${WEIGHTS[activeW]}` : 'idle'}
            tone={hActive ? 'accent' : 'muted'}
            mono
            info={hiddenInfo(hi)}
          />
        {/each}

        <!-- Loss node -->
        <Node
          x={layout.x2}
          y={layout.ly}
          w={layout.nw}
          h={layout.nh}
          label="Loss L"
          sub={mode === 'reverse' ? 'dL/dL = 1' : `dL/d${WEIGHTS[activeW]}`}
          tone="accent"
          mono
          info={lossInfo}
        />

        <!-- Edges between weights and hidden nodes -->
        {#each WEIGHTS as _, i}
          {@const hi = Math.floor(i / 2)}
          {@const active = mode === 'reverse' || activeW === i}
          {#if mode === 'reverse'}
            <Arrow
              x1={layout.x1}
              y1={layout.hy[hi] + layout.nh / 2}
              x2={layout.x0 + layout.nw}
              y2={layout.wy[i] + layout.nh / 2}
              dashed
              tone="accent"
              info={weightInfo(i)}
            />
          {:else}
            <Arrow
              x1={layout.x0 + layout.nw}
              y1={layout.wy[i] + layout.nh / 2}
              x2={layout.x1}
              y2={layout.hy[hi] + layout.nh / 2}
              tone={active ? 'accent' : 'muted'}
              info={weightInfo(i)}
            />
          {/if}
        {/each}

        <!-- Edges between hidden nodes and loss -->
        {#each [0, 1] as hi}
          {@const hActive = mode === 'reverse' || Math.floor(activeW / 2) === hi}
          {#if mode === 'reverse'}
            <Arrow
              x1={layout.x2}
              y1={layout.ly + layout.nh / 2}
              x2={layout.x1 + layout.nw}
              y2={layout.hy[hi] + layout.nh / 2}
              dashed
              tone="accent"
              info={hiddenInfo(hi)}
            />
          {:else}
            <Arrow
              x1={layout.x1 + layout.nw}
              y1={layout.hy[hi] + layout.nh / 2}
              x2={layout.x2}
              y2={layout.ly + layout.nh / 2}
              tone={hActive ? 'accent' : 'muted'}
              info={hiddenInfo(hi)}
            />
          {/if}
        {/each}
      {/snippet}
    </Diagram>

    <div class="metrics" use:info={scaleInfo}>
      <div class="metric">
        <div class="eyebrow">4 weights (shown)</div>
        <div class="val mono" class:accent={mode === 'reverse'}>
          {mode === 'reverse' ? '1 pass -> all 4 gradients' : '4 passes (1 per weight)'}
        </div>
      </div>
      <div class="metric">
        <div class="eyebrow">1,000 weights</div>
        <div class="val mono" class:accent={mode === 'reverse'}>
          {mode === 'reverse' ? '1 pass' : '1,000 passes'}
        </div>
      </div>
      <div class="metric">
        <div class="eyebrow">1,000,000 weights</div>
        <div class="val mono" class:accent={mode === 'reverse'}>
          {mode === 'reverse' ? '1 pass' : '1,000,000 passes'}
        </div>
      </div>
    </div>
  </div>
</Figure>

<style>
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--s-2);
  }
  .seg-group,
  .w-pick {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--s-1);
  }
  .pick-label {
    font-size: var(--text-xs);
    color: var(--fg-muted);
    margin-right: var(--s-1);
  }
  .btn.active {
    border-color: var(--accent-line);
    background: var(--accent-soft);
    color: var(--accent);
  }
  .btn.small {
    height: 28px;
    padding: 0 8px;
    font-size: var(--text-xs);
  }
  .wrap {
    display: flex;
    flex-direction: column;
    gap: var(--s-4);
  }
  .metrics {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: var(--s-3);
    padding-top: var(--s-3);
    border-top: 1px solid var(--line);
  }
  .metric {
    padding: var(--s-3);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .val {
    margin-top: var(--s-1);
    font-size: var(--text-xs);
    color: var(--fg);
  }
  .val.accent {
    color: var(--accent);
    font-weight: 550;
  }
</style>
