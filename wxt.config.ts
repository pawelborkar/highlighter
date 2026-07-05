import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-svelte'],
  manifest: {
    name: 'Snippet',
    description: 'Save text highlights from any webpage and get AI-powered summaries.',
    permissions: ['storage', 'activeTab', 'scripting', 'contextMenus'],
    host_permissions: ['<all_urls>'],
    commands: {
      'save-highlight': {
        suggested_key: {
          default: 'Ctrl+Shift+S',
          mac: 'Command+Shift+S',
        },
        description: 'Save the current text selection as a highlight',
      },
    },
    action: {
      default_title: 'Snippet',
      default_icon: {
        '16': 'icon.svg',
        '48': 'icon.svg',
        '128': 'icon.svg',
      },
    },
    icons: {
      '16': 'icon.svg',
      '48': 'icon.svg',
      '128': 'icon.svg',
    },
  },
});
