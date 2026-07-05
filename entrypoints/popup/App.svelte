<script lang="ts">
  // =====================================================
  // Popup App.svelte — 360×500px, sticky header + action bar
  // Design follows design.md exactly:
  //  - Header: "Snippet | Your Highlights Hub" + ⚙️
  //  - Action bar: "✨ Summarize All Notes" (gradient button)
  //  - Scrollable card list
  //  - Empty state with illustration
  //  - AI summary card at top (gradient border, copy + dismiss)
  // =====================================================
  import { onMount } from 'svelte';
  import type { Highlight } from '../../utils/types';
  import HighlightCard from '../../components/HighlightCard.svelte';

  // ── State ──────────────────────────────────────────────────────────────────
  let highlights = $state<Highlight[]>([]);
  let loading = $state(true);
  let loadError = $state('');
  let activeTabUrl = $state('');

  // Summarize All state
  let summarizingAll = $state(false);
  let allSummary = $state('');
  let allSummaryError = $state('');
  let showAllSummary = $state(false);
  let copied = $state(false);

  // ── Lifecycle ──────────────────────────────────────────────────────────────
  onMount(async () => {
    await loadHighlights();
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      if (tabs[0]?.url) {
        activeTabUrl = tabs[0].url;
      }
    } catch (e) {
      console.error('Error querying active tab:', e);
    }
  });

  // ── Data loaders ───────────────────────────────────────────────────────────
  async function loadHighlights() {
    loading = true;
    loadError = '';
    try {
      const res = await browser.runtime.sendMessage({ type: 'GET_HIGHLIGHTS' }) as {
        highlights?: Highlight[];
      };
      highlights = res.highlights ?? [];
    } catch {
      loadError = 'Could not load highlights. Please try reopening the popup.';
    } finally {
      loading = false;
    }
  }

  // ── Delete ─────────────────────────────────────────────────────────────────
  function handleDelete(id: string) {
    // Immediately remove from state — card's 280ms animation already played
    highlights = highlights.filter((h) => h.id !== id);
    // Fire-and-forget storage update
    browser.runtime.sendMessage({ type: 'DELETE_HIGHLIGHT', id }).catch(() => {});
  }

  // ── Per-card Summarize ─────────────────────────────────────────────────────
  async function handleSummarize(id: string): Promise<void> {
    const res = await browser.runtime.sendMessage({
      type: 'SUMMARIZE_HIGHLIGHT',
      id,
    }) as { summary?: string; error?: string };

    if (res.error) throw new Error(res.error);

    // Update highlight in state so the card re-renders with cached summary
    highlights = highlights.map((h) =>
      h.id === id ? { ...h, summary: res.summary } : h
    );
  }

  // ── Summarize All ──────────────────────────────────────────────────────────
  async function handleSummarizeAll() {
    if (summarizingAll) return;
    summarizingAll = true;
    allSummaryError = '';

    try {
      const res = await browser.runtime.sendMessage({ type: 'SUMMARIZE_ALL' }) as {
        summary?: string;
        error?: string;
      };

      if (res.error) {
        allSummaryError = res.error;
      } else {
        allSummary = res.summary ?? '';
        showAllSummary = true;
      }
    } catch {
      allSummaryError = 'Network error. Please try again.';
    } finally {
      summarizingAll = false;
    }
  }

  // ── Copy all summary ───────────────────────────────────────────────────────
  async function copyAllSummary() {
    try {
      await navigator.clipboard.writeText(allSummary);
      copied = true;
      setTimeout(() => { copied = false; }, 2000);
    } catch {
      // Clipboard not available
    }
  }

  function dismissAllSummary() {
    showAllSummary = false;
    allSummary = '';
    allSummaryError = '';
  }

  // ── Options ────────────────────────────────────────────────────────────────
  function openOptions() {
    browser.runtime.openOptionsPage();
  }
</script>

