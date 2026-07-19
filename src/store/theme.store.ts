import { create } from 'zustand';

type Theme = 'dark' | 'light';

function apply(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.body.setAttribute('data-theme', theme);
}

export const useThemeStore = create<{
  theme: Theme;
  toggle: () => void;
}>((set, get) => {
  const saved = (localStorage.getItem('ft_theme') as Theme) ?? 'dark';
  apply(saved);
  return {
    theme: saved,
    toggle() {
      const next: Theme = get().theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('ft_theme', next);
      apply(next);
      set({ theme: next });
    },
  };
});
