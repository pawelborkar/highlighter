// =====================================================
// Content script — runs on <all_urls>
// Detects text selections, mounts SaveButton tooltip via shadow root
// Handles keyboard shortcut message from background
// =====================================================
import { mount, unmount } from 'svelte';
import SaveButton from '../components/SaveButton.svelte';

interface TooltipController {
  show?: (x: number, y: number) => void;
  hide?: () => void;
  showSaved?: (x: number, y: number) => void;
}

export default defineContentScript({
  matches: ['<all_urls>'],
  cssInjectionMode: 'ui',

  async main(ctx) {
    const controller: TooltipController = {};

    // Tracks the currently selected text and its page context
    let pendingText = '';
    let pendingUrl = '';
    let pendingTitle = '';
    let pendingFavicon = '';

    // ─── Mount shadow root UI ─────────────────────────────────────────────

    const ui = await createShadowRootUi(ctx, {
      name: 'snippet-tooltip',
      position: 'overlay',
      anchor: 'body',
      append: 'last',

      onMount(container, _shadowRoot, host) {
        // Make the host a full-viewport transparent overlay so the tooltip
        // can be positioned anywhere with position: fixed inside.
        // pointer-events: none ensures the host never blocks page interaction.
        Object.assign(host.style, {
          position: 'fixed',
          top: '0',
          left: '0',
          width: '100vw',
          height: '100vh',
          pointerEvents: 'none',
          zIndex: '2147483647',
          display: 'block',
        });

        return mount(SaveButton, {
          target: container,
          props: {
            controller,
            onSave: handleSave,
          },
        });
      },

      onRemove(app) {
        if (app) unmount(app as ReturnType<typeof mount>);
      },
    });

    ui.mount();

    // ─── Save action ─────────────────────────────────────────────────────

    async function handleSave(): Promise<void> {
      if (!pendingText) return;
      await browser.runtime.sendMessage({
        type: 'SAVE_HIGHLIGHT',
        text: pendingText,
        url: pendingUrl,
        pageTitle: pendingTitle,
        favicon: pendingFavicon || undefined,
      });
    }

    // ─── Selection detection ──────────────────────────────────────────────

    function getFaviconUrl(): string {
      const link = document.querySelector<HTMLLinkElement>(
        'link[rel~="icon"], link[rel="shortcut icon"]'
      );
      if (link?.href) return link.href;
      return `${location.origin}/favicon.ico`;
    }

    function onMouseUp() {
      // Small delay so the selection is fully committed after mouseup
      requestAnimationFrame(() => {
        const selection = window.getSelection();
        const text = selection?.toString().trim() ?? '';

        if (text.length < 10) {
          controller.hide?.();
          return;
        }

        let rect: DOMRect;
        try {
          const range = selection!.getRangeAt(0);
          rect = range.getBoundingClientRect();
        } catch {
          return;
        }

        // Position tooltip 10px above the horizontal center of the selection
        const x = rect.left + rect.width / 2;
        const y = rect.top - 10; // 10px above per design.md

        pendingText = text;
        pendingUrl = location.href;
        pendingTitle = document.title;
        pendingFavicon = getFaviconUrl();

        controller.show?.(x, y);
      });
    }

    // Dismiss when clicking anywhere outside the tooltip
    function onDocumentClick() {
      // The tooltip's own click handler calls e.stopPropagation(),
      // so this listener only fires for clicks outside the tooltip.
      controller.hide?.();
    }

    // Also dismiss when selection is cleared (e.g. Escape key)
    function onSelectionChange() {
      const text = window.getSelection()?.toString().trim() ?? '';
      if (text.length < 10) {
        controller.hide?.();
      }
    }

    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('selectionchange', onSelectionChange);

    // ─── Keyboard shortcut and context menu listeners ──────────────────────

    browser.runtime.onMessage.addListener((rawMessage: unknown) => {
      const msg = rawMessage as { type?: string };
      
      if (msg.type === 'SAVE_CONFIRMATION') {
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0) return;
        let rect: DOMRect;
        try {
          const range = selection.getRangeAt(0);
          rect = range.getBoundingClientRect();
        } catch {
          return;
        }
        const x = rect.left + rect.width / 2;
        const y = rect.top - 10;
        controller.showSaved?.(x, y);
        return;
      }

      if (msg.type !== 'SAVE_SELECTION_FROM_KEYBOARD') return;

      const selection = window.getSelection();
      const text = selection?.toString().trim() ?? '';
      if (text.length < 10) return;

      let rect: DOMRect;
      try {
        const range = selection!.getRangeAt(0);
        rect = range.getBoundingClientRect();
      } catch {
        return;
      }

      const x = rect.left + rect.width / 2;
      const y = rect.top - 10;

      browser.runtime.sendMessage({
        type: 'SAVE_HIGHLIGHT',
        text,
        url: location.href,
        pageTitle: document.title,
        favicon: getFaviconUrl(),
      }).then(() => {
        controller.showSaved?.(x, y);
      }).catch(() => {});
    });

    // ─── Cleanup ──────────────────────────────────────────────────────────

    ctx.onInvalidated(() => {
      document.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('click', onDocumentClick);
      document.removeEventListener('selectionchange', onSelectionChange);
    });
  },
});
