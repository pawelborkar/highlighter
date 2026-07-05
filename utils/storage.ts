// =====================================================
// Centralized storage item definitions
// Single source of truth — shared by background, popup, and options
// =====================================================
import type { Highlight } from './types';

/**
 * All saved highlights, stored as a JSON array.
 * Writes are always done from the background service worker.
 * Reads can happen from any context.
 */
export const highlightsStorage = storage.defineItem<Highlight[]>('local:highlights', {
  fallback: [],
});

/**
 * User's OpenAI API key — stored locally, never leaves the device
 * except when calling api.openai.com from the background worker.
 */
export const apiKeyStorage = storage.defineItem<string | null>('local:openaiApiKey', {
  fallback: null,
});
