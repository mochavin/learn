<script>
  // Interactive illustration of select multiplexing and context cancellation propagation.
  import Figure from '$lib/components/Figure.svelte';
  import { info } from '$lib/info/info.svelte.js';

  let scenario = $state('result'); // 'result' | 'timeout' | 'default'

  const COPY = {
    result: {
      winner: 'case v := <-resCh:',
      summary:
        'The worker finishes in 40 ms, well before the 200 ms deadline. `select` wakes up on `resCh` and ignores `ctx.Done()`. Calling `defer cancel()` still frees the timer immediately.',
    },
    timeout: {
      winner: 'case <-ctx.Done():',
      summary:
        '200 ms pass with no result. The parent context closes its `Done()` channel, which broadcasts cancellation to `select` and every child context (HTTP request, DB query) at the same time.',
    },
    default: {
      winner: 'default:',
      summary:
        'Neither `resCh` nor `ctx.Done()` is ready right now. Because a `default` branch is present, `select` does not block at all; it runs `default` immediately (useful for non-blocking polls or dropping overflow).',
    },
  };
</script>

<Figure title="Multiplexing with select and cancelling with context">
  {#snippet controls()}
    <div class="tabs" role="group" aria-label="Select scenario">
      <button class="btn" aria-pressed={scenario === 'result'} onclick={() => (scenario = 'result')}>
        Result arrives first
      </button>
      <button class="btn" aria-pressed={scenario === 'timeout'} onclick={() => (scenario = 'timeout')}>
        Timeout fires
      </button>
      <button class="btn" aria-pressed={scenario === 'default'} onclick={() => (scenario = 'default')}>
        Non-blocking default
      </button>
    </div>
  {/snippet}

  <div class="layout">
    <!-- Left: select cases -->
    <div
      class="panel"
      use:info={{
        kind: 'Control structure',
        title: 'select statement',
        body: 'Waits until one of its channel cases can proceed. If multiple cases are ready at the same instant, Go picks one uniformly at random to prevent starvation.',
      }}
    >
      <div class="eyebrow">select block</div>
      <div class="cases">
        <div
          class="case mono"
          class:active={scenario === 'result'}
          use:info={{
            kind: 'Case 1',
            title: 'case v := <-resCh',
            body: 'Ready when the worker sends a response on `resCh`.',
          }}
        >
          <span>case v := &lt;-resCh:</span>
          <span class="tag">{scenario === 'result' ? 'selected (40ms)' : 'waiting'}</span>
        </div>

        <div
          class="case mono"
          class:active={scenario === 'timeout'}
          class:warn={scenario === 'timeout'}
          use:info={{
            kind: 'Case 2',
            title: 'case <-ctx.Done()',
            body: '`ctx.Done()` returns a read-only channel that is closed when the deadline expires or `cancel()` is called. Reading a closed channel unblocks every listener simultaneously.',
          }}
        >
          <span>case &lt;-ctx.Done():</span>
          <span class="tag">{scenario === 'timeout' ? 'closed (200ms)' : 'open'}</span>
        </div>

        <div
          class="case mono"
          class:active={scenario === 'default'}
          use:info={{
            kind: 'Optional branch',
            title: 'default:',
            body: 'Makes `select` non-blocking. Runs immediately if no other case is ready. Avoid putting `default` inside a tight `for` loop or it will burn 100% CPU busy-waiting.',
          }}
        >
          <span>default:</span>
          <span class="tag">{scenario === 'default' ? 'ran immediately' : 'skipped'}</span>
        </div>
      </div>
    </div>

    <!-- Right: context tree -->
    <div
      class="panel"
      use:info={{
        kind: 'Cancellation tree',
        title: 'context.Context propagation',
        body: 'Contexts form a tree. Cancelling a parent context automatically closes `Done()` on every derived child context, stopping downstream HTTP and database calls cleanly.',
      }}
    >
      <div class="eyebrow">Context tree</div>
      <div class="tree">
        <div
          class="node mono"
          class:cancelled={scenario === 'timeout'}
          use:info={{
            kind: 'Parent context',
            title: 'ctx (WithTimeout 200ms)',
            body: 'Created by the caller with `ctx, cancel := context.WithTimeout(parent, 200*time.Millisecond)`. Always `defer cancel()` so the internal timer is released.',
          }}
        >
          <span>ctx (timeout 200ms)</span>
          <span class="tag">{scenario === 'timeout' ? 'x DeadlineExceeded' : 'active'}</span>
        </div>
        <div class="children">
          <div
            class="node mono"
            class:cancelled={scenario === 'timeout'}
            use:info={{
              kind: 'Child operation',
              title: 'HTTP request (ctx)',
              body: '`http.NewRequestWithContext(ctx, ...)` aborts the socket read the moment `ctx.Done()` closes.',
            }}
          >
            <span>HTTP call</span>
            <span class="tag">{scenario === 'timeout' ? 'x aborted' : scenario === 'result' ? '200 OK' : 'in flight'}</span>
          </div>
          <div
            class="node mono"
            class:cancelled={scenario === 'timeout'}
            use:info={{
              kind: 'Child operation',
              title: 'DB query (ctx)',
              body: '`db.QueryContext(ctx, ...)` cancels the query instead of leaving an orphaned goroutine waiting on a slow database.',
            }}
          >
            <span>DB query</span>
            <span class="tag">{scenario === 'timeout' ? 'x aborted' : scenario === 'result' ? 'done' : 'in flight'}</span>
          </div>
        </div>
      </div>
    </div>
  </div>

  {#snippet footer()}
    <div class="summary" aria-live="polite">
      <strong class="mono">{COPY[scenario].winner}</strong> {COPY[scenario].summary}
    </div>
  {/snippet}
</Figure>

<style>
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s-2);
  }
  .layout {
    display: grid;
    gap: var(--s-4);
  }
  @media (min-width: 720px) {
    .layout {
      grid-template-columns: 1.15fr 0.85fr;
    }
  }
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--s-3);
    padding: var(--s-4);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .cases,
  .tree {
    display: flex;
    flex-direction: column;
    gap: var(--s-2);
  }
  .children {
    display: flex;
    flex-direction: column;
    gap: var(--s-2);
    padding-left: var(--s-4);
    border-left: 1px dashed var(--line-strong);
    margin-left: var(--s-2);
  }
  .case,
  .node {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--s-2);
    padding: var(--s-2) var(--s-3);
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    background: var(--surface-raised);
    font-size: var(--text-xs);
  }
  :global([data-theme='dark']) .case,
  :global([data-theme='dark']) .node {
    background: var(--bg);
  }
  .case.active {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent);
  }
  .case.warn,
  .node.cancelled {
    border-left: 2px solid var(--fg);
  }
  .tag {
    color: var(--fg-muted);
    font-weight: 400;
    white-space: nowrap;
  }
  .case.active .tag {
    color: var(--accent);
  }
  .summary {
    padding-top: var(--s-3);
    border-top: 1px solid var(--line);
    font-size: var(--text-sm);
    color: var(--fg-muted);
    line-height: 1.6;
  }
  .summary strong {
    color: var(--fg);
  }
</style>
