// Light or dark. Follows the system setting until the user picks one.
export type Theme = 'light' | 'dark';

const KEY = 'ai-theme';
const QUERY = '(prefers-color-scheme: dark)';
const listeners = new Set<() => void>();

// Runs in <head> before the first paint, so the page never flashes the wrong theme
export const themeScript = `(function () {
  var theme;
  try { theme = localStorage.getItem('${KEY}'); } catch (e) {}
  if (theme !== 'light' && theme !== 'dark') {
    theme = matchMedia('${QUERY}').matches ? 'dark' : 'light';
  }
  document.documentElement.dataset.theme = theme;
})();`;

// The saved choice, or the system setting if there is none
function preferred(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Storage blocked: fall back to the system setting
  }
  return window.matchMedia(QUERY).matches ? 'dark' : 'light';
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  listeners.forEach((listener) => listener());
}

export const themeStore = {
  subscribe(listener: () => void) {
    const system = window.matchMedia(QUERY);
    const onSystem = () => apply(preferred());
    // Picks up changes made in other tabs
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY || e.key === null) apply(preferred());
    };
    listeners.add(listener);
    system.addEventListener('change', onSystem);
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      system.removeEventListener('change', onSystem);
      window.removeEventListener('storage', onStorage);
    };
  },

  getSnapshot: (): Theme =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  getServerSnapshot: (): Theme => 'light',

  toggle() {
    const next: Theme = themeStore.getSnapshot() === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Storage blocked: the choice lasts until the page is closed
    }
    apply(next);
  },
};
