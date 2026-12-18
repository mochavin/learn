<script>
  import Figure from '$lib/components/Figure.svelte';
  import Stepper from '$lib/components/Stepper.svelte';
  import Formula from '$lib/components/Formula.svelte';
  import { Diagram, Node, Arrow } from '$lib/diagram';
  import { Steps } from '$lib/steps.svelte.js';
  import { info } from '$lib/info/info.svelte.js';
  import { STEPS, LABELS, INFO } from './step-data.js';

  const steps = new Steps(STEPS.length);
  let w = $state(0);
  const compact = $derived(w < 600);

  const s = $derived(steps.index);
  const current = $derived(STEPS[s]);

  // Helper tones derived strictly from steps.index
  const mulTone = $derived(s === 1 || s === 6 ? 'accent' : s > 1 ? 'default' : 'ghost');
  const addTone = $derived(s === 2 || s === 6 ? 'accent' : s > 2 ? 'default' : 'ghost');
  const reluTone = $derived(s === 3 || s === 5 ? 'accent' : s > 3 ? 'default' : 'ghost');
  const lossTone = $derived(s === 4 || s === 5 ? 'accent' : s > 4 ? 'default' : 'ghost');
  const paramTone = $derived(s === 0 || s === 6 || s === 7 ? 'accent' : 'default');

  // Wide layout coordinates (horizontal left-to-right graph)
  const wideLayout = $derived.by(() => {
    const pad = 12;
    const usable = Math.max(560, w - pad * 2);
    const col = usable / 5;
    const nw = Math.min(108, col - 24);
    const cx = (i) => pad + col * i + (col - nw) / 2;
    return {
      h: 248,
      nw,
      nh: 44,
      xNode: { x: cx(0), y: 24 },
      wNode: { x: cx(0), y: 102 },
      bNode: { x: cx(1), y: 184 },
      yNode: { x: cx(3), y: 184 },
      mul: { x: cx(1), y: 62 },
      add: { x: cx(2), y: 62 },
      relu: { x: cx(3), y: 62 },
      loss: { x: cx(4), y: 62 },
    };
  });

  // Compact layout coordinates (vertical top-to-bottom graph for phones)
  const compactLayout = $derived.by(() => {
    const cw = Math.max(260, w);
    const nw = Math.min(118, (cw - 36) / 2);
    const leftX = Math.max(8, cw / 2 - nw - 12);
    const rightX = cw / 2 + 12;
    const midX = (cw - nw) / 2;
    return {
      h: 456,
      nw,
      nh: 42,
      xNode: { x: leftX, y: 12 },
      wNode: { x: rightX, y: 12 },
      mul: { x: midX, y: 92 },
      bNode: { x: rightX, y: 174 },
      add: { x: leftX, y: 174 },
      relu: { x: midX, y: 274 },
      yNode: { x: rightX, y: 374 },
      loss: { x: leftX, y: 374 },
    };
  });

  const L = $derived(compact ? compactLayout : wideLayout);
</script>

<Figure
  title="One training step on a computational graph"
  caption="Forward pass computes and caches intermediate values from left to right. Backward pass walks right to left, multiplying each upstream gradient by the gate's local derivative."
