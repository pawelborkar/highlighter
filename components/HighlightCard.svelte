<script lang="ts">
  // =====================================================
  // HighlightCard.svelte — individual highlight card in popup
  // Features:
  //  - Golden text (design.md accent-highlight)
  //  - Favicon + source domain link
  //  - Expand/collapse for long text
  //  - Optimistic slide-out-left deletion animation (280ms)
  //  - Per-card Summarize button with loading + cached display
  // =====================================================
  import type { Highlight } from '../utils/types';

  interface Props {
    highlight: Highlight;
    onDelete: () => void;
    onSummarize: () => Promise<void>;
  }

  let { highlight, onDelete, onSummarize }: Props = $props();

  let deleting = $state(false);
  let expanded = $state(false);
  let summarizing = $state(false);
  let summaryError = $state('');

  const isLong = $derived(highlight.text.length > 220);
  const displayText = $derived(
    isLong && !expanded ? highlight.text.slice(0, 220) + '…' : highlight.text
  );

  const domain = $derived(() => {
    try {
      return new URL(highlight.url).hostname.replace(/^www\./, '');
    } catch {
      return highlight.url;
    }
  });

  const formattedDate = $derived(formatDate(highlight.createdAt));

  function formatDate(ts: number): string {
    const d = new Date(ts);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);

    const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (isToday) return `Today at ${time}`;
    if (d.toDateString() === yesterday.toDateString()) return `Yesterday at ${time}`;
    return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  }

  async function handleDelete() {
    if (deleting) return;
    deleting = true;
    // CSS transition plays for 280ms, then we call onDelete
    await new Promise<void>((r) => setTimeout(r, 280));
    onDelete();
  }

  async function handleSummarize() {
    if (summarizing || highlight.summary) return;
    summarizing = true;
    summaryError = '';
    try {
      await onSummarize();
      // highlight.summary will be updated by parent via reactive props
    } catch (err) {
      summaryError = err instanceof Error ? err.message : 'Failed to summarize. Try again.';
    } finally {
      summarizing = false;
    }
  }

  function handleKeyDeleteDown(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleDelete(); }
  }
</script>

<article
  class="card"
  class:deleting
  aria-label="Highlight from {highlight.pageTitle}"
