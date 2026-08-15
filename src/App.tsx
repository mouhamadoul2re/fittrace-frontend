import { useEffect } from 'react';
import { Routes, Route, Navigate, useSearchParams, useLocation } from 'react-router-dom';
import { useAuthStore } from './store/auth.store';
import AppLayout from './layouts/AppLayout';

// Auth pages
import PasswordLoginPage from './pages/auth/PasswordLoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import VerifyOtpPage from './pages/auth/VerifyOtpPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import FirstLoginCodePage from './pages/auth/FirstLoginCodePage';

// App pages
import DashboardPage from './pages/dashboard/DashboardPage';
import ClientListPage from './pages/clients/ClientListPage';
import ClientDetailPage from './pages/clients/ClientDetailPage';
import ClientFormPage from './pages/clients/ClientFormPage';
import PlanListPage from './pages/subscriptions/PlanListPage';
import SubscriptionListPage from './pages/subscriptions/SubscriptionListPage';
import MySubscriptionPage from './pages/subscriptions/MySubscriptionPage';
import CheckinPage from './pages/checkin/CheckinPage';
import PaymentHistoryPage from './pages/payments/PaymentHistoryPage';
import ProfilePage from './pages/profile/ProfilePage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminGymsPage      from './pages/admin/AdminGymsPage';
import AdminUsersTreePage from './pages/admin/AdminUsersTreePage';
import AdminStatsPage     from './pages/admin/AdminStatsPage';
import AdminBillingPage   from './pages/admin/AdminBillingPage';
import AdminPlatformPlansPage from './pages/admin/AdminPlatformPlansPage';
import TenantSetupPage from './pages/tenant/TenantSetupPage';
import TenantBillingPage from './pages/tenant/TenantBillingPage';
import TenantTeamPage from './pages/tenant/TenantTeamPage';
import TenantAuditLogPage from './pages/tenant/TenantAuditLogPage';
import JoinGymPage          from './pages/public/JoinGymPage';
import SearchGymPage        from './pages/public/SearchGymPage';
import LandingPage          from './pages/public/LandingPage';
import PaymentCallbackPage  from './pages/payment/PaymentCallbackPage';
import AdminGymDetailPage   from './pages/admin/AdminGymDetailPage';
import MyQrPage             from './pages/client/MyQrPage';
import MyProgressPage       from './pages/client/MyProgressPage';
import HomePage             from './pages/client/HomePage';
import MyPaymentsPage       from './pages/payments/MyPaymentsPage';
import ClassListPage        from './pages/schedule/ClassListPage';
import BookClassPage        from './pages/schedule/BookClassPage';
import RequestsPage         from './pages/requests/RequestsPage';
import ChoosePlanPage       from './pages/onboarding/ChoosePlanPage';
import ReferralPage         from './pages/profile/ReferralPage';

type Role = 'GYM_OWNER' | 'STAFF' | 'CLIENT' | 'SUPER_ADMIN';

/** Redirige vers la page d'accueil selon le rôle */
function homeFor(role?: string) {
  if (role === 'SUPER_ADMIN') return '/admin';
  if (role === 'CLIENT')      return '/home';
  return '/dashboard';
}

