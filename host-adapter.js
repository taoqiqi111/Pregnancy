// Multi-host compatibility adapter for SillyTavern, TauriTavern, Luker, and standalone preview.

export function detectHost() {
  const g = globalThis;
  if (g.TauriTavern || (g.__TAURI__ && g.SillyTavern)) {
    return {
      id: 'tauritavern',
      label: 'TauriTavern',
      version: g.TauriTavern?.version || g.__TAURI__?.version || '2.x'
    };
  }
  if (g.Luker || g.lukerHost) {
    return {
      id: 'luker',
      label: 'Luker',
      version: g.Luker?.version || g.lukerHost?.version || '2.x'
    };
  }
  if (g.SillyTavern?.getContext) {
    return {
      id: 'sillytavern',
      label: 'SillyTavern',
      version: g.SillyTavern?.version || '1.x'
    };
  }
  return {
    id: 'standalone',
    label: '独立预览环境',
    version: 'preview'
  };
}

export function getHostContext() {
  const g = globalThis;
  const host = detectHost();
  const raw =
    g.SillyTavern?.getContext?.() ||
    g.TauriTavern?.getContext?.() ||
    g.Luker?.getContext?.() ||
    g.lukerHost?.getContext?.() ||
    null;

  if (!raw) {
    return { host, available: false, raw: null };
  }

  const eventSource = raw.eventSource || raw.events || g.eventSource || null;
  const eventTypes = raw.eventTypes || raw.event_types || {};

  const setExtensionPrompt = (key, value, position = 1, depth = 0, scan = false) => {
    if (typeof raw.setExtensionPrompt === 'function') {
      return raw.setExtensionPrompt(key, value, position, depth, scan);
    }
    if (typeof g.setExtensionPrompt === 'function') {
      return g.setExtensionPrompt(key, value, position, depth, scan);
    }
    return undefined;
  };

  const saveMetadata = () => {
    if (typeof raw.saveMetadata === 'function') return raw.saveMetadata();
    if (typeof raw.saveChatDebounced === 'function') return raw.saveChatDebounced();
    if (typeof g.saveMetadata === 'function') return g.saveMetadata();
    return undefined;
  };

  const saveChat = () => {
    if (typeof raw.saveChat === 'function') return raw.saveChat();
    if (typeof raw.saveChatConditional === 'function') return raw.saveChatConditional();
    return undefined;
  };

  const notify = (msg, level = 'info') => {
    if (g.toastr && typeof g.toastr[level] === 'function') {
      g.toastr[level](msg);
      return;
    }
    if (typeof raw.showToast === 'function') {
      raw.showToast(msg, level);
    }
  };

  const findMountTarget = () => {
    if (typeof document === 'undefined') return null;
    const ids = ['extensions_settings2', 'extensions_settings', 'tauri_extensions_settings', 'luker_extensions_settings'];
    for (const id of ids) {
      const node = document.getElementById(id);
      if (node) return node;
    }
    return document.querySelector('[data-extension-settings]');
  };

  return {
    host,
    available: true,
    raw,
    chatMetadata: raw.chatMetadata || raw.chat_metadata || null,
    chat: Array.isArray(raw.chat) ? raw.chat : null,
    eventSource,
    eventTypes,
    setExtensionPrompt,
    saveMetadata,
    saveChat,
    notify,
    findMountTarget
  };
}
