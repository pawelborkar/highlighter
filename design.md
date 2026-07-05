# Astute Design Specification: 'Snippet' Browser Extension UI

## 1. Overview & Architecture

This document defines the visual and interaction specifications for the **Snippet** Chrome extension. The UI is designed to be frictionless, context-aware, and fully mode-agnostic (seamlessly adapting to the user's system preferences for light or dark mode).

- **Primary Purpose:** Allow users to highlight text on any webpage, save these snippets locally with zero friction, and manage them in a structured sidebar or popup interface.
- **Storage Model:** Use `chrome.storage.local`.
- **Permissions Required:** `activeTab`, `storage`, `contextMenus` (optional).
- **Architecture:** \* **Content Script:** Injects the contextual "Save Highlight" tooltip and handles text selection.
  - **Extension UI (Popup/Sidebar):** A persistent, scrollable interface to view, manage, and summarize saved highlights.
  - **Background Service Worker:** Handles storage updates, API calls to OpenAI, and coordinates between the content script and popup.

---

## 2. Visual Language & Theme Tokens (Mode-Agnostic)

The design relies on semantic color tokens to switch flawlessly between Light and Dark modes using CSS variables and `@media (prefers-color-scheme: dark)`. The accent colors remain constant to maintain brand identity.

### 2.1. Color Palette (Semantic Tokens)

| CSS Variable         | Light Mode Value                              | Dark Mode Value              | Element Usage                                       |
| :------------------- | :-------------------------------------------- | :--------------------------- | :-------------------------------------------------- |
| `--bg-surface`       | `#FFFFFF`                                     | `#1A1A1A`                    | Main popup/sidebar background.                      |
| `--bg-card`          | `#F3F4F6` (Soft Gray)                         | `#262626`                    | List card background & Tooltip background.          |
| `--text-primary`     | `#111827` (Near Black)                        | `#FFFFFF`                    | Main body text, headers.                            |
| `--text-secondary`   | `#6B7280` (Medium Gray)                       | `#A0A0A0`                    | Source URLs, dates, plain text context in cards.    |
| `--border-subtle`    | `#E5E7EB`                                     | `transparent`                | Card borders (used in light mode for definition).   |
| `--accent-highlight` | `#FFD700`                                     | `#FFD700`                    | Webpage selections, card golden text, tooltip icon. |
| `--action-gradient`  | `linear-gradient(to right, #8000FF, #9933FF)` | `linear-gradient(...)`       | Primary 'Summarize' AI button.                      |
| `--icon-color`       | `#4B5563`                                     | `#A0A0A0`                    | Settings gear, delete trash can, generic icons.     |
| `--shadow-card`      | `0 2px 4px rgba(0,0,0,0.05)`                  | `0 4px 12px rgba(0,0,0,0.2)` | Elevation for cards and tooltips.                   |

### 2.2. Typography

- **Font Family:** _Inter_, _San Francisco_, or system `sans-serif`.
- **Body Text:** 14px (`var(--text-primary)` or `var(--text-secondary)`).
- **Header Text:** 16px (`var(--text-primary)`, bold).
- **Small / Meta Text:** 12px (`var(--text-secondary)`).
- **Border Radius:** `8px` for cards, `9999px` (pill shape) for the on-page tooltip.

---

## 3. Component Specification & Layout

### 3.1. The Contextual Tooltip (Injected Content Script)

- **Trigger:** User highlights text and releases the mouse button (`mouseup`).
- **Position:** Appears exactly 10px above the horizontally-centered bounding client rect of the selection.
- **Animation:** Quick `fade-in-up` (150ms ease-out).
- **Layout:** A small, pill-shaped floating tooltip.
  - **Background:** `var(--bg-card)`
  - **Shadow:** `var(--shadow-card)`
  - **Content:** `[ ✏️ (colored #FFD700) ] Save Highlight` (`var(--text-primary)`, 14px, medium weight).
- **Interaction:** \* Hovering shifts background slightly darker/lighter based on theme.
  - Clicking changes text to `✓ Saved` for 1 second before fading out.
  - Clicking anywhere else on the page dismisses the tooltip.

### 3.2. Main Extension UI (Popup / Sidebar)

- **Dimensions (if popup):** `360px` width, max `500px` height (scrollable area).
- **Background:** `var(--bg-surface)`.
- **Padding:** `16px` overall.

#### A. Header (Sticky Top)

- **Layout:** Flexbox, `justify-content: space-between`, `align-items: center`.
- **Left:** Extension Logo + "Snippet | Your Highlights Hub" (`var(--text-primary)`, 16px, bold).
- **Right:** Settings Gear Icon ⚙️ (`var(--icon-color)`, 18px).

#### B. The Action Bar (AI Integration)

- **Position:** Directly below header, sticky if preferred.
- **Button:** Full width, `border-radius: 8px`.
- **Background:** `var(--action-gradient)`.
- **Text:** `✨ Summarize All Notes` (White, 14px, bold).
- **Interaction:** On click, show a shimmering skeleton loader below it while fetching from OpenAI.

#### C. Highlight Cards List (Scrollable)

- **Empty State:** Elegant vector illustration + "No highlights yet. Select text on any webpage to start building your knowledge base." (`var(--text-secondary)`, center aligned).

### 3.3. Individual Highlight Card

- **Data Model Structure:**
  ```json
  {
    "id": "1671234567890",
    "url": "https://example.com/article",
    "title": "Page Title Context",
    "timestamp": "2026-07-05T12:00:00Z",
    "text": "The specifically highlighted text passage."
  }
  ```
- **Container:** `var(--bg-card)` background, `8px` border radius, `12px` padding, `16px` margin-bottom.
- **Light Mode Note:** Ensure `border: 1px solid var(--border-subtle)` is applied for contrast.
- **Layout within Card:**
  - **Header Row:** \* Left: Source URL / Title domain (`var(--text-secondary)`, 12px, truncated with ellipsis).
    - Right: Delete Trash Icon (`var(--icon-color)`, 16px).
  - **Main Text Block:** \* The exact passage highlighted (`var(--accent-highlight)` for text color, on `var(--bg-card)` background). Font size 14px, line-height 1.5.
  - **Footer Row:** Date/Time Stamp (`var(--text-secondary)`, 12px, e.g., 'Today at 12:00 PM').

---

## 4. AI Summary State

When the user clicks "Summarize All Notes":

1.  **UI Shift:** The highlights list pushes down.
2.  **Summary Card Appears:** A special card at the top with a subtle `var(--action-gradient)` border to denote AI generation.
3.  **Content:** \* Rendered markdown/bullet points from the LLM response (`var(--text-primary)`).
    - **Footer Actions:** `📋 Copy Summary` button and an `X` to dismiss.

---

## 5. Elite UX Polish (Micro-Interactions)

1.  **Optimistic UI on Deletion:** Clicking the delete icon must instantly apply a CSS slide-out-left animation and `display: none` the card while the background script updates `chrome.storage`.
2.  **Smooth Scrolling:** Use `scroll-behavior: smooth` on the main list container.
3.  **Keyboard Accessibility:** \* Add a Chrome command listener (e.g., `Cmd+Shift+S` / `Ctrl+Shift+S`) to save the active selection without clicking the tooltip.
    - Ensure all buttons and cards are focusable via keyboard (`tabindex="0"`) and have clear `:focus-visible` outlines.
