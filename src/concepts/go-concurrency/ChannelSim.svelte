<script>
  // Interactive simulator of Go channels: unbuffered (cap=0) vs buffered (cap=3).
  // Models hchan state: ring buffer, blocked sender/receiver queues, and close().
  import Figure from '$lib/components/Figure.svelte';
  import { info } from '$lib/info/info.svelte.js';

  let mode = $state('unbuffered'); // 'unbuffered' | 'buffered'
  let cap = $derived(mode === 'buffered' ? 3 : 0);

  let nextVal = $state(1);
  let buf = $state([]);
  let senderBlocked = $state(null); // number | null (value waiting in sendq)
  let receiverBlocked = $state(false); // true if receiver waiting in recvq
  let closed = $state(false);
  let lastEvent = $state('Ready. Try clicking Send or Receive to see how the channel behaves.');
  let isError = $state(false);

  function reset(newMode = mode) {
    mode = newMode;
    nextVal = 1;
    buf = [];
    senderBlocked = null;
    receiverBlocked = false;
    closed = false;
    isError = false;
    lastEvent =
      newMode === 'unbuffered'
        ? 'Unbuffered channel (cap 0): send and receive must meet at the exact same moment.'
        : 'Buffered channel (cap 3): send succeeds without blocking until all 3 slots are full.';
  }

  function doSend() {
    isError = false;
    if (closed) {
      isError = true;
      lastEvent = 'panic: send on closed channel! Always let the sender close the channel, never send after close().';
      return;
    }
    if (senderBlocked !== null) {
      lastEvent = `Sender is already blocked in sendq waiting to deliver ${senderBlocked}. Click Receive to unblock it.`;
      return;
    }

    const v = nextVal++;
    if (receiverBlocked) {
      receiverBlocked = false;
      lastEvent = `Direct handoff: receiver was waiting in recvq, so value ${v} copied straight to receiver and woke it up.`;
      return;
    }

    if (buf.length < cap) {
      buf = [...buf, v];
      lastEvent = `Buffered send: value ${v} placed in ring buffer (${buf.length}/${cap} slots used). Sender continues immediately.`;
    } else {
      senderBlocked = v;
      lastEvent =
        cap === 0
          ? `Sender blocked in sendq with value ${v}: unbuffered channels have no storage, so it waits for a receiver.`
          : `Sender blocked in sendq with value ${v}: buffer is full (${cap}/${cap}). It will wake when a receiver frees a slot.`;
    }
  }

  function doReceive() {
    isError = false;
    if (receiverBlocked) {
      lastEvent = 'Receiver is already parked in recvq waiting for a value. Click Send or Close.';
      return;
    }

    if (buf.length > 0) {
      const [first, ...rest] = buf;
      buf = rest;
      if (senderBlocked !== null) {
        const queued = senderBlocked;
        senderBlocked = null;
        buf = [...buf, queued];
        lastEvent = `Received ${first} from buffer, freeing a slot. Blocked sender woke up and placed ${queued} into the buffer.`;
      } else {
        lastEvent = `Received ${first} from ring buffer (${buf.length}/${cap} slots remaining).`;
      }
      return;
    }

    if (senderBlocked !== null) {
      const v = senderBlocked;
      senderBlocked = null;
      lastEvent = `Rendezvous complete: receiver took ${v} directly from blocked sender and woke it up.`;
      return;
    }

    if (closed) {
      lastEvent = 'Received zero value (0, ok=false): reading from a closed, empty channel never blocks.';
      return;
    }

    receiverBlocked = true;
    lastEvent = 'Receiver blocked in recvq: channel is empty and still open. It sleeps cheaply until a value is sent or the channel closes.';
  }

  function doClose() {
    isError = false;
    if (closed) {
      isError = true;
      lastEvent = 'panic: close of closed channel! A channel can only be closed once.';
      return;
    }
    closed = true;
    if (senderBlocked !== null) {
      isError = true;
      senderBlocked = null;
      lastEvent = 'panic: send on closed channel! A goroutine was still blocked trying to send when close() was called.';
      return;
    }
    if (receiverBlocked) {
      receiverBlocked = false;
      lastEvent = 'Channel closed: waiting receiver woke up immediately and received (0, ok=false).';
      return;
    }
    lastEvent =
      buf.length > 0
        ? `Channel closed: ${buf.length} buffered value(s) can still be received before readers get (0, ok=false).`
        : 'Channel closed: no more sends allowed. Future receives return (0, ok=false) immediately.';
  }
</script>

