<script>
  import Figure from '$lib/components/Figure.svelte';
  import Formula from '$lib/components/Formula.svelte';
  import { info } from '$lib/info/info.svelte.js';

  // Concrete mini-batch: B = 2 examples, D_in = 3 features, D_out = 2 neurons.
  const X = [
    [1.0, 2.0, -1.0],
    [0.5, -1.0, 2.0],
  ];
  const XT = [
    [1.0, 0.5],
    [2.0, -1.0],
    [-1.0, 2.0],
  ];
  const W = [
    [0.4, -0.2],
    [0.5, 0.3],
    [-0.1, 0.6],
  ];
  const WT = [
    [0.4, 0.5, -0.1],
    [-0.2, 0.3, 0.6],
  ];
  const b = [[0.1, -0.1]];

  // Z = X @ W + b  (2 x 2)
  // row 0: [1*0.4 + 2*0.5 + (-1)*(-0.1) + 0.1, 1*(-0.2) + 2*0.3 + (-1)*0.6 - 0.1] = [1.6, -0.3]
  // row 1: [0.5*0.4 + (-1)*0.5 + 2*(-0.1) + 0.1, 0.5*(-0.2) + (-1)*0.3 + 2*0.6 - 0.1] = [-0.4, 0.7]
  const Z = [
    [1.6, -0.3],
    [-0.4, 0.7],
  ];

  // Upstream gradient dL/dZ coming from the next layer (2 x 2)
  const dZ = [
    [0.5, -0.2],
    [-0.4, 0.3],
  ];

  // dW = X^T @ dZ (3 x 2)
  // row 0: [1*0.5 + 0.5*(-0.4), 1*(-0.2) + 0.5*0.3] = [0.30, -0.05]
  // row 1: [2*0.5 + (-1)*(-0.4), 2*(-0.2) + (-1)*0.3] = [1.40, -0.70]
  // row 2: [(-1)*0.5 + 2*(-0.4), (-1)*(-0.2) + 2*0.3] = [-1.30, 0.80]
  const dW = [
    [0.3, -0.05],
    [1.4, -0.7],
    [-1.3, 0.8],
  ];

  // dX = dZ @ W^T (2 x 3)
  // row 0: [0.5*0.4 + (-0.2)*(-0.2), 0.5*0.5 + (-0.2)*0.3, 0.5*(-0.1) + (-0.2)*0.6] = [0.24, 0.19, -0.17]
  // row 1: [(-0.4)*0.4 + 0.3*(-0.2), (-0.4)*0.5 + 0.3*0.3, (-0.4)*(-0.1) + 0.3*0.6] = [-0.22, -0.11, 0.22]
  const dX = [
    [0.24, 0.19, -0.17],
    [-0.22, -0.11, 0.22],
  ];

  // db = sum over batch rows of dZ (1 x 2)
  const db = [[0.1, 0.1]];

  const VIEWS = [
    {
      id: 'forward',
      label: 'Forward: Z = X W + b',
      tex: String.raw`\mathbf{Z} = \mathbf{X}\mathbf{W} + \mathbf{b}`,
      formula: 'Z (B x D_out) = X (B x D_in) @ W (D_in x D_out) + b (1 x D_out)',
      rule: 'Each row of X is one training example; each column of W is one neuron. Matrix multiplication computes all B examples across all D_out neurons in one GPU call.',
    },
    {
      id: 'dW',
      label: 'Weight grad: dW = X^T dZ',
      tex: String.raw`\frac{\partial L}{\partial \mathbf{W}} = \mathbf{X}^\top \frac{\partial L}{\partial \mathbf{Z}}`,
      formula: 'dW (D_in x D_out) = X^T (D_in x B) @ dZ (B x D_out)',
      rule: 'Shape check: dW must match W (3 x 2). Transposing X puts the batch dimension B in the middle so it sums gradients across all examples in the mini-batch.',
    },
    {
      id: 'dX',
      label: 'Input grad: dX = dZ W^T',
      tex: String.raw`\frac{\partial L}{\partial \mathbf{X}} = \frac{\partial L}{\partial \mathbf{Z}}\mathbf{W}^\top`,
      formula: 'dX (B x D_in) = dZ (B x D_out) @ W^T (D_out x D_in)',
      rule: 'Shape check: dX must match X (2 x 3). Transposing W aligns D_out in the middle and sends the error signal backward to the previous layer.',
    },
    {
      id: 'db',
      label: 'Bias grad: db = sum(dZ)',
      tex: String.raw`\frac{\partial L}{\partial \mathbf{b}} = \sum_{i=1}^{B} \frac{\partial L}{\partial \mathbf{Z}_{i,:}}`,
      formula: 'db (1 x D_out) = sum_rows(dZ (B x D_out))',
      rule: 'During forward, the same bias row b was broadcast (added) to every example in the batch. During backward, all B upstream gradients add up into one row of shape (1 x 2).',
    },
  ];

  let view = $state('forward');
  const current = $derived(VIEWS.find((v) => v.id === view));

  const INFO = {
    X: {
      kind: 'Input batch',
      title: 'Input matrix X (2 x 3)',
      body: '2 training examples (rows), each with 3 input features (columns). Cached during forward because `dW = X^T @ dZ` needs it.',
      fields: [['shape', '(B, D_in) = (2, 3)']],
    },
    XT: {
      kind: 'Transposed input',
      title: 'X^T (3 x 2)',
      body: 'Flipping `X` from `(2, 3)` to `(3, 2)` aligns the batch dimension `B = 2` with `dZ (2, 2)`, summing each weight gradient across both examples automatically.',
      fields: [['shape', '(D_in, B) = (3, 2)']],
    },
    W: {
      kind: 'Layer weights',
      title: 'Weight matrix W (3 x 2)',
      body: '3 inputs feeding into 2 neurons. Each column holds the 3 weights for one output neuron.',
      fields: [['shape', '(D_in, D_out) = (3, 2)']],
    },
    WT: {
      kind: 'Transposed weights',
      title: 'W^T (2 x 3)',
      body: 'Transposing `W` from `(3, 2)` to `(2, 3)` routes each output neuron gradient back to the 3 input features that fed it.',
      fields: [['shape', '(D_out, D_in) = (2, 3)']],
    },
    b: {
      kind: 'Bias vector',
      title: 'Bias row b (1 x 2)',
      body: 'One bias per output neuron, broadcast (copied) across all `B = 2` rows in the mini-batch.',
      fields: [['shape', '(1, D_out) = (1, 2)']],
    },
    Z: {
      kind: 'Pre-activations',
      title: 'Output Z (2 x 2)',
      body: '2 examples times 2 output neurons. Ready to enter the activation function (such as ReLU).',
      fields: [['shape', '(B, D_out) = (2, 2)']],
    },
    dZ: {
      kind: 'Upstream gradient',
      title: 'Upstream gradient dL/dZ (2 x 2)',
      body: 'Gradient arriving from the next layer (or loss). Has the exact same shape as `Z`.',
      fields: [['shape', '(B, D_out) = (2, 2)']],
    },
    dW: {
      kind: 'Parameter gradient',
      title: 'Weight gradient dL/dW (3 x 2)',
      body: 'Exact same shape as `W`. The optimizer updates `W <- W - lr * dW` element by element.',
      fields: [['shape', '(D_in, D_out) = (3, 2)']],
    },
    dX: {
      kind: 'Downstream gradient',
      title: 'Input gradient dL/dX (2 x 3)',
      body: 'Exact same shape as `X`. Passed backward as the upstream gradient for the previous layer.',
      fields: [['shape', '(B, D_in) = (2, 3)']],
    },
    db: {
      kind: 'Parameter gradient',
      title: 'Bias gradient dL/db (1 x 2)',
      body: 'Sum of each column of `dZ`. Whenever a value is reused (broadcast) in forward, its gradients sum in backward.',
      fields: [['shape', '(1, D_out) = (1, 2)']],
    },
  };

  function fmt(n) {
    return Number(n).toFixed(2).replace(/\.00$/, '.0');
  }