<div class="app">
  <!-- ── Sticky Header ──────────────────────────────────────── -->
  <header class="header">
    <div class="header-left">
      <span class="logo" aria-hidden="true">✏️</span>
      <h1 class="title">
        Snippet
        <span class="subtitle">| Your Highlights Hub</span>
      </h1>
    </div>
    <button
      class="settings-btn"
      onclick={openOptions}
      aria-label="Open Settings"
      title="Settings"
      tabindex="0"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="3"/>
        <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>
      </svg>
    </button>
  </header>

  <!-- ── Sticky Action Bar ──────────────────────────────────── -->
  {#if highlights.length > 0 || loading}
    <div class="action-bar">
      <button
        class="summarize-all-btn"
        onclick={handleSummarizeAll}
        disabled={summarizingAll || highlights.length === 0}
        aria-label="Summarize all highlights with AI"
      >
        {#if summarizingAll}
          <span class="btn-spinner">⟳</span>
          Summarizing…
        {:else}
          ✨ Summarize All Notes
        {/if}
      </button>
    </div>
  {/if}

  <!-- ── Scrollable Content ────────────────────────────────── -->
  <main class="content" id="content-list">
    {#if loading}
      <!-- Skeleton placeholders -->
      <div class="skeleton-card skeleton"></div>
      <div class="skeleton-card skeleton" style="opacity:0.6"></div>
      <div class="skeleton-card skeleton" style="opacity:0.35"></div>

    {:else if loadError}
      <div class="error-state" role="alert">
        <p>{loadError}</p>
        <button class="retry-btn" onclick={loadHighlights}>Retry</button>
      </div>

    {:else if highlights.length === 0}
      <!-- Empty state -->
      <div class="empty-state">
        <svg class="empty-icon" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <!-- Page -->
          <rect x="20" y="12" width="72" height="90" rx="6" stroke="currentColor" stroke-width="2.5" opacity="0.25"/>
          <!-- Lines of text -->
          <rect x="33" y="30" width="46" height="5" rx="2.5" fill="currentColor" opacity="0.15"/>
          <rect x="33" y="42" width="38" height="5" rx="2.5" fill="currentColor" opacity="0.15"/>
          <!-- Highlighted line -->
          <rect x="33" y="54" width="42" height="5" rx="2.5" fill="#FFD700" opacity="0.55"/>
          <rect x="33" y="66" width="35" height="5" rx="2.5" fill="currentColor" opacity="0.15"/>
          <rect x="33" y="78" width="46" height="5" rx="2.5" fill="currentColor" opacity="0.15"/>
          <!-- Pen badge -->
          <circle cx="88" cy="88" r="20" fill="var(--bg-surface)" stroke="var(--border-subtle)" stroke-width="1.5"/>
          <text x="88" y="96" text-anchor="middle" font-size="20" fill="#FFD700">✏️</text>
        </svg>
        <p class="empty-title">No highlights yet</p>
        <p class="empty-subtitle">Select text on any webpage to start building your knowledge base.</p>
        <p class="empty-hint">Tip: use <kbd>⌘+Shift+S</kbd> to save without clicking</p>
      </div>

    {:else}
      <!-- All Summary card -->
      {#if showAllSummary}
        <div class="all-summary-card" role="region" aria-label="AI summary of all highlights">
          <div class="all-summary-header">
            <span class="ai-badge">✨ AI Summary</span>
            <div class="all-summary-actions">
              <button class="copy-btn" onclick={copyAllSummary} aria-label="Copy summary">
                {copied ? '✓ Copied' : '📋 Copy'}
              </button>
              <button class="dismiss-btn" onclick={dismissAllSummary} aria-label="Dismiss summary">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </div>
          <p class="all-summary-text">{allSummary}</p>
        </div>
      {/if}

      <!-- Summarize All error banner -->
      {#if allSummaryError}
        <div class="error-banner" role="alert">
          {allSummaryError}
          {#if allSummaryError.includes('API key')}
            &nbsp;<button class="inline-link" onclick={openOptions}>Open Settings</button>
          {/if}
        </div>
      {/if}

      <!-- Summary skeleton while loading -->
      {#if summarizingAll}
        <div class="skeleton-summary skeleton"></div>
      {/if}

      <!-- Highlight cards -->
      {#each highlights as highlight (highlight.id)}
        <HighlightCard
          {highlight}
          {activeTabUrl}
          onDelete={() => handleDelete(highlight.id)}
          onSummarize={() => handleSummarize(highlight.id)}
        />
      {/each}
    {/if}
  </main>
</div>

<style>
  /* ── App shell (360×500 per design.md) ──────────────────── */
  .app {
    width: 360px;
    height: 500px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--bg-surface);
  }

  /* ── Header ─────────────────────────────────────────────── */
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px;
    border-bottom: 1px solid var(--border-subtle);
    background: var(--bg-surface);
    flex-shrink: 0;
    gap: 8px;
  }

  .header-left {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .logo {
    font-size: 18px;
    flex-shrink: 0;
  }

  .title {
    font-size: 15px;
    font-weight: 700;
    color: var(--text-primary);
    margin: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1;
  }

  .subtitle {
    font-weight: 400;
    color: var(--text-secondary);
    font-size: 13px;
  }

  .settings-btn {
    color: var(--icon-color);
    padding: 5px;
    border-radius: 6px;
    flex-shrink: 0;
    transition: color var(--transition-base), background var(--transition-base);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .settings-btn:hover {
    color: var(--text-primary);
    background: var(--bg-card);
  }

  /* ── Action bar ─────────────────────────────────────────── */
  .action-bar {
    padding: 12px 16px;
    border-bottom: 1px solid var(--border-subtle);
    background: var(--bg-surface);
    flex-shrink: 0;
  }

  .summarize-all-btn {
    width: 100%;
    padding: 9px 16px;
    border-radius: var(--border-radius-card);
    background: var(--action-gradient);
    color: #ffffff;
    font-size: 14px;
    font-weight: 600;
    letter-spacing: 0.01em;
    border: none;
    cursor: pointer;
    transition: opacity var(--transition-base), transform var(--transition-base);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }

  .summarize-all-btn:hover:not(:disabled) {
    opacity: 0.9;
    transform: translateY(-1px);
  }

  .summarize-all-btn:active:not(:disabled) {
    transform: translateY(0);
    opacity: 1;
  }

  .summarize-all-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .btn-spinner {
    display: inline-block;
    animation: spin 0.8s linear infinite;
  }

  /* ── Scrollable content ──────────────────────────────────── */
  .content {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 12px 16px 16px;
    scroll-behavior: smooth;
  }

  .content::-webkit-scrollbar {
    width: 4px;
  }

  .content::-webkit-scrollbar-track {
    background: transparent;
  }

  .content::-webkit-scrollbar-thumb {
    background: var(--border-subtle);
    border-radius: 2px;
  }

  /* ── Skeleton ────────────────────────────────────────────── */
  .skeleton-card {
    height: 100px;
    border-radius: var(--border-radius-card);
    margin-bottom: 10px;
  }

  .skeleton-summary {
    height: 80px;
    border-radius: var(--border-radius-card);
    margin-bottom: 12px;
  }

  /* ── Empty state ─────────────────────────────────────────── */
  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 32px 20px;
    text-align: center;
  }

  .empty-icon {
    width: 90px;
    height: 90px;
    color: var(--text-secondary);
    margin-bottom: 16px;
    opacity: 0.7;
  }

  .empty-title {
    margin: 0 0 6px;
    font-size: 15px;
    font-weight: 600;
    color: var(--text-primary);
  }

  .empty-subtitle {
    margin: 0 0 12px;
    font-size: 13px;
    color: var(--text-secondary);
    max-width: 240px;
    line-height: 1.5;
  }

  .empty-hint {
    margin: 0;
    font-size: 12px;
    color: var(--text-secondary);
    opacity: 0.75;
  }

  kbd {
    font-family: inherit;
    font-size: 11px;
    padding: 1px 5px;
    border-radius: 4px;
    border: 1px solid var(--border-subtle);
    background: var(--bg-card);
    color: var(--text-primary);
  }

  /* ── All Summary card ────────────────────────────────────── */
  .all-summary-card {
    padding: 12px;
    border-radius: var(--border-radius-card);
    border: 1px solid transparent;
    background:
      linear-gradient(var(--bg-card), var(--bg-card)) padding-box,
      var(--action-gradient) border-box;
    margin-bottom: 12px;
    animation: slideDown 200ms ease-out both;
  }

  @keyframes slideDown {
    from { opacity: 0; transform: translateY(-8px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .all-summary-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
    gap: 8px;
  }

  .ai-badge {
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    background: var(--action-gradient);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .all-summary-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .copy-btn {
    font-size: 12px;
    font-weight: 500;
    color: var(--text-secondary);
    padding: 2px 8px;
    border-radius: 4px;
    transition: color var(--transition-base), background var(--transition-base);
  }

  .copy-btn:hover {
    color: var(--text-primary);
    background: var(--bg-card-hover);
  }

  .dismiss-btn {
    color: var(--icon-color);
    padding: 3px;
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: color var(--transition-base), background var(--transition-base);
  }

  .dismiss-btn:hover {
    color: var(--text-primary);
    background: var(--bg-card-hover);
  }

  .all-summary-text {
    margin: 0;
    font-size: 13px;
    color: var(--text-primary);
    line-height: 1.6;
    white-space: pre-line;
  }

  /* ── Error states ────────────────────────────────────────── */
  .error-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 32px 16px;
    text-align: center;
    color: var(--text-secondary);
    font-size: 13px;
  }

  .retry-btn {
    padding: 6px 16px;
    border-radius: var(--border-radius-pill);
    border: 1px solid var(--border-subtle);
    color: var(--text-primary);
    font-size: 13px;
    transition: background var(--transition-base);
  }

  .retry-btn:hover {
    background: var(--bg-card);
  }

  .error-banner {
    padding: 9px 12px;
    border-radius: 6px;
    background: rgba(239, 68, 68, 0.1);
    color: #ef4444;
    font-size: 13px;
    margin-bottom: 12px;
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .inline-link {
    color: #ef4444;
    text-decoration: underline;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
  }
</style>