/** Bloque les non-authentifiés */
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, token } = useAuthStore();
  if (!token || !user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

/** Bloque les authentifiés (pages login/register) */
function GuestRoute({ children }: { children: React.ReactNode }) {
  const { user, token } = useAuthStore();
  const [searchParams] = useSearchParams();
  // Doit rediriger vers la même cible que LoginPage.handleSubmit (ex: revenir sur l'écran de
  // badge après reconnexion depuis un QR code) — sinon course entre les deux redirections : le
  // login() synchrone re-render GuestRoute avant que le navigate() explicite ne s'applique, et
  // GuestRoute gagnait toujours en renvoyant vers la page d'accueil du rôle.
  const returnTo = searchParams.get('returnTo');
  const safeReturnTo = returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : null;
  if (token && user) return <Navigate to={safeReturnTo ?? homeFor(user.role)} replace />;
  return <>{children}</>;
}

/** Bloque les rôles non autorisés → redirige vers leur page d'accueil */
function RoleRoute({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user } = useAuthStore();
  if (user?.mustChangePassword) return <Navigate to="/first-login-code" replace />;
  if (!user || !roles.includes(user.role as Role)) {
    return <Navigate to={homeFor(user?.role)} replace />;
  }
  return <>{children}</>;
}

/** Remonte en haut de page à chaque changement de route — sans ça, React Router garde la
 * position de scroll de la page précédente (ex: on quitte la vitrine scrollée en bas et on
 * arrive sur login/register déjà scrollé, la carte semble "collée en bas" au lieu d'être en haut). */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

const GYM  = ['GYM_OWNER', 'STAFF'] as Role[];
const OWNER_ONLY = ['GYM_OWNER']     as Role[];
const ADMIN = ['SUPER_ADMIN']        as Role[];
const ALL   = [...GYM, ...ADMIN, 'CLIENT'] as Role[];
const GYM_AND_ADMIN = [...GYM, ...ADMIN] as Role[];

export default function App() {
  const init = useAuthStore((s) => s.init);
  const refreshSession = useAuthStore((s) => s.refreshSession);
  // Au chargement, on rafraîchit le JWT pour refléter tout changement fait côté serveur
  // depuis la dernière session (ex: départ validé par le propriétaire, salle rejointe) —
  // sans ça, un onglet resté ouvert (ou rouvert depuis sessionStorage) garde le tenantId
  // figé dans l'ancien token jusqu'à expiration (24h).
  useEffect(() => { init(); refreshSession(); }, [init, refreshSession]);

  return (
    <>
    <ScrollToTop />
    <Routes>
      {/* ── Public (sans auth) ── */}
      <Route path="/join/:qrToken"     element={<JoinGymPage />} />
      <Route path="/search-gym"         element={<SearchGymPage />} />
      <Route path="/payment/success"   element={<PaymentCallbackPage />} />
      <Route path="/payment/error"     element={<PaymentCallbackPage />} />

      {/* ── Public ── */}
      <Route path="/login"           element={<GuestRoute><PasswordLoginPage /></GuestRoute>} />
      <Route path="/login/password"  element={<Navigate to="/login" replace />} />
      {/* Hors GuestRoute, comme /verify-otp : gèrent un état de connexion transitoire (identifiant
          déjà soumis, ou tokens déjà en poche juste après l'OTP mais avant la création du PIN). */}
      <Route path="/login/otp"       element={<Navigate to="/login" replace />} />
      <Route path="/register"        element={<GuestRoute><RegisterPage /></GuestRoute>} />
      <Route path="/verify-otp"      element={<VerifyOtpPage />} />
      <Route path="/forgot-password" element={<GuestRoute><ForgotPasswordPage /></GuestRoute>} />

      {/* ── App (authentifié, plein écran SANS le menu — cf. garde-fou dans AppLayout) ── */}
      <Route path="/choose-plan" element={<ProtectedRoute><RoleRoute roles={['CLIENT']}><ChoosePlanPage /></RoleRoute></ProtectedRoute>} />
      <Route path="/first-login-code" element={<ProtectedRoute><FirstLoginCodePage /></ProtectedRoute>} />
      <Route path="/login/pin/setup" element={<Navigate to="/login" replace />} />

      {/* ── App (authentifié + layout) ── */}
      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>

        {/* GYM_OWNER + STAFF uniquement */}
        <Route path="/dashboard"         element={<RoleRoute roles={GYM}><DashboardPage /></RoleRoute>} />
        <Route path="/clients"           element={<RoleRoute roles={GYM}><ClientListPage /></RoleRoute>} />
        <Route path="/clients/new"       element={<RoleRoute roles={GYM}><ClientFormPage /></RoleRoute>} />
        <Route path="/clients/:id"       element={<RoleRoute roles={GYM_AND_ADMIN}><ClientDetailPage /></RoleRoute>} />
        <Route path="/clients/:id/edit"  element={<RoleRoute roles={GYM_AND_ADMIN}><ClientFormPage /></RoleRoute>} />
        <Route path="/requests"          element={<RoleRoute roles={GYM}><RequestsPage /></RoleRoute>} />
        <Route path="/subscriptions"       element={<RoleRoute roles={GYM}><SubscriptionListPage /></RoleRoute>} />
        <Route path="/subscriptions/plans" element={<RoleRoute roles={GYM}><PlanListPage /></RoleRoute>} />
        <Route path="/checkin"           element={<RoleRoute roles={GYM}><CheckinPage /></RoleRoute>} />
        <Route path="/classes"           element={<RoleRoute roles={GYM}><ClassListPage /></RoleRoute>} />
        <Route path="/payments/history"  element={<RoleRoute roles={GYM}><PaymentHistoryPage /></RoleRoute>} />
        <Route path="/tenant/setup"      element={<RoleRoute roles={OWNER_ONLY}><TenantSetupPage /></RoleRoute>} />
        <Route path="/tenant/team"       element={<RoleRoute roles={OWNER_ONLY}><TenantTeamPage /></RoleRoute>} />
        <Route path="/tenant/audit-log"  element={<RoleRoute roles={OWNER_ONLY}><TenantAuditLogPage /></RoleRoute>} />
        <Route path="/tenant/billing"    element={<RoleRoute roles={OWNER_ONLY}><TenantBillingPage /></RoleRoute>} />

        {/* SUPER_ADMIN uniquement */}
        <Route path="/admin"             element={<RoleRoute roles={ADMIN}><AdminDashboardPage /></RoleRoute>} />
        <Route path="/admin/gyms"        element={<RoleRoute roles={ADMIN}><AdminGymsPage /></RoleRoute>} />
        <Route path="/admin/gyms/:id"    element={<RoleRoute roles={ADMIN}><AdminGymDetailPage /></RoleRoute>} />
        <Route path="/admin/users"       element={<RoleRoute roles={ADMIN}><AdminUsersTreePage /></RoleRoute>} />
        <Route path="/admin/stats"       element={<RoleRoute roles={ADMIN}><AdminStatsPage /></RoleRoute>} />
        <Route path="/admin/billing"     element={<RoleRoute roles={ADMIN}><AdminBillingPage /></RoleRoute>} />
        <Route path="/admin/plans"       element={<RoleRoute roles={ADMIN}><AdminPlatformPlansPage /></RoleRoute>} />

        {/* CLIENT uniquement */}
        <Route path="/home"              element={<RoleRoute roles={['CLIENT']}><HomePage /></RoleRoute>} />
        <Route path="/client/qr"         element={<RoleRoute roles={['CLIENT']}><MyQrPage /></RoleRoute>} />
        <Route path="/client/payments"   element={<RoleRoute roles={['CLIENT']}><MyPaymentsPage /></RoleRoute>} />
        <Route path="/client/classes"    element={<RoleRoute roles={['CLIENT']}><BookClassPage /></RoleRoute>} />
        <Route path="/client/progress"   element={<RoleRoute roles={['CLIENT']}><MyProgressPage /></RoleRoute>} />
        <Route path="/profile/referral"  element={<RoleRoute roles={['CLIENT']}><ReferralPage /></RoleRoute>} />

        {/* Tous les rôles authentifiés */}
        <Route path="/subscriptions/my"  element={<RoleRoute roles={ALL}><MySubscriptionPage /></RoleRoute>} />
        <Route path="/profile"           element={<RoleRoute roles={ALL}><ProfilePage /></RoleRoute>} />

      </Route>

      {/* ── Redirections ── */}
      <Route path="/" element={<GuestRoute><LandingPage /></GuestRoute>} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
    </>
  );
}