>
  <!-- ── Header row: source + delete ──────────────────────────── -->
  <div class="card-header">
    <a
      href={highlight.url}
      target="_blank"
      rel="noopener noreferrer"
      class="source-link"
      title={highlight.pageTitle}
    >
      {#if highlight.favicon}
        <img
          src={highlight.favicon}
          alt=""
          class="favicon"
          width="12"
          height="12"
          loading="lazy"
          onerror={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
        />
      {/if}
      <span class="source-domain">{domain()}</span>
    </a>

    <button
      class="icon-btn delete-btn"
      onclick={handleDelete}
      onkeydown={handleKeyDeleteDown}
      disabled={deleting}
      aria-label="Delete highlight"
      title="Delete"
      tabindex="0"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="3 6 5 6 21 6"/>
        <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
        <path d="M10 11v6M14 11v6"/>
        <path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
      </svg>
    </button>
  </div>

  <!-- ── Main text block ──────────────────────────────────────── -->
  <div class="card-body">
    <p class="highlight-text">{displayText}</p>
    {#if isLong}
      <button
        class="expand-btn"
        onclick={() => { expanded = !expanded; }}
        aria-expanded={expanded}
      >
        {expanded ? 'Show less ↑' : 'Show more ↓'}
      </button>
    {/if}
  </div>

  <!-- ── Footer row: timestamp + summarize ───────────────────── -->
  <div class="card-footer">
    <time class="timestamp" datetime={new Date(highlight.createdAt).toISOString()}>
      {formattedDate}
    </time>

    <button
      class="summarize-btn"
      class:summarized={!!highlight.summary}
      onclick={handleSummarize}
      disabled={summarizing || !!highlight.summary}
      aria-label={highlight.summary ? 'Summary available' : 'Summarize this highlight with AI'}
      title={highlight.summary ? 'Already summarized' : 'Summarize with AI'}
      tabindex="0"
    >
      {#if summarizing}
        <span class="spin-icon">⟳</span> Summarizing…
      {:else if highlight.summary}
        ✓ Summarized
      {:else}
        ✨ Summarize
      {/if}
    </button>
  </div>

  <!-- ── AI summary block ─────────────────────────────────────── -->
  {#if highlight.summary}
    <div class="summary-block" role="note" aria-label="AI summary">
      <span class="summary-label">AI Summary</span>
      <p class="summary-text">{highlight.summary}</p>
    </div>
  {/if}

  {#if summaryError}
    <div class="error-msg" role="alert">{summaryError}</div>
  {/if}
</article>

<style>
  /* ── Card container ──────────────────────────────────── */
  .card {
    background: var(--bg-card);
    border-radius: var(--border-radius-card);
    border: 1px solid var(--border-subtle);
    padding: 12px;
    margin-bottom: 10px;
    box-shadow: var(--shadow-card);
    transition:
      transform 280ms cubic-bezier(0.4, 0, 0.6, 1),
      opacity 280ms cubic-bezier(0.4, 0, 0.6, 1),
      box-shadow var(--transition-base);
  }

  .card:hover {
    box-shadow: var(--shadow-card-hover);
  }

  /* Slide-out-left deletion animation */
  .card.deleting {
    transform: translateX(-110%);
    opacity: 0;
    pointer-events: none;
  }

  /* ── Header row ─────────────────────────────────────── */
  .card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
  }

  .source-link {
    display: flex;
    align-items: center;
    gap: 5px;
    color: var(--text-secondary);
    font-size: 12px;
    text-decoration: none;
    max-width: calc(100% - 32px);
    transition: color var(--transition-base);
  }

  .source-link:hover {
    color: var(--text-primary);
  }

  .favicon {
    border-radius: 2px;
    flex-shrink: 0;
    object-fit: contain;
  }

  .source-domain {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .icon-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 4px;
    border-radius: 4px;
    color: var(--icon-color);
    background: none;
    border: none;
    cursor: pointer;
    transition: color var(--transition-base), background var(--transition-base);
    flex-shrink: 0;
  }

  .delete-btn:hover:not(:disabled) {
    color: #ef4444;
    background: rgba(239, 68, 68, 0.1);
  }

  .delete-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  /* ── Main text block ───────────────────────────────── */
  .card-body {
    margin-bottom: 10px;
  }

  .highlight-text {
    margin: 0;
    color: var(--accent-highlight); /* #FFD700 golden per design.md */
    font-size: 14px;
    line-height: 1.55;
    word-break: break-word;
  }

  .expand-btn {
    margin-top: 5px;
    color: var(--text-secondary);
    font-size: 12px;
    font-weight: 500;
    background: none;
    border: none;
    padding: 0;
    cursor: pointer;
    transition: color var(--transition-base);
  }

  .expand-btn:hover {
    color: var(--text-primary);
  }

  /* ── Footer row ─────────────────────────────────────── */
  .card-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }

  .timestamp {
    color: var(--text-secondary);
    font-size: 12px;
    flex-shrink: 0;
  }

  .summarize-btn {
    font-size: 12px;
    font-weight: 500;
    padding: 4px 10px;
    border-radius: var(--border-radius-pill);
    border: 1px solid transparent;
    background: linear-gradient(var(--bg-card), var(--bg-card)) padding-box,
      var(--action-gradient) border-box;
    color: var(--text-primary);
    cursor: pointer;
    transition: opacity var(--transition-base), background var(--transition-base);
    white-space: nowrap;
  }

  .summarize-btn:hover:not(:disabled) {
    background: var(--action-gradient);
    color: #fff;
  }

  .summarize-btn.summarized {
    border-color: #22c55e;
    background: linear-gradient(var(--bg-card), var(--bg-card)) padding-box,
      linear-gradient(to right, #16a34a, #22c55e) border-box;
    color: #22c55e;
    cursor: default;
    opacity: 0.8;
  }

  .summarize-btn:disabled {
    cursor: not-allowed;
  }

  .spin-icon {
    display: inline-block;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  /* ── AI summary block ────────────────────────────────── */
  .summary-block {
    margin-top: 10px;
    padding: 10px 12px;
    border-radius: 6px;
    background: linear-gradient(var(--bg-card), var(--bg-card)) padding-box,
      var(--action-gradient) border-box;
    border: 1px solid transparent;
  }

  .summary-label {
    display: block;
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    background: var(--action-gradient);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    margin-bottom: 5px;
  }

  .summary-text {
    margin: 0;
    color: var(--text-primary);
    font-size: 13px;
    line-height: 1.55;
  }

  /* ── Error message ───────────────────────────────────── */
  .error-msg {
    margin-top: 8px;
    padding: 7px 10px;
    border-radius: 6px;
    background: rgba(239, 68, 68, 0.1);
    color: #ef4444;
    font-size: 12px;
    line-height: 1.4;
  }
</style>
