<script lang="ts">
  // =====================================================
  // Options App.svelte — API key settings page
  // Design: clean card layout, consistent with popup tokens
  // =====================================================
  import { onMount } from 'svelte';
  import { apiKeyStorage } from '../../utils/storage';

  let apiKey = $state('');
  let saving = $state(false);
  let saveStatus = $state<'idle' | 'saved' | 'error'>('idle');
  let showKey = $state(false);
  let hasExistingKey = $state(false);

  onMount(async () => {
    const stored = await apiKeyStorage.getValue();
    if (stored) {
      apiKey = stored;
      hasExistingKey = true;
    }
  });

  async function handleSave(e: SubmitEvent) {
    e.preventDefault();
    saving = true;
    saveStatus = 'idle';
    try {
      const trimmed = apiKey.trim();
      await apiKeyStorage.setValue(trimmed || null);
      hasExistingKey = !!trimmed;
      saveStatus = 'saved';
      setTimeout(() => { saveStatus = 'idle'; }, 3000);
    } catch {
      saveStatus = 'error';
    } finally {
      saving = false;
    }
  }

  async function handleClear() {
    apiKey = '';
    await apiKeyStorage.setValue(null);
    hasExistingKey = false;
    saveStatus = 'idle';
  }
</script>

<div class="page">
  <div class="container">
    <!-- Header -->
    <header class="page-header">
      <div class="logo-row">
        <span class="logo" aria-hidden="true">✏️</span>
        <h1 class="page-title">Snippet Settings</h1>
      </div>
      <p class="page-subtitle">Configure your AI summarization settings.</p>
    </header>

    <!-- API Key Card -->
    <section class="card" aria-labelledby="api-heading">
      <div class="card-header">
        <h2 id="api-heading" class="card-title">
          <span class="card-icon" aria-hidden="true">✨</span>
          OpenAI API Key
        </h2>
        {#if hasExistingKey}
          <span class="status-badge">Configured</span>
        {/if}
      </div>

      <form onsubmit={handleSave} class="key-form" novalidate>
        <label for="api-key-input" class="field-label">
          API Key
        </label>

        <div class="input-row">
          <input
            id="api-key-input"
            type={showKey ? 'text' : 'password'}
            bind:value={apiKey}
            placeholder="sk-proj-…"
            autocomplete="off"
            spellcheck={false}
            class="key-input"
            aria-describedby="key-help"
          />
          <button
            type="button"
            class="toggle-btn"
            onclick={() => { showKey = !showKey; }}
            aria-label={showKey ? 'Hide API key' : 'Show API key'}
            title={showKey ? 'Hide' : 'Show'}
          >
            {#if showKey}
              <!-- Eye-off icon -->
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/>
                <line x1="1" y1="1" x2="23" y2="23"/>
              </svg>
            {:else}
              <!-- Eye icon -->
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
            {/if}
          </button>
        </div>

        <p id="key-help" class="field-help">
          🔒 Stored locally in <code>chrome.storage.local</code>. Only transmitted directly to
          <strong>api.openai.com</strong> — never to any third-party server.
        </p>

        <div class="form-actions">
          <button
            type="submit"
            class="save-btn"
            disabled={saving}
            aria-label="Save API key"
          >
            {#if saving}
              <span class="spin">⟳</span> Saving…
            {:else if saveStatus === 'saved'}
              ✓ Saved!
            {:else}
              Save Key
            {/if}
          </button>

          {#if hasExistingKey}
            <button
              type="button"
              class="clear-btn"
              onclick={handleClear}
              aria-label="Remove API key"
            >
              Remove Key
            </button>
          {/if}
        </div>

        {#if saveStatus === 'error'}
          <div class="error-msg" role="alert">
            Failed to save. Please try again.
          </div>
        {/if}
      </form>
    </section>

    <!-- Info Card -->
    <section class="card info-card" aria-label="How to get an API key">
      <h2 class="card-title">
        <span class="card-icon" aria-hidden="true">📖</span>
        How to get an API key
      </h2>
      <ol class="steps">
        <li>Visit <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer">platform.openai.com/api-keys</a></li>
        <li>Sign in or create an account</li>
        <li>Click <strong>Create new secret key</strong></li>
        <li>Copy the key (it starts with <code>sk-</code>) and paste it above</li>
      </ol>
      <p class="note">
        Snippet uses <strong>gpt-4o-mini</strong> which is fast and inexpensive.
        Typical usage costs a few cents per month.
      </p>
    </section>
  </div>
</div>

<style>
  /* ── Page layout ────────────────────────────────────── */
  .page {
    min-height: 100vh;
    background: var(--bg-surface);
    display: flex;
    justify-content: center;
    padding: 40px 16px;
  }

  .container {
    width: 100%;
    max-width: 540px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  /* ── Page header ──────────────────────────────────── */
  .page-header {
    margin-bottom: 4px;
  }

  .logo-row {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 6px;
  }

  .logo {
    font-size: 24px;
  }

  .page-title {
    margin: 0;
    font-size: 22px;
    font-weight: 700;
    color: var(--text-primary);
  }

  .page-subtitle {
    margin: 0;
    color: var(--text-secondary);
    font-size: 14px;
  }

  /* ── Card ─────────────────────────────────────────── */
  .card {
    background: var(--bg-card);
    border-radius: var(--border-radius-card);
    border: 1px solid var(--border-subtle);
    padding: 20px 24px;
    box-shadow: var(--shadow-card);
  }

  .card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 20px;
    gap: 12px;
  }

  .card-title {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    color: var(--text-primary);
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .card-icon {
    font-size: 17px;
  }

  .status-badge {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    padding: 3px 9px;
    border-radius: var(--border-radius-pill);
    background: rgba(34, 197, 94, 0.15);
    color: #22c55e;
    border: 1px solid rgba(34, 197, 94, 0.3);
    flex-shrink: 0;
  }

  /* ── Form ──────────────────────────────────────────── */
  .key-form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .field-label {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
    display: block;
  }

  .input-row {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .key-input {
    flex: 1;
    padding: 10px 14px;
    border-radius: var(--border-radius-card);
    border: 1px solid var(--border-subtle);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-size: 14px;
    font-family: 'SF Mono', 'Fira Code', 'Cascadia Code', monospace;
    letter-spacing: 0.04em;
    transition: border-color var(--transition-base);
    outline: none;
    min-width: 0;
  }

  .key-input:focus {
    border-color: #8000ff;
    box-shadow: 0 0 0 3px rgba(128, 0, 255, 0.15);
  }

  .key-input::placeholder {
    color: var(--text-secondary);
    font-family: -apple-system, system-ui, sans-serif;
    letter-spacing: normal;
    font-size: 13px;
  }

  .toggle-btn {
    padding: 9px;
    border-radius: var(--border-radius-card);
    border: 1px solid var(--border-subtle);
    background: var(--bg-surface);
    color: var(--icon-color);
    display: flex;
    align-items: center;
    justify-content: center;
    transition: color var(--transition-base), background var(--transition-base);
    flex-shrink: 0;
  }

  .toggle-btn:hover {
    color: var(--text-primary);
    background: var(--bg-card-hover);
  }

  .field-help {
    margin: 0;
    font-size: 12px;
    color: var(--text-secondary);
    line-height: 1.6;
  }

  .field-help code {
    font-family: 'SF Mono', 'Fira Code', monospace;
    font-size: 11px;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: 3px;
    padding: 1px 4px;
    color: var(--text-primary);
  }

  /* ── Form actions ──────────────────────────────────── */
  .form-actions {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  .save-btn {
    padding: 9px 22px;
    border-radius: var(--border-radius-pill);
    background: var(--action-gradient);
    color: #fff;
    font-size: 14px;
    font-weight: 600;
    border: none;
    cursor: pointer;
    transition: opacity var(--transition-base), transform var(--transition-base);
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 100px;
    justify-content: center;
  }

  .save-btn:hover:not(:disabled) {
    opacity: 0.9;
    transform: translateY(-1px);
  }

  .save-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    transform: none;
  }

  .clear-btn {
    padding: 9px 18px;
    border-radius: var(--border-radius-pill);
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    font-size: 13px;
    font-weight: 500;
    background: none;
    cursor: pointer;
    transition: color var(--transition-base), background var(--transition-base),
      border-color var(--transition-base);
  }

  .clear-btn:hover {
    color: #ef4444;
    border-color: rgba(239, 68, 68, 0.4);
    background: rgba(239, 68, 68, 0.06);
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .spin {
    display: inline-block;
    animation: spin 0.8s linear infinite;
  }

  .error-msg {
    padding: 8px 12px;
    border-radius: 6px;
    background: rgba(239, 68, 68, 0.1);
    color: #ef4444;
    font-size: 13px;
  }

  /* ── Info card ──────────────────────────────────────── */
  .info-card {
    padding: 20px 24px;
  }

  .info-card .card-title {
    margin-bottom: 14px;
  }

  .steps {
    margin: 0 0 14px;
    padding-left: 20px;
    color: var(--text-secondary);
    font-size: 13px;
    line-height: 2;
  }

  .steps a {
    color: #8000ff;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .steps code {
    font-family: 'SF Mono', 'Fira Code', monospace;
    font-size: 12px;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: 3px;
    padding: 1px 5px;
    color: var(--text-primary);
  }

  .note {
    margin: 0;
    font-size: 12px;
    color: var(--text-secondary);
    line-height: 1.6;
    padding: 10px 12px;
    background: var(--bg-surface);
    border-radius: 6px;
    border: 1px solid var(--border-subtle);
  }
</style>
