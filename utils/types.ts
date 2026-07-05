// =====================================================
// Shared data model and message types
// Used by background, popup, options, and content scripts
// =====================================================

/** A saved text highlight with optional AI summary */
export interface Highlight {
  id: string;         // crypto.randomUUID()
  text: string;       // The selected text
  url: string;        // Page URL
  pageTitle: string;  // document.title
  favicon?: string;   // Favicon URL (best-effort)
  createdAt: number;  // Date.now()
  summary?: string;   // Cached AI summary
}

// ─── Messages: popup/content → background ────────────────────────────────────

export type ExtMessage =
  | SaveHighlightMsg
  | GetHighlightsMsg
  | DeleteHighlightMsg
  | SummarizeHighlightMsg
  | SummarizeAllMsg
  | SaveSelectionFromKeyboardMsg;

export interface SaveHighlightMsg {
  type: 'SAVE_HIGHLIGHT';
  text: string;
  url: string;
  pageTitle: string;
  favicon?: string;
}

export interface GetHighlightsMsg {
  type: 'GET_HIGHLIGHTS';
}

export interface DeleteHighlightMsg {
  type: 'DELETE_HIGHLIGHT';
  id: string;
}

export interface SummarizeHighlightMsg {
  type: 'SUMMARIZE_HIGHLIGHT';
  id: string;
}

export interface SummarizeAllMsg {
  type: 'SUMMARIZE_ALL';
}

/** Sent from background → content script on keyboard shortcut */
export interface SaveSelectionFromKeyboardMsg {
  type: 'SAVE_SELECTION_FROM_KEYBOARD';
}

// ─── Responses ───────────────────────────────────────────────────────────────

export interface OkResponse { ok: true }
export interface HighlightsResponse { highlights: Highlight[] }
export interface SummaryResponse { summary: string }
export interface ErrorResponse { error: string }

export type SummarizeResult = SummaryResponse | ErrorResponse;
