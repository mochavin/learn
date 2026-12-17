<script>
  // Side-by-side guide: when to reach for channels vs sync.Mutex.
  import Figure from '$lib/components/Figure.svelte';
  import { info } from '$lib/info/info.svelte.js';

  let task = $state('pipeline'); // 'pipeline' | 'state'
</script>

<Figure title="Channels vs sync.Mutex: picking the right tool">
  {#snippet controls()}
    <div class="tabs" role="group" aria-label="Use case">
      <button class="btn" aria-pressed={task === 'pipeline'} onclick={() => (task = 'pipeline')}>
        Passing work &amp; coordination
      </button>
      <button class="btn" aria-pressed={task === 'state'} onclick={() => (task = 'state')}>
        Shared cache or counter
      </button>
    </div>
  {/snippet}

  <div class="grid">
    <section class="card" class:recommended={task === 'pipeline'}>
      <div class="eyebrow">Communicate</div>
      <h4>Channels</h4>
      {#if task === 'pipeline'}
        <ol class="list">
          <li class="focus" use:info={{ kind: 'Strength', title: 'Transfer ownership', body: 'Sending a value hands ownership to the receiver. Neither side touches the data at the same time.' }}>
            Best fit: worker pools, pipelines, cancellation signals
          </li>
          <li use:info={{ kind: 'Strength', title: 'Composable with select', body: 'Channels plug directly into `select`, making timeouts and `ctx.Done()` effortless.' }}>
            Works directly with <code class="mono">select</code> and <code class="mono">context</code>
          </li>
          <li use:info={{ kind: 'Strength', title: 'Built-in backpressure', body: 'A bounded buffer slows down fast producers automatically when workers fall behind.' }}>
            Bounded buffer provides natural backpressure
          </li>
        </ol>
        <p class="summary">Reach for channels when goroutines are passing data or coordinating lifecycle events.</p>
      {:else}
        <ol class="list">
          <li class="warn" use:info={{ kind: 'Trade-off', title: 'Extra actor goroutine', body: 'Guarding a simple map or counter with a channel requires a dedicated loop goroutine plus request/reply channels.' }}>
            <span class="mono">x</span> Needs a dedicated owner goroutine and reply channels
          </li>
          <li use:info={{ kind: 'Overhead', title: 'More boilerplate', body: 'Higher latency and more code than locking a map for 50 nanoseconds.' }}>
            Harder to read for simple read/write state access
          </li>
        </ol>
        <p class="summary">Using a channel to protect a single counter or cache map is usually over-engineered.</p>
      {/if}
    </section>

    <section class="card" class:recommended={task === 'state'}>
      <div class="eyebrow">Protect memory</div>
      <h4>sync.Mutex / atomic</h4>
      {#if task === 'pipeline'}
        <ol class="list">
          <li class="warn" use:info={{ kind: 'Trade-off', title: 'Cannot select on a mutex', body: 'You cannot wait on a mutex and a timeout at the same time with `select`.' }}>
            <span class="mono">x</span> Cannot multiplex with <code class="mono">select</code> or timeouts
          </li>
          <li use:info={{ kind: 'Trade-off', title: 'Manual signaling', body: 'Building a blocking work queue with a mutex requires `sync.Cond` and careful wakeups.' }}>
            Requires manual queue + <code class="mono">sync.Cond</code> for waiting workers
          </li>
        </ol>
        <p class="summary">Mutexes protect data; they do not naturally express pipelines or event streams.</p>
      {:else}
        <ol class="list">
          <li class="focus" use:info={{ kind: 'Strength', title: 'Simple critical section', body: 'Lock, update the map or struct fields, and `defer mu.Unlock()`. Fast, clear and zero extra goroutines.' }}>
            Best fit: in-memory caches, metrics counters, struct state
          </li>
          <li use:info={{ kind: 'Read-heavy', title: 'sync.RWMutex', body: 'Allows many concurrent readers at once while still giving writers exclusive access.' }}>
            Use <code class="mono">sync.RWMutex</code> when reads outnumber writes
          </li>
          <li use:info={{ kind: 'Lock-free', title: 'sync/atomic', body: '`atomic.Int64` or `atomic.Bool` updates a single value with one CPU instruction and no lock.' }}>
            Use <code class="mono">atomic.Int64</code> for a single counter or flag
          </li>
        </ol>
        <p class="summary">The Go standard library itself uses `sync.Mutex` widely for protecting internal state.</p>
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
  .card.recommended {
    border-color: var(--accent-line);
  }
  .card h4 {
    margin: var(--s-1) 0 var(--s-3);
    font-size: var(--text-md);
    font-weight: 620;
  }
  .list {
    list-style: none;
    margin: 0 0 var(--s-3);
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--s-2);
  }
  .list li {
    padding: var(--s-2) var(--s-3);
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    background: var(--surface-raised);
    font-size: var(--text-xs);
    color: var(--fg);
  }
  :global([data-theme='dark']) .list li {
    background: var(--bg);
  }
  .list li.focus {
    border-color: var(--accent-line);
    background: var(--accent-soft);
    color: var(--accent);
  }
  .list li.warn {
    border-left: 2px solid var(--fg);
  }
  .summary {
    margin: 0;
    font-size: var(--text-xs);
    color: var(--fg-muted);
    line-height: 1.5;
  }
</style>
