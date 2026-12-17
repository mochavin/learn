<script>
  // Interactive illustration of Go's GMP runtime scheduler:
  // G (goroutine), M (OS thread), P (logical processor + local run queue).
  import { fade } from 'svelte/transition';
  import Figure from '$lib/components/Figure.svelte';
  import Stepper from '$lib/components/Stepper.svelte';
  import { info } from '$lib/info/info.svelte.js';
  import { Steps } from '$lib/steps.svelte.js';
  import { dur } from '$lib/motion.js';

  const SCENES = [
    {
      label: 'Normal execution',
      summary:
        'Each logical processor P pairs with one OS thread M and pulls goroutines (G) from its own lock-free local run queue. Switching between goroutines happens in user space in nanoseconds, with no OS kernel call.',
    },
    {
      label: 'Blocking syscall handoff',
      summary:
        'When G1 blocks in a slow OS syscall (like reading a file), M1 blocks with it. The Go runtime detaches P1 from M1 and hands P1 to a spare thread M3 so G2 and G3 keep running on that CPU core.',
    },
    {
      label: 'Work stealing',
      summary:
        'When P2 finishes its local queue, it does not sit idle. It checks the global run queue first, then steals half of P1\'s local queue (G3 and G4) so all CPU cores stay busy.',
    },
  ];

  const steps = new Steps(SCENES.length);
  const scene = $derived(SCENES[steps.index]);
</script>

