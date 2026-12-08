import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';
import { themeStore } from '../lib/theme';

// Switches between light and dark; the icon shows what a click will switch to
export default function ThemeToggle({ className }: { className: string }) {
  const theme = useSyncExternalStore(
    themeStore.subscribe,
    themeStore.getSnapshot,
    themeStore.getServerSnapshot,
  );
  const label = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  const Icon = theme === 'dark' ? Sun : Moon;

  return (
    <button
      type="button"
      onClick={themeStore.toggle}
      aria-label={label}
      title={label}
      className={className}
    >
      <Icon aria-hidden="true" strokeWidth={1.5} className="size-4.5 shrink-0" />
    </button>
  );
}
