import { Sun, Moon } from 'lucide-react';
import { useThemeStore } from '../store/theme.store';

/** Bouton de bascule clair/sombre pour les pages hors AppLayout (vitrine, login, register,
 * OTP, mot de passe oublié) — AppLayout a déjà le sien dans sa barre d'outils. */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggle } = useThemeStore();
  return (
    <button
      onClick={toggle}
      className={`fixed top-4 right-4 z-20 w-10 h-10 rounded-xl flex items-center justify-center transition-all glass-card ${className}`}
      style={{ color: 'rgba(var(--ink-rgb),0.6)' }}
      title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
      aria-label="Changer de thème"
    >
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}
