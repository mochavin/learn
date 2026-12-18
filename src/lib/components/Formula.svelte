<script>
  import katex from 'katex';
  import 'katex/dist/katex.min.css';

  /**
   * Renders a LaTeX math expression via KaTeX.
   * - Inline: <Formula tex={String.raw`\frac{\partial L}{\partial w}`} />
   * - Block (with optional code equivalent):
   *   <Formula display tex={String.raw`w_{\text{new}} = w - \eta \frac{\partial L}{\partial w}`} code="w_new = w - lr * (dL/dw)" />
   */
  let { tex, display = false, code = '', accent = false } = $props();

  const html = $derived(
    katex.renderToString(tex, {
      displayMode: display,
      throwOnError: false,
      strict: 'ignore',
    }),
  );
</script>

{#if display}
  <div class="math-block" class:accent>
    <div class="math-render">
      {@html html}
    </div>
    {#if code}
      <div class="math-code mono">{code}</div>
    {/if}
  </div>
{:else}
  <span class="math-inline" class:accent>{@html html}</span>
{/if}

<style>
  .math-inline {
    color: inherit;
  }
  .math-inline.accent {
    color: var(--accent);
  }
  .math-inline :global(.katex) {
    font-size: 1.04em;
  }
  .math-block {
    margin: var(--s-4) 0;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    overflow: hidden;
  }
  .math-block.accent {
    border-color: var(--accent-line);
    background: var(--accent-soft);
  }
  .math-render {
    padding: var(--s-3) var(--s-4);
    overflow-x: auto;
    color: var(--fg);
  }
  .math-block.accent .math-render {
    color: var(--accent);
  }
  .math-render :global(.katex-display) {
    margin: 0;
  }
  .math-code {
    padding: var(--s-2) var(--s-4);
    border-top: 1px solid var(--line);
    font-size: var(--text-xs);
    color: var(--fg-muted);
    overflow-x: auto;
    white-space: pre;
    background: var(--surface-raised);
  }
  :global([data-theme='dark']) .math-code {
    background: var(--bg);
  }
</style>
