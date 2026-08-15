import { create } from 'zustand';
import type { User, UserRole } from '../types';

const store = sessionStorage;

interface AuthStore {
  user:  User | null;
  token: string | null;
  login:          (token: string, user: User, refreshToken?: string) => void;
  logout:         () => void;
  init:           () => void;
  refreshSession: () => Promise<void>;
}

function decodeJwt(token: string): Record<string, unknown> | null {
  try { return JSON.parse(atob(token.split('.')[1])); }
  catch { return null; }
}

/** Timer de déconnexion automatique à l'expiration du token — reprogrammé à chaque login/refresh. */
let expiryTimer: ReturnType<typeof setTimeout> | null = null;

function clearExpiryTimer() {
  if (expiryTimer) { clearTimeout(expiryTimer); expiryTimer = null; }
}

/**
 * Programme une tentative de rafraîchissement silencieux juste avant l'expiration du token JWT
 * (basé sur son claim "exp"), pour déconnecter automatiquement même si l'utilisateur reste
 * inactif sur la même page (sans ça, seul un appel API en échec déclenchait la déconnexion).
 */
function scheduleExpiry(token: string, onExpire: () => void) {
  clearExpiryTimer();
  const payload = decodeJwt(token);
  const exp = payload?.['exp'] as number | undefined;
  if (!exp) return;
  const msUntilExpiry = exp * 1000 - Date.now() - 5_000; // 5s de marge
  if (msUntilExpiry <= 0) {
    onExpire();
    return;
  }
  // setTimeout est plafonné à ~24.8 jours ; le token expire bien avant, mais on protège quand même.
  expiryTimer = setTimeout(onExpire, Math.min(msUntilExpiry, 2_147_483_000));
}

export function userFromToken(token: string): User | null {
  const p = decodeJwt(token);
  if (!p) return null;
  return {
    id:            p['sub']       as string,
    firstName:     p['firstName'] as string | undefined,
    lastName:      p['lastName']  as string | undefined,
    phone:         (p['phone']    as string) ?? '',
    email:         p['email']     as string | undefined,
    role:          p['role']      as UserRole,
    tenantId:      p['tenantId']  as string | undefined,
    phoneVerified: true,
    active:        true,
    mustChangePassword: p['mustChangePassword'] as boolean | undefined,
  };
}

// Hydratation synchrone dès la création du store, au chargement du module (donc avant le tout
// premier rendu de React). Sans ça, user/token valaient null le temps qu'un useEffect dans
// App.tsx appelle init() : ProtectedRoute voyait cet état vide sur son tout premier rendu et
// redirigeait vers /login (replace) avant même que l'hydratation n'ait eu lieu — d'où le retour
// systématique sur une page par défaut à chaque F5 au lieu de rester sur la page demandée.
function hydrate(): { token: string | null; user: User | null } {
  const token = store.getItem('ft_token');
  const raw   = store.getItem('ft_user');
  if (token && raw) {
    try {
      return { token, user: JSON.parse(raw) };
    } catch {
      store.removeItem('ft_token');
      store.removeItem('ft_user');
    }
  }
  return { token: null, user: null };
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  ...hydrate(),

  login(token, user, refreshToken) {
    store.setItem('ft_token',         token);
    store.setItem('ft_user',          JSON.stringify(user));
    if (refreshToken) store.setItem('ft_refresh', refreshToken);
    set({ token, user });
    scheduleExpiry(token, () => { get().refreshSession(); });
  },

  logout() {
    clearExpiryTimer();
    store.removeItem('ft_token');
    store.removeItem('ft_user');
    store.removeItem('ft_refresh');
    set({ token: null, user: null });
  },

  init() {
    // L'hydratation est déjà faite à la création du store (cf. hydrate() ci-dessus) ; on ne fait
    // que (re)programmer le timer d'expiration, pour le cas où l'onglet reste ouvert jusqu'à
    // l'expiration du token sans être rechargé.
    const token = get().token;
    if (token) scheduleExpiry(token, () => { get().refreshSession(); });
  },

  async refreshSession() {
    const refreshToken = store.getItem('ft_refresh');
    if (!refreshToken) {
      get().logout();
      return;
    }
    try {
      const baseURL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080';
      const res = await fetch(`${baseURL}/auth/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        get().logout();
        return;
      }
      const data = await res.json();
      const newToken = data.access_token ?? data.accessToken;
      const newRefresh = data.refresh_token ?? data.refreshToken;
      if (!newToken) return;
      const user = userFromToken(newToken);
      if (!user) return;
      store.setItem('ft_token', newToken);
      store.setItem('ft_user',  JSON.stringify(user));
      if (newRefresh) store.setItem('ft_refresh', newRefresh);
      set({ token: newToken, user });
      scheduleExpiry(newToken, () => { get().refreshSession(); });
    } catch {
      get().logout();
    }
  },
}));
