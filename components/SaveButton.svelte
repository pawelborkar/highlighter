<script lang="ts">
  // =====================================================
  // SaveButton.svelte — floating tooltip injected by content script
  // Rendered inside a Shadow Root for full DOM/CSS isolation
  // Design: pill-shaped, 10px above selection, fade-in-up 150ms
  // =====================================================

  interface TooltipController {
    show?: (x: number, y: number) => void;
    hide?: () => void;
    showSaved?: (x: number, y: number) => void;
  }

  interface Props {
    controller: TooltipController;
    onSave: () => Promise<void>;
  }

  let { controller, onSave }: Props = $props();

  let visible = $state(false);
  let tooltipX = $state(0);
  let tooltipY = $state(0);
  let saved = $state(false);
  let saving = $state(false);

  // Register control functions on the controller object so content.ts can call them.
  // Wrapped in $effect so closures always capture the latest reactive state signals.
  $effect(() => {
    controller.show = (x: number, y: number) => {
      tooltipX = x;
      tooltipY = y;
      visible = true;
      saved = false;
      saving = false;
    };

    controller.hide = () => {
      visible = false;
      saved = false;
      saving = false;
    };

    controller.showSaved = (x: number, y: number) => {
      tooltipX = x;
      tooltipY = y;
      visible = true;
      saved = true;
      saving = false;
      setTimeout(() => {
        visible = false;
        saved = false;
      }, 1000);
    };
  });

  async function handleSave(e: MouseEvent | KeyboardEvent) {
    e.stopPropagation(); // Prevent bubbling to document click → dismiss
    if (saving || saved) return;
    saving = true;
    try {
      await onSave();
      saved = true;
      // Show "✓ Saved" for 1 second then fade out
      setTimeout(() => {
        visible = false;
        saved = false;
      }, 1000);
    } catch {
      saving = false;
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSave(e);
    }
    if (e.key === 'Escape') {
      controller.hide?.();
    }
  }
</script>

{#if visible}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div
    class="tooltip"
    class:saved
    style="left: {tooltipX}px; top: {tooltipY}px;"
    role="button"
    tabindex="0"
    onclick={handleSave}
    onkeydown={handleKeydown}
    aria-label={saved ? 'Highlight saved' : 'Save highlight'}
  >
    {#if saved}
      <span class="icon">✓</span>
      <span class="label">Saved!</span>
    {:else if saving}
      <span class="icon spin">⟳</span>
      <span class="label">Saving…</span>
    {:else}
      <span class="icon" aria-hidden="true">✏️</span>
      <span class="label">Save Highlight?</span>
    {/if}
  </div>
{/if}

<style>
  /* Styles are scoped to the shadow root by WXT — no leakage to host page */

  :host {
    /* Host element is styled from content.ts to be a full-viewport fixed overlay */
    all: initial;
  }

  @keyframes fadeInUp {
    from {
      opacity: 0;
      transform: translateX(-50%) translateY(calc(-100% + 8px));
    }
    to {
      opacity: 1;
      transform: translateX(-50%) translateY(-100%);
    }
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .tooltip {
    position: fixed;
    pointer-events: all;
    transform: translateX(-50%) translateY(-100%);
    margin-top: -10px; /* 10px gap above selection */

    display: flex;
    align-items: center;
    gap: 7px;
    padding: 8px 16px;
    border-radius: 9999px;
    white-space: nowrap;
    cursor: pointer;
    user-select: none;

    /* Dark mode default (shadow DOM doesn't inherit prefers-color-scheme
       via CSS vars from outside; we inline both modes here) */
    background: #262626;
    color: #ffffff;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28);
    border: 1px solid rgba(255, 255, 255, 0.08);

    font-family: -apple-system, BlinkMacSystemFont, 'San Francisco', 'Segoe UI', system-ui, sans-serif;
    font-size: 13px;
    font-weight: 500;
    line-height: 1;

    animation: fadeInUp 150ms ease-out both;
    transition: background 100ms ease, box-shadow 100ms ease, transform 100ms ease;
  }

  @media (prefers-color-scheme: light) {
    .tooltip {
      background: #ffffff;
      color: #111827;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
      border: 1px solid #e5e7eb;
    }
  }

  .tooltip:hover {
    background: #363636;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.36);
  }

  @media (prefers-color-scheme: light) {
    .tooltip:hover {
      background: #f9fafb;
    }
  }

  .tooltip:focus-visible {
    outline: 2px solid #ffd700;
    outline-offset: 3px;
  }

  .tooltip.saved {
    background: #15803d; /* green success */
    color: #fff;
  }

  .icon {
    font-size: 14px;
    flex-shrink: 0;
    color: #ffd700;
  }

  .tooltip.saved .icon,
  .spin {
    color: #fff;
  }

  .spin {
    display: inline-block;
    animation: spin 0.8s linear infinite;
  }

  .label {
    font-size: 13px;
    font-weight: 500;
  }
</style>