>
  {#snippet controls()}
    <Stepper {steps} labels={LABELS} />
  {/snippet}

  <div class="stage">
    <div class="phase-bar" aria-live="polite">
      <span class="phase-pill" class:active={current.phase === 'forward'}>1. Forward pass</span>
      <span class="phase-pill" class:active={current.phase === 'backward'}>2. Backward pass</span>
      <span class="phase-pill" class:active={current.phase === 'update'}>3. Parameter update</span>
    </div>

    <Diagram bind:width={w} height={L.h} label="Computational graph for one neuron showing forward values and backward gradients">
      {#snippet children()}
        {#if !compact}
          <!-- WIDE HORIZONTAL LAYOUT -->
          <!-- Inputs & params -->
          <Node x={L.xNode.x} y={L.xNode.y} w={L.nw} h={L.nh} label="x = 2.0" sub="input" tone={s === 0 ? 'accent' : 'default'} mono info={INFO.x} />
          <Node
            x={L.wNode.x}
            y={L.wNode.y}
            w={L.nw}
            h={L.nh}
            label={s === 7 ? 'w = 0.72' : 'w = 0.80'}
            sub={s >= 6 ? 'dL/dw = +0.8' : 'weight'}
            tone={paramTone}
            mono
            info={INFO.w}
          />
          <Node
            x={L.bNode.x}
            y={L.bNode.y}
            w={L.nw}
            h={L.nh}
            label={s === 7 ? 'b = -0.24' : 'b = -0.20'}
            sub={s >= 6 ? 'dL/db = +0.4' : 'bias'}
            tone={paramTone}
            mono
            info={INFO.b}
          />
          <Node x={L.yNode.x} y={L.yNode.y} w={L.nw} h={L.nh} label="y = 1.0" sub="target" tone={s === 0 || s === 4 ? 'accent' : 'default'} mono info={INFO.y} />

          <!-- Gates -->
          <Node
            x={L.mul.x}
            y={L.mul.y}
            w={L.nw}
            h={L.nh}
            label="* (w * x)"
            sub={s >= 1 ? 'p = 1.6' : 'multiply'}
            tone={mulTone}
            mono
            info={INFO.mul}
          />
          <Node
            x={L.add.x}
            y={L.add.y}
            w={L.nw}
            h={L.nh}
            label="+ (p + b)"
            sub={s >= 2 ? 'z = 1.4' : 'add bias'}
            tone={addTone}
            mono
            info={INFO.add}
          />
          <Node
            x={L.relu.x}
            y={L.relu.y}
            w={L.nw}
            h={L.nh}
            label="ReLU(z)"
            sub={s >= 3 ? 'a = 1.4' : 'max(0, z)'}
            tone={reluTone}
            mono
            info={INFO.relu}
          />
          <Node
            x={L.loss.x}
            y={L.loss.y}
            w={L.nw}
            h={L.nh}
            label={s === 7 ? 'L = 0.02' : 'Loss'}
            sub={s >= 4 ? (s === 7 ? 'was 0.08' : 'L = 0.08') : '0.5(a-y)^2'}
            tone={lossTone}
            mono
            info={INFO.loss}
          />

          <!-- Forward arrows -->
          <Arrow
            x1={L.xNode.x + L.nw}
            y1={L.xNode.y + L.nh / 2}
            x2={L.mul.x}
            y2={L.mul.y + 14}
            tone={s === 1 ? 'accent' : s > 1 ? 'default' : 'muted'}
            info={INFO.x}
          />
          <Arrow
            x1={L.wNode.x + L.nw}
            y1={L.wNode.y + L.nh / 2}
            x2={L.mul.x}
            y2={L.mul.y + L.nh - 14}
            tone={s === 1 ? 'accent' : s > 1 ? 'default' : 'muted'}
            info={INFO.w}
          />
          <Arrow
            x1={L.mul.x + L.nw}
            y1={L.mul.y + 16}
            x2={L.add.x}
            y2={L.add.y + 16}
            label={s >= 1 ? '1.6' : ''}
            tone={s === 2 ? 'accent' : s > 2 ? 'default' : 'muted'}
            info={INFO.edgeP}
          />
          <Arrow
            x1={L.bNode.x + L.nw}
            y1={L.bNode.y + 12}
            x2={L.add.x + L.nw / 2}
            y2={L.add.y + L.nh}
            tone={s === 2 ? 'accent' : s > 2 ? 'default' : 'muted'}
            info={INFO.b}
          />
          <Arrow
            x1={L.add.x + L.nw}
            y1={L.add.y + 16}
            x2={L.relu.x}
            y2={L.relu.y + 16}
            label={s >= 2 ? '1.4' : ''}
            tone={s === 3 ? 'accent' : s > 3 ? 'default' : 'muted'}
            info={INFO.edgeZ}
          />
          <Arrow
            x1={L.relu.x + L.nw}
            y1={L.relu.y + 16}
            x2={L.loss.x}
            y2={L.loss.y + 16}
            label={s >= 3 ? '1.4' : ''}
            tone={s === 4 ? 'accent' : s > 4 ? 'default' : 'muted'}
            info={INFO.edgeA}
          />
          <Arrow
            x1={L.yNode.x + L.nw}
            y1={L.yNode.y + 12}
            x2={L.loss.x + L.nw / 2}
            y2={L.loss.y + L.nh}
            tone={s === 4 ? 'accent' : s > 4 ? 'default' : 'muted'}
            info={INFO.y}
          />

          <!-- Backward gradient arrows (dashed, running right-to-left underneath forward edges) -->
          {#if s >= 5}
            <Arrow
              x1={L.loss.x}
              y1={L.loss.y + 34}
              x2={L.relu.x + L.nw}
              y2={L.relu.y + 34}
              label="+0.4"
              labelSide="below"
              dashed
              draw
              tone={s === 5 ? 'accent' : 'default'}
              info={INFO.edgeA}
            />
            <Arrow
              x1={L.relu.x}
              y1={L.relu.y + 34}
              x2={L.add.x + L.nw}
              y2={L.add.y + 34}
              label="+0.4"
              labelSide="below"
              dashed
              draw
              tone={s === 5 ? 'accent' : 'default'}
              info={INFO.edgeZ}
            />
          {/if}

          {#if s >= 6}
            <Arrow
              x1={L.add.x}
              y1={L.add.y + 34}
              x2={L.mul.x + L.nw}
              y2={L.mul.y + 34}
              label="+0.4"
              labelSide="below"
              dashed
              draw
              tone={s === 6 ? 'accent' : 'default'}
              info={INFO.edgeP}
            />
            <Arrow
              x1={L.add.x + L.nw / 2 - 12}
              y1={L.add.y + L.nh}
              x2={L.bNode.x + L.nw - 12}
              y2={L.bNode.y}
              label="+0.4"
              labelSide="below"
              dashed
              draw
              tone={s === 6 ? 'accent' : 'default'}
              info={INFO.b}
            />
            <Arrow
              x1={L.mul.x}
              y1={L.mul.y + L.nh - 4}
              x2={L.wNode.x + L.nw}
              y2={L.wNode.y + L.nh - 6}
              label="+0.8"
              labelSide="below"
              dashed
              draw
              tone={s === 6 ? 'accent' : 'default'}
              info={INFO.w}
            />
          {/if}
        {:else}
          <!-- COMPACT VERTICAL LAYOUT FOR NARROW SCREENS -->
          <Node x={L.xNode.x} y={L.xNode.y} w={L.nw} h={L.nh} label="x = 2.0" sub="input" tone={s === 0 ? 'accent' : 'default'} mono info={INFO.x} />
          <Node
            x={L.wNode.x}
            y={L.wNode.y}
            w={L.nw}
            h={L.nh}
            label={s === 7 ? 'w = 0.72' : 'w = 0.80'}
            sub={s >= 6 ? 'dL/dw = +0.8' : 'weight'}
            tone={paramTone}
            mono
            info={INFO.w}
          />

          <Node x={L.mul.x} y={L.mul.y} w={L.nw} h={L.nh} label="* (w*x)" sub={s >= 1 ? 'p = 1.6' : 'multiply'} tone={mulTone} mono info={INFO.mul} />
          <Node x={L.add.x} y={L.add.y} w={L.nw} h={L.nh} label="+ (p+b)" sub={s >= 2 ? 'z = 1.4' : 'add bias'} tone={addTone} mono info={INFO.add} />
          <Node
            x={L.bNode.x}
            y={L.bNode.y}
            w={L.nw}
            h={L.nh}
            label={s === 7 ? 'b = -0.24' : 'b = -0.20'}
            sub={s >= 6 ? 'dL/db = +0.4' : 'bias'}
            tone={paramTone}
            mono
            info={INFO.b}
          />
          <Node x={L.relu.x} y={L.relu.y} w={L.nw} h={L.nh} label="ReLU(z)" sub={s >= 3 ? 'a = 1.4' : 'max(0,z)'} tone={reluTone} mono info={INFO.relu} />
          <Node
            x={L.loss.x}
            y={L.loss.y}
            w={L.nw}
            h={L.nh}
            label={s === 7 ? 'L = 0.02' : 'Loss'}
            sub={s >= 4 ? (s === 7 ? 'was 0.08' : 'L = 0.08') : '0.5(a-y)^2'}
            tone={lossTone}
            mono
            info={INFO.loss}
          />
          <Node x={L.yNode.x} y={L.yNode.y} w={L.nw} h={L.nh} label="y = 1.0" sub="target" tone={s === 0 || s === 4 ? 'accent' : 'default'} mono info={INFO.y} />

          <!-- Compact forward edges -->
          <Arrow x1={L.xNode.x + L.nw / 2} y1={L.xNode.y + L.nh} x2={L.mul.x + L.nw * 0.35} y2={L.mul.y} tone={s === 1 ? 'accent' : s > 1 ? 'default' : 'muted'} info={INFO.x} />
          <Arrow x1={L.wNode.x + L.nw / 2} y1={L.wNode.y + L.nh} x2={L.mul.x + L.nw * 0.65} y2={L.mul.y} tone={s === 1 ? 'accent' : s > 1 ? 'default' : 'muted'} info={INFO.w} />
          <Arrow x1={L.mul.x + L.nw * 0.35} y1={L.mul.y + L.nh} x2={L.add.x + L.nw / 2} y2={L.add.y} tone={s === 2 ? 'accent' : s > 2 ? 'default' : 'muted'} info={INFO.edgeP} />
          <Arrow x1={L.bNode.x} y1={L.bNode.y + L.nh / 2} x2={L.add.x + L.nw} y2={L.add.y + L.nh / 2} tone={s === 2 ? 'accent' : s > 2 ? 'default' : 'muted'} info={INFO.b} />
          <Arrow x1={L.add.x + L.nw / 2} y1={L.add.y + L.nh} x2={L.relu.x + L.nw * 0.4} y2={L.relu.y} tone={s === 3 ? 'accent' : s > 3 ? 'default' : 'muted'} info={INFO.edgeZ} />
          <Arrow x1={L.relu.x + L.nw * 0.4} y1={L.relu.y + L.nh} x2={L.loss.x + L.nw / 2} y2={L.loss.y} tone={s === 4 ? 'accent' : s > 4 ? 'default' : 'muted'} info={INFO.edgeA} />
          <Arrow x1={L.yNode.x} y1={L.yNode.y + L.nh / 2} x2={L.loss.x + L.nw} y2={L.loss.y + L.nh / 2} tone={s === 4 ? 'accent' : s > 4 ? 'default' : 'muted'} info={INFO.y} />

          <!-- Compact backward edges -->
          {#if s >= 5}
            <Arrow x1={L.loss.x + L.nw * 0.7} y1={L.loss.y} x2={L.relu.x + L.nw * 0.6} y2={L.relu.y + L.nh} label="+0.4" dashed draw tone={s === 5 ? 'accent' : 'default'} info={INFO.edgeA} />
            <Arrow x1={L.relu.x + L.nw * 0.6} y1={L.relu.y} x2={L.add.x + L.nw * 0.7} y2={L.add.y + L.nh} label="+0.4" dashed draw tone={s === 5 ? 'accent' : 'default'} info={INFO.edgeZ} />
          {/if}
          {#if s >= 6}
            <Arrow x1={L.add.x + L.nw * 0.7} y1={L.add.y} x2={L.mul.x + L.nw * 0.6} y2={L.mul.y + L.nh} label="+0.4" dashed draw tone={s === 6 ? 'accent' : 'default'} info={INFO.edgeP} />
            <Arrow x1={L.mul.x + L.nw * 0.8} y1={L.mul.y} x2={L.wNode.x + L.nw * 0.7} y2={L.wNode.y + L.nh} label="+0.8" dashed draw tone={s === 6 ? 'accent' : 'default'} info={INFO.w} />
          {/if}
        {/if}
      {/snippet}
    </Diagram>

    <div class="inspector">
      <div class="narration" aria-live="polite">
        <div class="eyebrow">Step {s + 1} - {current.label}</div>
        <p>{current.narration}</p>
      </div>

      <div class="formula-box" use:info={s === 7 ? INFO.update : s >= 5 ? INFO.mul : INFO.loss}>
        <div class="eyebrow">Exact equations</div>
        {#if s <= 4}
          <div class="eq-pair">
            <Formula tex={String.raw`p = w \cdot x = 0.8 \times 2.0 = 1.6`} />
            <span class="eq mono">p = w * x = 1.6</span>
          </div>
          <div class="eq-pair">
            <Formula tex={String.raw`z = p + b = 1.6 - 0.2 = 1.4`} />
            <span class="eq mono">z = p + b = 1.4</span>
          </div>
          <div class="eq-pair">
            <Formula tex={String.raw`a = \mathrm{ReLU}(1.4) = 1.4`} />
            <span class="eq mono">a = max(0, z) = 1.4</span>
          </div>
          <div class="eq-pair">
            <Formula tex={String.raw`L = \tfrac{1}{2}(a - y)^2 = \tfrac{1}{2}(1.4 - 1.0)^2 = 0.08`} />
            <span class="eq mono">L = 0.5 * (a - y)^2 = 0.08</span>
          </div>
        {:else if s === 5}
          <div class="eq-pair">
            <Formula accent tex={String.raw`\frac{\partial L}{\partial a} = a - y = 1.4 - 1.0 = +0.4`} />
            <span class="eq mono">dL/da = a - y = +0.4</span>
          </div>
          <div class="eq-pair">
            <Formula accent tex={String.raw`\frac{\partial a}{\partial z} = 1 \quad (z = 1.4 > 0)`} />
            <span class="eq mono">da/dz = 1 (z &gt; 0)</span>
          </div>
          <div class="eq-pair">
            <Formula accent tex={String.raw`\frac{\partial L}{\partial z} = \frac{\partial L}{\partial a}\frac{\partial a}{\partial z} = +0.4`} />
            <span class="eq mono">dL/dz = (dL/da) * (da/dz) = +0.4</span>
          </div>
        {:else if s === 6}
          <div class="eq-pair">
            <Formula accent tex={String.raw`\frac{\partial L}{\partial b} = \frac{\partial L}{\partial z} \cdot 1 = +0.4`} />
            <span class="eq mono">dL/db = (dL/dz) * 1 = +0.4</span>
          </div>
          <div class="eq-pair">
            <Formula accent tex={String.raw`\frac{\partial L}{\partial p} = \frac{\partial L}{\partial z} \cdot 1 = +0.4`} />
            <span class="eq mono">dL/dp = (dL/dz) * 1 = +0.4</span>
          </div>
          <div class="eq-pair">
            <Formula accent tex={String.raw`\frac{\partial L}{\partial w} = \frac{\partial L}{\partial p} \cdot x = 0.4 \times 2.0 = +0.8`} />
            <span class="eq mono">dL/dw = (dL/dp) * x = +0.8</span>
          </div>
        {:else}
          <div class="eq-pair">
            <Formula accent tex={String.raw`w_{\text{new}} = w - \eta\frac{\partial L}{\partial w} = 0.80 - 0.1(0.80) = 0.72`} />
            <span class="eq mono">w_new = 0.80 - 0.1 * 0.80 = 0.72</span>
          </div>
          <div class="eq-pair">
            <Formula accent tex={String.raw`b_{\text{new}} = b - \eta\frac{\partial L}{\partial b} = -0.20 - 0.1(0.40) = -0.24`} />
            <span class="eq mono">b_new = -0.20 - 0.1 * 0.40 = -0.24</span>
          </div>
          <div class="eq-pair">
            <Formula tex={String.raw`L_{\text{new}} = \tfrac{1}{2}(1.20 - 1.0)^2 = 0.02`} />
            <span class="eq mono">a_new = 1.20, L_new = 0.02</span>
          </div>
        {/if}
      </div>
    </div>
  </div>
</Figure>

<style>
  .stage {
    display: flex;
    flex-direction: column;
    gap: var(--s-4);
  }
  .phase-bar {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s-2);
  }
  .phase-pill {
    font-size: var(--text-xs);
    font-weight: 550;
    color: var(--fg-muted);
    padding: 3px 10px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--line);
    background: var(--surface);
  }
  .phase-pill.active {
    color: var(--accent);
    border-color: var(--accent-line);
    background: var(--accent-soft);
  }
  .inspector {
    display: grid;
    grid-template-columns: 1fr;
    gap: var(--s-4);
    padding-top: var(--s-3);
    border-top: 1px solid var(--line);
  }
  @media (min-width: 720px) {
    .inspector {
      grid-template-columns: 1.25fr 1fr;
    }
  }
  .narration p {
    margin: var(--s-2) 0 0;
    color: var(--fg);
  }
  .formula-box {
    padding: var(--s-3);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    display: flex;
    flex-direction: column;
    gap: var(--s-2);
    overflow-x: auto;
  }
  .eq-pair {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .eq {
    font-size: 11px;
    color: var(--fg-subtle);
  }
</style>