<Figure title="Interactive channel simulator (hchan)">
  {#snippet controls()}
    <div class="bar">
      <div class="tabs" role="group" aria-label="Channel type">
        <button class="btn" aria-pressed={mode === 'unbuffered'} onclick={() => reset('unbuffered')}>
          Unbuffered (cap 0)
        </button>
        <button class="btn" aria-pressed={mode === 'buffered'} onclick={() => reset('buffered')}>
          Buffered (cap 3)
        </button>
      </div>
      <div class="actions" role="group" aria-label="Channel operations">
        <button class="btn" onclick={doSend}>Send ({nextVal})</button>
        <button class="btn" onclick={doReceive}>Receive</button>
        <button class="btn" onclick={doClose}>close()</button>
        <button class="btn" onclick={() => reset(mode)}>Reset</button>
      </div>
    </div>
  {/snippet}

  <div class="sim">
    <div class="stage">
      <!-- Sender -->
      <div
        class="actor"
        class:blocked={senderBlocked !== null}
        use:info={{
          kind: 'Goroutine',
          title: 'Sender (ch <- v)',
          body: 'Writes values into the channel. If the buffer is full (or capacity is 0 with no waiting receiver), the runtime parks this goroutine in the channel\'s `sendq` queue.',
        }}
      >
        <div class="eyebrow">Sender</div>
        <div class="actor-code mono">ch &lt;- {senderBlocked ?? nextVal}</div>
        <div class="status">
          {#if senderBlocked !== null}
            blocked in <code class="mono">sendq</code> (holding {senderBlocked})
          {:else if closed}
            channel closed
          {:else}
            ready
          {/if}
        </div>
      </div>

      <!-- Channel pipe -->
      <div
        class="pipe"
        class:closed
        use:info={{
          kind: 'Runtime struct',
          title: mode === 'buffered' ? 'hchan (buffered, cap 3)' : 'hchan (unbuffered, cap 0)',
          body: 'Under the hood, every Go channel is a small `hchan` struct protected by an internal lock: a circular buffer array (`buf`), a `closed` flag, and linked lists of waiting senders (`sendq`) and receivers (`recvq`).',
          fields: [
            ['len / cap', `${buf.length} / ${cap}`],
            ['closed', String(closed)],
          ],
        }}
      >
        <div class="pipe-head">
          <span class="mono">{mode === 'buffered' ? 'make(chan int, 3)' : 'make(chan int)'}</span>
          <span class="mono meta">{closed ? 'closed' : `len=${buf.length} cap=${cap}`}</span>
        </div>

        {#if mode === 'buffered'}
          <div class="slots">
            {#each [0, 1, 2] as idx}
              <div
                class="slot mono"
                class:filled={idx < buf.length}
                use:info={{
                  kind: 'Ring buffer slot',
                  title: `Slot ${idx + 1}`,
                  body: idx < buf.length ? `Currently holds value ${buf[idx]} waiting to be received in FIFO order.` : 'Empty slot ready to accept a value without blocking the sender.',
                }}
              >
                {idx < buf.length ? buf[idx] : '-'}
              </div>
            {/each}
          </div>
        {:else}
          <div
            class="rendezvous mono"
            class:waiting={senderBlocked !== null || receiverBlocked}
            use:info={{
              kind: 'Rendezvous point',
              title: 'Zero-capacity handoff',
              body: 'With no buffer, data copies directly from the sender\'s stack to the receiver\'s stack. Both goroutines synchronize at the exact moment of transfer.',
            }}
          >
            {#if senderBlocked !== null}
              holding {senderBlocked}, waiting for receiver
            {:else if receiverBlocked}
              waiting for sender
            {:else if closed}
              closed (returns 0, false)
            {:else}
              direct handoff (no buffer)
            {/if}
          </div>
        {/if}
      </div>

      <!-- Receiver -->
      <div
        class="actor"
        class:blocked={receiverBlocked}
        use:info={{
          kind: 'Goroutine',
          title: 'Receiver (v, ok := <-ch)',
          body: 'Reads values in FIFO order. If the channel is empty and open, the runtime parks this goroutine in `recvq`. If closed and empty, it returns the zero value and `ok = false`.',
        }}
      >
        <div class="eyebrow">Receiver</div>
        <div class="actor-code mono">v, ok := &lt;-ch</div>
        <div class="status">
          {#if receiverBlocked}
            blocked in <code class="mono">recvq</code>
          {:else if closed && buf.length === 0}
            gets <code class="mono">0, false</code>
          {:else}
            ready
          {/if}
        </div>
      </div>
    </div>

    <div class="event" class:error={isError} aria-live="polite">
      {#if isError}<span class="mono">x </span>{/if}{lastEvent}
    </div>
  </div>
</Figure>

<style>
  .bar {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s-2) var(--s-4);
    align-items: center;
    justify-content: space-between;
    width: 100%;
  }
  .tabs,
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s-2);
  }
  .sim {
    display: flex;
    flex-direction: column;
    gap: var(--s-4);
  }
  .stage {
    display: grid;
    gap: var(--s-3);
    align-items: stretch;
  }
  @media (min-width: 720px) {
    .stage {
      grid-template-columns: 0.9fr 1.2fr 0.9fr;
    }
  }
  .actor,
  .pipe {
    display: flex;
    flex-direction: column;
    gap: var(--s-2);
    padding: var(--s-4);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .actor.blocked {
    border-color: var(--accent-line);
    background: var(--accent-soft);
  }
  .pipe.closed {
    border-style: dashed;
  }
  .actor-code {
    font-size: var(--text-sm);
    font-weight: 600;
  }
  .status {
    font-size: var(--text-xs);
    color: var(--fg-muted);
  }
  .actor.blocked .status {
    color: var(--accent);
  }
  .pipe-head {
    display: flex;
    justify-content: space-between;
    gap: var(--s-2);
    font-size: var(--text-xs);
    color: var(--fg-muted);
  }
  .meta {
    color: var(--fg-subtle);
  }
  .slots {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--s-2);
    margin-top: auto;
  }
  .slot {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 44px;
    border: 1px dashed var(--line-strong);
    border-radius: var(--radius-sm);
    font-size: var(--text-sm);
    color: var(--fg-subtle);
    background: var(--surface-raised);
  }
  :global([data-theme='dark']) .slot {
    background: var(--bg);
  }
  .slot.filled {
    border-style: solid;
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }
  .rendezvous {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: var(--s-2);
    border: 1px dashed var(--line-strong);
    border-radius: var(--radius-sm);
    font-size: var(--text-xs);
    color: var(--fg-muted);
    text-align: center;
    margin-top: auto;
  }
  .rendezvous.waiting {
    border-style: solid;
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent);
  }
  .event {
    padding: var(--s-3) var(--s-4);
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    background: var(--surface);
    font-size: var(--text-sm);
    color: var(--fg-muted);
    line-height: 1.5;
  }
  .event.error {
    border-left: 2px solid var(--fg);
    color: var(--fg);
  }
</style>
