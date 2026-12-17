<script>
  // Hero illustration: a Go worker pool running step by step across main,
  // the jobs channel, two concurrent workers, and the results channel.
  import { fade } from 'svelte/transition';
  import Figure from '$lib/components/Figure.svelte';
  import Stepper from '$lib/components/Stepper.svelte';
  import { Diagram, Lifeline, Arrow, Packet, Glyph } from '$lib/diagram';
  import { info } from '$lib/info/info.svelte.js';
  import { Steps } from '$lib/steps.svelte.js';
  import { enter, dur } from '$lib/motion.js';
  import { STEPS } from './flow-data.js';

  const steps = new Steps(STEPS.length);
  const step = $derived(STEPS[steps.index]);

  let w = $state(0);
  const compact = $derived(w < 560);
  const L = $derived.by(() => {
    const headW = compact ? 58 : 96;
    const pad = compact ? 34 : 62;
    const span = Math.max(200, w - pad * 2);
    const mainX = pad;
    const jobsX = Math.round(pad + span * 0.28);
    const w1X = Math.round(pad + span * 0.56);
    const w2X = Math.round(pad + span * 0.78);
    const resX = Math.round(pad + span);
    const rowH = compact ? 42 : 44;
    const rowStart = 44 + 24;
    return {
      headW,
      mainX,
      jobsX,
      w1X,
      w2X,
      resX,
      rowH,
      rowStart,
      height: rowStart + 6 * rowH + 16,
    };
  });

  const xOf = (who) => {
    if (who === 'main') return L.mainX;
    if (who === 'jobs') return L.jobsX;
    if (who === 'w1') return L.w1X;
    if (who === 'w2') return L.w2X;
    return L.resX;
  };
  const rowY = (r) => L.rowStart + r * L.rowH + L.rowH / 2;

  const arrows = [
    { i: 1, row: 1, from: 'main', to: 'w1', label: 'go worker(1)', short: 'go w1', dashed: true },
    { i: 1, row: 1.55, from: 'main', to: 'w2', label: 'go worker(2)', short: 'go w2', dashed: true },
    { i: 2, row: 2.35, from: 'main', to: 'jobs', label: 'jobs <- 1, 2, 3', short: '<- 1,2,3', packet: true },
    { i: 3, row: 3.15, from: 'jobs', to: 'w1', label: '<-jobs (1, 3)', short: 'job 1,3', packet: true },
    { i: 3, row: 3.75, from: 'jobs', to: 'w2', label: '<-jobs (2)', short: 'job 2', packet: true },
    { i: 4, row: 4.5, from: 'w1', to: 'results', label: 'results <- 2, 6', short: '<- 2,6', packet: true },
    { i: 4, row: 5.0, from: 'w2', to: 'results', label: 'results <- 4', short: '<- 4', packet: true },
    { i: 5, row: 5.65, from: 'results', to: 'main', label: 'range results', short: '<- res', packet: true },
  ];

  function geom(a) {
    const y = rowY(a.row);
    const x1 = xOf(a.from);
    const x2 = xOf(a.to);
    const dir = x2 > x1 ? 1 : -1;
    return { x1: x1 + dir * 2, x2: x2 - dir * 2, y };
  }

  const arrowInfo = (a) => {
    const s = STEPS[a.i];
    return {
      kind: a.dashed ? 'Spawn goroutine' : 'Channel operation',
      title: a.label,
      body: s.narration.split(/(?<=\.)\s/)[0],
      note: a.dashed
        ? 'The go statement schedules a new goroutine and returns immediately.'
        : 'Values flow safely between goroutines through typed channels.',
    };
  };
</script>

