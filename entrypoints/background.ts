// =====================================================
// Background service worker
// The ONLY place that reads/writes storage and calls OpenAI.
// MV3: ephemeral — no in-memory state, always reads from storage.
// =====================================================
import { highlightsStorage, apiKeyStorage } from '../utils/storage';
import type {
  ExtMessage,
  Highlight,
  SummarizeResult,
} from '../utils/types';

export default defineBackground(() => {
  // ─── Message handler ─────────────────────────────────────────────────────

  browser.runtime.onMessage.addListener(
    (rawMessage: unknown, _sender, sendResponse) => {
      const message = rawMessage as ExtMessage;
      handleMessage(message).then(sendResponse).catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        sendResponse({ error: msg });
      });
      return true; // Keep message channel open for async response
    }
  );

  async function handleMessage(message: ExtMessage): Promise<unknown> {
    switch (message.type) {
      case 'SAVE_HIGHLIGHT': {
        const highlights = await highlightsStorage.getValue();
        const newHighlight: Highlight = {
          id: crypto.randomUUID(),
          text: message.text,
          url: message.url,
          pageTitle: message.pageTitle,
          createdAt: Date.now(),
          ...(message.favicon ? { favicon: message.favicon } : {}),
        };
        await highlightsStorage.setValue([newHighlight, ...highlights]);
        return { ok: true };
      }

      case 'GET_HIGHLIGHTS': {
        const highlights = await highlightsStorage.getValue();
        return { highlights: sortByDate(highlights) };
      }

      case 'DELETE_HIGHLIGHT': {
        const highlights = await highlightsStorage.getValue();
        const updated = highlights.filter((h) => h.id !== message.id);
        await highlightsStorage.setValue(updated);
        return { highlights: sortByDate(updated) };
      }

      case 'SUMMARIZE_HIGHLIGHT': {
        const apiKey = await apiKeyStorage.getValue();
        if (!apiKey) {
          return { error: 'Add your OpenAI API key in Settings.' } satisfies SummarizeResult;
        }

        const highlights = await highlightsStorage.getValue();
        const highlight = highlights.find((h) => h.id === message.id);
        if (!highlight) {
          return { error: 'Highlight not found.' } satisfies SummarizeResult;
        }

        // Return cached summary if available
        if (highlight.summary) {
          return { summary: highlight.summary } satisfies SummarizeResult;
        }

        const result = await callOpenAI(
          apiKey,
          'You are a concise summarizer. Summarize the following text in 2–3 clear, informative sentences.',
          highlight.text,
          180
        );

        if ('summary' in result) {
          // Cache the summary on the highlight record
          const updated = highlights.map((h) =>
            h.id === message.id ? { ...h, summary: result.summary } : h
          );
          await highlightsStorage.setValue(updated);
        }

        return result;
      }

      case 'SUMMARIZE_ALL': {
        const apiKey = await apiKeyStorage.getValue();
        if (!apiKey) {
          return { error: 'Add your OpenAI API key in Settings.' } satisfies SummarizeResult;
        }

        const highlights = await highlightsStorage.getValue();
        if (highlights.length === 0) {
          return { error: 'No highlights to summarize.' } satisfies SummarizeResult;
        }

        const combined = sortByDate(highlights)
          .map((h, i) => `${i + 1}. "${h.text}"\n   Source: ${h.pageTitle}`)
          .join('\n\n');

        return callOpenAI(
          apiKey,
          'You are a concise knowledge synthesizer. Identify the key themes and insights from the following highlighted passages and summarize them in 3–5 bullet points. Start each bullet with "• ".',
          combined,
          400
        );
      }

      case 'SAVE_SELECTION_FROM_KEYBOARD': {
        // This message goes content → background, then background handles nothing
        // (it's actually sent background → content via tabs.sendMessage, handled in content.ts)
        return { ok: true };
      }
    }
  }

  // ─── Keyboard shortcut ──────────────────────────────────────────────────

  browser.commands.onCommand.addListener(async (command) => {
    if (command !== 'save-highlight') return;

    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    if (tab?.id == null) return;

    try {
      await browser.tabs.sendMessage(tab.id, {
        type: 'SAVE_SELECTION_FROM_KEYBOARD',
      });
    } catch {
      // Content script not loaded on this page (e.g. chrome:// urls) — silently ignore
    }
  });

  // ─── Context Menu ───────────────────────────────────────────────────────

  browser.runtime.onInstalled.addListener(() => {
    browser.contextMenus.create({
      id: 'save-highlight-menu',
      title: 'Save Highlight',
      contexts: ['selection'],
    });
  });

  browser.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId !== 'save-highlight-menu') return;
    if (!info.selectionText || tab?.id == null) return;

    try {
      const highlights = await highlightsStorage.getValue();
      const newHighlight: Highlight = {
        id: crypto.randomUUID(),
        text: info.selectionText.trim(),
        url: tab.url ?? '',
        pageTitle: tab.title ?? '',
        createdAt: Date.now(),
        ...(tab.favIconUrl ? { favicon: tab.favIconUrl } : {}),
      };
      await highlightsStorage.setValue([newHighlight, ...highlights]);

      // Notify content script to show visual confirmation
      await browser.tabs.sendMessage(tab.id, {
        type: 'SAVE_CONFIRMATION',
      });
    } catch {
      // Content script not loaded or tab closed — ignore
    }
  });
});

// ─── OpenAI helper ─────────────────────────────────────────────────────────

async function callOpenAI(
  apiKey: string,
  systemPrompt: string,
  userContent: string,
  maxTokens: number
): Promise<SummarizeResult> {
  let response: Response;
  try {
    response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent },
        ],
        max_tokens: maxTokens,
      }),
    });
  } catch {
    return { error: 'Network error. Check your connection and try again.' };
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as {
      error?: { message?: string };
    };
    const msg = body?.error?.message ?? `OpenAI API error (HTTP ${response.status})`;
    return { error: msg };
  }

  const data = await response.json() as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const summary = data.choices?.[0]?.message?.content?.trim() ?? '';
  return { summary };
}

function sortByDate(highlights: Highlight[]): Highlight[] {
  return [...highlights].sort((a, b) => b.createdAt - a.createdAt);
}