<Figure title="Under the hood: Go's G-M-P scheduler">
  {#snippet controls()}
    <Stepper {steps} labels={SCENES.map((s) => s.label)} />
  {/snippet}

  <div class="gmp">
    <div class="lanes">
      <!-- Processor 1 -->
      <div
        class="proc"
        class:accent={steps.index === 1}
        use:info={{
          kind: 'Processor (P)',
          title: 'P1 (Logical processor)',
          body: 'Represents the right to execute Go code on one CPU core. The number of Ps defaults to `runtime.NumCPU()` (`GOMAXPROCS`). Each P owns a local run queue of up to 256 goroutines.',
        }}
      >
        <div class="proc-head">
          <span class="eyebrow">Logical processor</span>
          <strong class="mono">P1</strong>
        </div>

        <div class="slot-row">
          <span class="slot-label">Running</span>
          {#if steps.index === 0}
            <span
              class="g-pill active mono"
              use:info={{
                kind: 'Goroutine (G)',
                title: 'G1 (running on P1 / M1)',
                body: 'A goroutine is a tiny struct holding its stack (starts at 2 KB, grows on demand), instruction pointer and state. Currently executing Go code.',
              }}
            >
              G1
            </span>
          {:else if steps.index === 1}
            <span
              class="g-pill active mono"
              use:info={{
                kind: 'Goroutine (G)',
                title: 'G2 (promoted onto P1 / M3)',
                body: 'Because P1 detached from the blocked M1 and attached to M3, G2 runs immediately instead of waiting for G1\'s syscall.',
              }}
            >
              G2
            </span>
          {:else}
            <span
              class="g-pill active mono"
              use:info={{
                kind: 'Goroutine (G)',
                title: 'G1 (running on P1)',
                body: 'Still running on P1 while P2 steals half of P1\'s waiting queue.',
              }}
            >
              G1
            </span>
          {/if}
        </div>

        <div class="slot-row">
          <span class="slot-label">Local queue</span>
          <div class="queue">
            {#if steps.index === 0}
              <span class="g-pill mono" use:info={{ kind: 'Queued G', title: 'G2', body: 'Waiting in P1\'s local run queue. No global lock needed to pop it.' }}>G2</span>
              <span class="g-pill mono" use:info={{ kind: 'Queued G', title: 'G3', body: 'Waiting in P1\'s local run queue.' }}>G3</span>
              <span class="g-pill mono" use:info={{ kind: 'Queued G', title: 'G4', body: 'Waiting in P1\'s local run queue.' }}>G4</span>
            {:else if steps.index === 1}
              <span class="g-pill mono" use:info={{ kind: 'Queued G', title: 'G3', body: 'Next up on P1 once G2 yields or finishes.' }}>G3</span>
              <span class="g-pill mono" use:info={{ kind: 'Queued G', title: 'G4', body: 'Waiting in P1\'s local run queue.' }}>G4</span>
            {:else}
              <span class="g-pill mono" use:info={{ kind: 'Queued G', title: 'G2', body: 'Remains in P1\'s local queue after P2 steals G3 and G4.' }}>G2</span>
              <span class="g-pill ghost mono" use:info={{ kind: 'Stolen', title: 'Stolen by P2', body: 'P2 took half of P1\'s local run queue so both cores stay utilized.' }}>stolen</span>
            {/if}
          </div>
        </div>

        <div class="thread-link">
          <span class="slot-label">OS thread</span>
          {#if steps.index === 1}
            <span
              class="m-pill active mono"
              use:info={{
                kind: 'Machine (M)',
                title: 'M3 (OS thread, handed P1)',
                body: 'A spare OS thread from the runtime pool (or newly created) takes over P1 so Go code keeps running while M1 sleeps in the kernel.',
              }}
            >
              M3 (active)
            </span>
          {:else}
            <span
              class="m-pill mono"
              use:info={{
                kind: 'Machine (M)',
                title: 'M1 (OS thread)',
                body: 'A real kernel thread managed by the operating system. An M must hold a P to run Go code.',
              }}
            >
              M1 (OS thread)
            </span>
          {/if}
        </div>
      </div>

      <!-- Processor 2 -->
      <div
        class="proc"
        class:accent={steps.index === 2}
        use:info={{
          kind: 'Processor (P)',
          title: 'P2 (Logical processor)',
          body: 'Second logical processor running on another CPU core in parallel with P1.',
        }}
      >
        <div class="proc-head">
          <span class="eyebrow">Logical processor</span>
          <strong class="mono">P2</strong>
        </div>

        <div class="slot-row">
          <span class="slot-label">Running</span>
          {#if steps.index === 2}
            <span
              class="g-pill active mono"
              use:info={{
                kind: 'Stolen G',
                title: 'G3 (stolen from P1)',
                body: 'P2\'s queue was empty, so it stole half of P1\'s queue and immediately started running G3.',
              }}
            >
              G3 (stolen)
            </span>
          {:else}
            <span
              class="g-pill active mono"
              use:info={{
                kind: 'Goroutine (G)',
                title: 'G5 (running on P2 / M2)',
                body: 'Executes in parallel with P1 on a second CPU core.',
              }}
            >
              G5
            </span>
          {/if}
        </div>

        <div class="slot-row">
          <span class="slot-label">Local queue</span>
          <div class="queue">
            {#if steps.index === 2}
              <span
                class="g-pill active mono"
                use:info={{
                  kind: 'Stolen G',
                  title: 'G4 (stolen from P1)',
                  body: 'Moved into P2\'s local run queue by work stealing.',
                }}
              >
                G4
              </span>
            {:else}
              <span class="g-pill mono" use:info={{ kind: 'Queued G', title: 'G6', body: 'Waiting in P2\'s local run queue.' }}>G6</span>
            {/if}
          </div>
        </div>

        <div class="thread-link">
          <span class="slot-label">OS thread</span>
          <span
            class="m-pill mono"
            use:info={{
              kind: 'Machine (M)',
              title: 'M2 (OS thread)',
              body: 'OS thread paired with P2, executing goroutines on CPU core 2.',
            }}
          >
            M2 (OS thread)
          </span>
        </div>
      </div>

      <!-- Side box: Blocked syscall or Global Queue -->
      <div
        class="side-box"
        class:accent={steps.index === 1}
        use:info={steps.index === 1
          ? {
              kind: 'Blocked in OS',
              title: 'M1 + G1 (blocking syscall)',
              body: 'M1 is sleeping inside the OS kernel waiting for I/O. Once the syscall returns, the runtime puts G1 back into a run queue and parks M1 in the idle thread pool.',
            }
          : {
              kind: 'Runtime queues',
              title: 'Global run queue & Netpoller',
              body: 'Overflow goroutines and newly woken network goroutines (from epoll/kqueue/IOCP via the netpoller) land here so any idle P can pick them up.',
            }}
      >
        {#if steps.index === 1}
          <div class="eyebrow">Blocked in kernel</div>
          <div class="side-title mono">M1 &lt;-&gt; G1</div>
          <p class="side-note">Waiting on blocking syscall. Detached from P1 so the CPU core does not stall.</p>
        {:else}
          <div class="eyebrow">Shared runtime</div>
          <div class="side-title">Global queue + Netpoller</div>
          <p class="side-note">Network I/O parks Gs on epoll/kqueue without even blocking an OS thread.</p>
          <div class="queue">
            <span class="g-pill mono" use:info={{ kind: 'Global G', title: 'G7', body: 'Sitting in the global run queue. Ps check the global queue periodically so no goroutine starves.' }}>G7</span>
            <span class="g-pill mono" use:info={{ kind: 'Netpoller G', title: 'G8 (socket)', body: 'Parked in the netpoller waiting for bytes on a TCP socket. Uses zero OS threads while waiting.' }}>G8 (I/O)</span>
          </div>
        {/if}
      </div>
    </div>

    <div class="narration-box" aria-live="polite">
      {#key steps.index}
        <p in:fade={{ duration: dur(200) }}><strong>{scene.label}:</strong> {scene.summary}</p>
      {/key}
    </div>
  </div>
</Figure>

<style>
  .gmp {
    display: flex;
    flex-direction: column;
    gap: var(--s-4);
  }
  .lanes {
    display: grid;
    gap: var(--s-3);
  }
  @media (min-width: 760px) {
    .lanes {
      grid-template-columns: 1fr 1fr 0.85fr;
    }
  }
  .proc,
  .side-box {
    display: flex;
    flex-direction: column;
    gap: var(--s-3);
    padding: var(--s-4);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .proc.accent,
  .side-box.accent {
    border-color: var(--accent-line);
    background: var(--accent-soft);
  }
  .proc-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    border-bottom: 1px solid var(--line);
    padding-bottom: var(--s-2);
  }
  .slot-row,
  .thread-link {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .slot-label {
    font-size: var(--text-xs);
    color: var(--fg-muted);
  }
  .queue {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .g-pill,
  .m-pill {
    display: inline-flex;
    align-items: center;
    padding: 4px 9px;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-sm);
    background: var(--surface-raised);
    font-size: var(--text-xs);
    font-weight: 550;
    color: var(--fg);
  }
  :global([data-theme='dark']) .g-pill,
  :global([data-theme='dark']) .m-pill {
    background: var(--bg);
  }
  .g-pill.active,
  .m-pill.active {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent);
  }
  .g-pill.ghost {
    border-style: dashed;
    color: var(--fg-subtle);
    background: transparent;
  }
  .side-title {
    font-size: var(--text-sm);
    font-weight: 620;
  }
  .side-note {
    margin: 0;
    font-size: var(--text-xs);
    color: var(--fg-muted);
    line-height: 1.5;
  }
  .narration-box {
    padding-top: var(--s-3);
    border-top: 1px solid var(--line);
    font-size: var(--text-sm);
    color: var(--fg-muted);
    line-height: 1.6;
  }
  .narration-box p {
    margin: 0;
  }
  .narration-box strong {
    color: var(--fg);
    font-weight: 600;
  }
</style>