<Figure title="A Go worker pool, step by step">
  {#snippet controls()}
    <Stepper {steps} labels={STEPS.map((s) => s.label)} />
  {/snippet}

  <div class="flow">
    <div class="drawing">
      <Diagram
        bind:width={w}
        height={L.height}
        label="Sequence diagram of a Go worker pool: main goroutine sends jobs through a channel to two worker goroutines and collects results"
      >
        {#snippet children()}
          <Lifeline
            x={L.mainX}
            w={L.headW}
            length={L.height - 44}
            label="main"
            sub={compact ? '' : 'goroutine'}
            tone={step.actor === 'main' ? 'accent' : 'default'}
            info={{
              kind: 'Goroutine',
              title: 'main()',
              body: 'Every Go program starts with one goroutine running `main()`. If `main()` returns, the whole program exits immediately, even if other goroutines are still running.',
            }}
          />
          <Lifeline
            x={L.jobsX}
            w={L.headW}
            length={L.height - 44}
            label="jobs"
            sub={compact ? '' : 'chan int'}
            tone={steps.index === 0 || steps.index === 2 ? 'accent' : 'default'}
            info={{
              kind: 'Channel',
              title: 'jobs (chan int)',
              body: 'A typed FIFO queue that passes work from `main` to the workers. Only one worker receives each value.',
            }}
          />
          <Lifeline
            x={L.w1X}
            w={L.headW}
            length={L.height - 44}
            label={compact ? 'w1' : 'worker 1'}
            sub={compact ? '' : 'goroutine'}
            tone={steps.index >= 1 ? (step.actor === 'workers' ? 'accent' : 'default') : 'muted'}
            info={{
              kind: 'Goroutine',
              title: 'worker 1',
              body: 'An independent function execution started with `go`. Loops with `for j := range jobs` until `jobs` is closed and drained.',
            }}
          />
          <Lifeline
            x={L.w2X}
            w={L.headW}
            length={L.height - 44}
            label={compact ? 'w2' : 'worker 2'}
            sub={compact ? '' : 'goroutine'}
            tone={steps.index >= 1 ? (step.actor === 'workers' ? 'accent' : 'default') : 'muted'}
            info={{
              kind: 'Goroutine',
              title: 'worker 2',
              body: 'Runs concurrently with worker 1. On a multi-core machine, both workers can execute at the exact same instant.',
            }}
          />
          <Lifeline
            x={L.resX}
            w={L.headW}
            length={L.height - 44}
            label={compact ? 'res' : 'results'}
            sub={compact ? '' : 'chan int'}
            tone={steps.index === 0 || steps.index === 4 || steps.index === 5 ? 'accent' : 'default'}
            info={{
              kind: 'Channel',
              title: 'results (chan int)',
              body: 'Collects finished outputs from all workers so `main` can read them in a single loop without locks.',
            }}
          />

          <!-- Step 0 badge: make(chan int, 3) -->
          {#if steps.index >= 0}
            {@const active = steps.index === 0}
            {@const cy = rowY(0.2)}
            {@const bw = compact ? 74 : 114}
            <g
              class="badge"
              class:accent={active}
              use:info={{
                kind: 'Allocation',
                title: 'make(chan int, 3)',
                body: 'Allocates the internal `hchan` struct and a 3-slot ring buffer on the heap. Channels are reference types, so passing a channel to a function shares the same pipe.',
              }}
              in:fade={enter(0)}
            >
              <rect class="frame" x={L.jobsX - bw / 2} y={cy - 12} width={bw} height="24" rx="6" />
              <text class="ink mono" x={L.jobsX} y={cy + 4} text-anchor="middle">
                {compact ? 'make(chan)' : 'make(chan, 3)'}
              </text>
            </g>
          {/if}

          <!-- Step 2 badge: close(jobs) -->
          {#if steps.index >= 2}
            {@const active = steps.index === 2}
            {@const cy = rowY(2.75)}
            {@const bw = compact ? 54 : 84}
            <g
              class="badge"
              class:accent={active}
              use:info={{
                kind: 'Channel close',
                title: 'close(jobs)',
                body: 'Marks `jobs` as closed after the last value is sent. Workers still drain buffered items, then their `range` loop ends cleanly.',
              }}
              in:fade={enter(0)}
            >
              <rect class="frame" x={L.jobsX - bw / 2} y={cy - 11} width={bw} height="22" rx="11" />
              <text class="ink mono" x={L.jobsX} y={cy + 4} text-anchor="middle">
                {compact ? 'close' : 'close(jobs)'}
              </text>
            </g>
          {/if}

          <!-- Arrows and packets -->
          {#each arrows as a (a.label)}
            {#if steps.index >= a.i}
              {@const g = geom(a)}
              {@const current = steps.index === a.i}
              <Arrow
                x1={g.x1}
                y1={g.y}
                x2={g.x2}
                y2={g.y}
                label={compact ? a.short : a.label}
                tone={current ? 'accent' : 'default'}
                dashed={!!a.dashed}
                draw
                info={arrowInfo(a)}
              />
              {#if current && a.packet}
                {#key steps.version}
                  <Packet x1={g.x1} y1={g.y} x2={g.x2} y2={g.y} />
                {/key}
              {/if}
            {/if}
          {/each}

          <!-- Step 5 done badge on main -->
          {#if steps.index >= 5}
            {@const cy = rowY(5.65)}
            <g
              class="badge accent"
              use:info={{
                kind: 'Done',
                title: 'Clean shutdown',
                body: 'All workers exited via `wg.Done()`, `results` was closed, and `main` finished reading every value.',
              }}
              in:fade={enter(0)}
            >
              <circle class="frame" cx={L.mainX} cy={cy} r="11" />
              <Glyph name="check" x={L.mainX} y={cy} size={12} tone="accent" />
            </g>
          {/if}
        {/snippet}
      </Diagram>
    </div>

    <div class="inspector" aria-live="polite">
      {#key steps.index}
        <div in:fade={{ duration: dur(220) }}>
          <div class="eyebrow">Step {steps.index + 1} of {STEPS.length}</div>
          <h4>{step.label}</h4>
          <p class="narration">{step.narration}</p>
          {#if step.fields.length}
            <ul class="fields">
              {#each step.fields as [k, v, d]}
                <li use:info={{ kind: 'Detail', title: k, body: d, fields: [['code', v]] }}>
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
      <span
        use:info={{
          kind: 'Legend',
          title: 'Dashed arrow (go statement)',
          body: 'Launches a new goroutine asynchronously. The caller does not wait for the function to finish.',
        }}
      >
        <svg width="20" height="10" aria-hidden="true" viewBox="0 0 20 10">
          <line x1="0" y1="5" x2="18" y2="5" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3 3" />
        </svg>
        spawn goroutine
      </span>
      <span
        use:info={{
          kind: 'Legend',
          title: 'Solid arrow (channel send / receive)',
          body: 'Transfers a value through a channel. Synchronizes sender and receiver without explicit locks.',
        }}
      >
        <svg width="20" height="10" aria-hidden="true" viewBox="0 0 20 10">
          <line x1="0" y1="5" x2="18" y2="5" stroke="var(--accent)" stroke-width="1.6" />
        </svg>
        channel send / receive
      </span>
      <span
        use:info={{
          kind: 'Legend',
          title: 'Clean exit',
          body: 'Every goroutine finishes and no goroutine is left blocked forever on an abandoned channel.',
        }}
      >
        <svg width="14" height="14" aria-hidden="true" viewBox="-7 -7 14 14">
          <Glyph name="check" x={0} y={0} size={12} tone="accent" />
        </svg>
        clean shutdown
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
      grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
      align-items: start;
    }
    .inspector {
      position: sticky;
      top: 80px;
    }
  }
  .badge .frame {
    fill: var(--surface-raised);
    stroke: var(--line-strong);
    stroke-width: 1.25;
  }
  :global([data-theme='dark']) .badge .frame {
    fill: var(--surface);
  }
  .badge.accent .frame {
    stroke: var(--accent);
    fill: var(--accent-soft);
  }
  .badge text {
    font-size: 11px;
    font-weight: 550;
  }
  .badge.accent text {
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
    grid-template-columns: minmax(0, 0.75fr) minmax(0, 1.25fr);
    gap: var(--s-3);
    padding: 7px 6px;
    border-bottom: 1px solid var(--line);
    font-size: var(--text-xs);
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