</script>

{#snippet matrix(title, shape, rows, infoObj, accent = false)}
  <div class="mat-card" class:accent use:info={infoObj}>
    <div class="mat-head">
      <span class="mat-name mono">{title}</span>
      <span class="mat-shape mono">{shape}</span>
    </div>
    <div class="mat-grid" style:--cols={rows[0].length}>
      {#each rows as row}
        {#each row as val}
          <span class="cell mono">{fmt(val)}</span>
        {/each}
      {/each}
    </div>
  </div>
{/snippet}

<Figure
  title="A full dense layer with mini-batch size B = 2"
  caption="Every gradient has the exact same shape as its variable. Once you know the shapes, the transposes in dW = X^T dZ and dX = dZ W^T are the only valid matrix products."
>
  {#snippet controls()}
    <div class="tabs" role="tablist" aria-label="Matrix operation">
      {#each VIEWS as item}
        <button
          class="btn mono"
          class:active={view === item.id}
          role="tab"
          aria-selected={view === item.id}
          onclick={() => (view = item.id)}
        >
          {item.label}
        </button>
      {/each}
    </div>
  {/snippet}

  <div class="body-stack">
    <div class="equation-row" aria-live="polite">
      {#if view === 'forward'}
        {@render matrix('X', '2 x 3', X, INFO.X)}
        <span class="op mono">@</span>
        {@render matrix('W', '3 x 2', W, INFO.W)}
        <span class="op mono">+</span>
        {@render matrix('b', '1 x 2', b, INFO.b)}
        <span class="op mono">=</span>
        {@render matrix('Z', '2 x 2', Z, INFO.Z, true)}
      {:else if view === 'dW'}
        {@render matrix('X^T', '3 x 2', XT, INFO.XT)}
        <span class="op mono">@</span>
        {@render matrix('dZ', '2 x 2', dZ, INFO.dZ)}
        <span class="op mono">=</span>
        {@render matrix('dW', '3 x 2', dW, INFO.dW, true)}
      {:else if view === 'dX'}
        {@render matrix('dZ', '2 x 2', dZ, INFO.dZ)}
        <span class="op mono">@</span>
        {@render matrix('W^T', '2 x 3', WT, INFO.WT)}
        <span class="op mono">=</span>
        {@render matrix('dX', '2 x 3', dX, INFO.dX, true)}
      {:else}
        {@render matrix('dZ', '2 x 2', dZ, INFO.dZ)}
        <span class="op mono">sum rows -&gt;</span>
        {@render matrix('db', '1 x 2', db, INFO.db, true)}
      {/if}
    </div>

    <div class="note-box" aria-live="polite">
      <div class="math-line">
        <Formula accent tex={current.tex} />
      </div>
      <div class="formula mono">{current.formula}</div>
      <p>{current.rule}</p>
    </div>
  </div>
</Figure>

<style>
  .tabs {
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
  .body-stack {
    display: flex;
    flex-direction: column;
    gap: var(--s-4);
  }
  .equation-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--s-3);
    padding: var(--s-2) 0;
  }
  .op {
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--fg-muted);
  }
  .mat-card {
    border: 1px solid var(--line-strong);
    border-radius: var(--radius);
    background: var(--surface);
    padding: var(--s-2) var(--s-3);
    min-width: 112px;
  }
  .mat-card.accent {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .mat-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--s-2);
    margin-bottom: var(--s-2);
  }
  .mat-name {
    font-size: var(--text-xs);
    font-weight: 620;
    color: var(--fg);
  }
  .mat-card.accent .mat-name {
    color: var(--accent);
  }
  .mat-shape {
    font-size: 11px;
    color: var(--fg-subtle);
  }
  .mat-grid {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(40px, 1fr));
    gap: 4px;
  }
  .cell {
    text-align: right;
    font-size: var(--text-xs);
    padding: 3px 5px;
    border-radius: var(--radius-sm);
    background: var(--surface-raised);
    border: 1px solid var(--line);
    color: var(--fg);
  }
  :global([data-theme='dark']) .cell {
    background: var(--bg);
  }
  .mat-card.accent .cell {
    border-color: var(--accent-line);
    color: var(--accent);
    font-weight: 550;
  }
  .note-box {
    padding: var(--s-3);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .math-line {
    margin-bottom: var(--s-2);
    overflow-x: auto;
  }
  .formula {
    font-size: var(--text-xs);
    color: var(--fg-muted);
  }
  .note-box p {
    margin: var(--s-2) 0 0;
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
</style>
