import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { NavLink, Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  LayoutDashboard, Users, CreditCard, QrCode, DollarSign,
  User, Building2, BarChart3, LogOut, Dumbbell, Bell,
  Wallet, ChevronDown, PanelLeftClose, PanelLeftOpen,
  Sun, Moon, Search, Calendar, Clock, AlertTriangle, BellOff, Scale, Inbox, UserPlus,
} from 'lucide-react';
import { useThemeStore } from '../store/theme.store';
import { useAuthStore } from '../store/auth.store';
import { Avatar } from '../components/ui/Avatar';
import MeshBackground from '../components/MeshBackground';
import SearchGymModal from '../components/SearchGymModal';
import api from '../lib/api';
import { resolveLogoUrl } from '../lib/media';

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  GYM_OWNER:   'Propriétaire',
  STAFF:       'Staff',
  CLIENT:      'Client',
};

const ROLE_COLOR: Record<string, { bg: string; fg: string }> = {
  SUPER_ADMIN: { bg: 'rgba(167,139,250,0.15)', fg: '#a78bfa' },
  GYM_OWNER:   { bg: 'rgba(34,211,238,0.15)',  fg: '#22d3ee' },
  STAFF:       { bg: 'rgba(74,222,128,0.15)',  fg: '#4ade80' },
  CLIENT:      { bg: 'rgba(251,146,60,0.15)',  fg: '#fb923c' },
};

interface TenantInfo {
  name: string;
  logoUrl?: string;
  platformBillingStatus?: 'UP_TO_DATE' | 'PENDING_VALIDATION' | 'LATE' | 'SUSPENDED';
  disabledFeatures?: string[];
}

interface SubscriptionLite {
  id: string;
  status: string;
  remainingDays: number;
  planId: string;
}

interface ClientLite {
  id: string;
  status?: string;
}

interface TenantLite {
  id: string;
  platformBillingStatus?: 'UP_TO_DATE' | 'PENDING_VALIDATION' | 'LATE' | 'SUSPENDED';
}

interface PaymentLite {
  id: string;
  status: string;
}

interface NotifItem {
  id: string;
  icon: React.ReactNode;
  text: string;
  to: string;
  color: string;
}

/* ─── Types ────────────────────────────────────────────────── */
interface Sub    { to: string; label: string }
interface Item   { to?: string; label: string; icon: React.ReactNode; end?: boolean; subs?: Sub[]; action?: string; featureKey?: string; badge?: number }
interface Group  { label?: string; items: Item[] }

/* ─── Nav config ────────────────────────────────────────────── */
function navGroups(role: string, disabledFeatures: Set<string> = new Set()): Group[] {
  const keep = (item: Item) =>
    !item.featureKey ||
    (!disabledFeatures.has(`${role}:${item.featureKey}`) && !disabledFeatures.has(item.featureKey));
  const filterGroups = (groups: Group[]) =>
    groups.map(g => ({ ...g, items: g.items.filter(keep) })).filter(g => g.items.length > 0);

  if (role === 'GYM_OWNER' || role === 'STAFF') return filterGroups([
    { items: [
      { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={17} />, end: true },
    ]},
    { label: 'Membres', items: [
      { to: '/clients', label: 'Clients', icon: <Users size={17} />, featureKey: 'clients',
        subs: [
          { to: '/clients',     label: 'Tous les clients' },
          { to: '/clients/new', label: 'Nouveau client'   },
        ],
      },
      { to: '/subscriptions', label: 'Abonnements', icon: <CreditCard size={17} />, featureKey: 'subscriptions',
        subs: [
          { to: '/subscriptions',       label: 'Abonnements actifs' },
          { to: '/subscriptions/plans', label: 'Plans tarifaires'   },
        ],
      },
    ]},
    { label: 'Opérations', items: [
      { to: '/requests',         label: 'Demandes',        icon: <Inbox    size={17} />, featureKey: 'requests' },
      { to: '/checkin',          label: 'Contrôle accès',  icon: <QrCode   size={17} />, featureKey: 'checkin' },
      { to: '/classes',          label: 'Cours collectifs', icon: <Calendar size={17} />, featureKey: 'classes' },
      { to: '/payments/history', label: 'Paiements',       icon: <Wallet   size={17} />, featureKey: 'payments' },
    ]},
    // Configuration (branding) et Mon équipe : réservés au propriétaire. Le QR de la salle vit
    // désormais uniquement dans "Contrôle accès" (Opérations), qui affiche le même code — inutile
    // de le dupliquer ici.
    ...(role === 'GYM_OWNER' ? [{ label: 'Ma salle', items: [
      { to: '/tenant/setup', label: 'Ma salle', icon: <Building2 size={17} />, featureKey: 'tenant_settings',
        subs: [
          { to: '/tenant/setup', label: 'Configuration' },
          { to: '/tenant/team', label: 'Mon équipe' },
          { to: '/tenant/audit-log', label: "Journal d'activité" },
        ],
      },
      { to: '/tenant/billing', label: 'Abonnement plateforme', icon: <DollarSign size={17} /> },
      { to: '/profile', label: 'Mon profil', icon: <User size={17} />, end: true },
    ]}] : [{ label: 'Compte', items: [
      { to: '/profile', label: 'Mon profil', icon: <User size={17} />, end: true },
    ]}]),
  ]);

  // Groupé (au lieu d'une seule liste plate de 7 items) pour que la sidebar client ait la même
  // lisibilité que celle du propriétaire : un point d'entrée ("Mon abonnement"), ce qu'on utilise à
  // chaque visite à la salle, puis le compte — "Rejoindre une salle" isolé à part, car c'est une
  // action ponctuelle qui n'a rien à faire mélangée aux usages quotidiens.
  if (role === 'CLIENT') return filterGroups([
    { items: [
      { to: '/subscriptions/my', label: 'Mon abonnement',    icon: <CreditCard size={17} />, end: true },
    ]},
    { label: 'Ma salle', items: [
      { to: '/client/qr',        label: 'Mon badge',         icon: <QrCode     size={17} />, featureKey: 'client_qr' },
      { to: '/client/classes',   label: 'Cours collectifs',  icon: <Calendar   size={17} />, featureKey: 'classes' },
      { to: '/client/progress',  label: 'Ma progression',    icon: <Scale      size={17} />, featureKey: 'progress' },
    ]},
    { label: 'Compte', items: [
      { to: '/client/payments',  label: 'Mes paiements',     icon: <Wallet     size={17} />, featureKey: 'payments' },
      { to: '/profile',          label: 'Mon profil',         icon: <User      size={17} />, end: true },
      { action: 'search-gym',    label: 'Rejoindre une salle', icon: <Search    size={17} />, featureKey: 'search_gym' },
    ]},
  ]);

  if (role === 'SUPER_ADMIN') return [
    { items: [
      { to: '/admin', label: 'Vue globale', icon: <LayoutDashboard size={17} />, end: true },
    ]},
    { label: 'Salles de sport', items: [
      { to: '/admin/gyms', label: 'Salles', icon: <Building2 size={17} /> },
    ]},
    { label: 'Utilisateurs', items: [
      { to: '/admin/users', label: 'Utilisateurs', icon: <Users size={17} /> },
    ]},
    { label: 'Analytics', items: [
      { to: '/admin/stats',   label: 'Statistiques', icon: <BarChart3  size={17} /> },
      { to: '/admin/billing', label: 'Facturation',  icon: <DollarSign size={17} /> },
      { to: '/admin/plans',   label: 'Plans plateforme', icon: <CreditCard size={17} /> },
    ]},
  ];

  return [];
}

function mobileItems(role: string, disabledFeatures: Set<string> = new Set()): Item[] {
  const keep = (item: Item) =>
    !item.featureKey ||
    (!disabledFeatures.has(`${role}:${item.featureKey}`) && !disabledFeatures.has(item.featureKey));

  if (role === 'GYM_OWNER' || role === 'STAFF') return [
    { to: '/dashboard',        label: 'Accueil',  icon: <LayoutDashboard size={20} />, end: true },
    { to: '/clients',          label: 'Clients',  icon: <Users  size={20} />, featureKey: 'clients' },
    { to: '/checkin',          label: 'Scan',     icon: <QrCode size={20} />, featureKey: 'checkin' },
    { to: '/payments/history', label: 'Finances', icon: <Wallet size={20} />, featureKey: 'payments' },
    { to: '/profile',          label: 'Profil',   icon: <User   size={20} />, end: true },
  ].filter(keep);
  if (role === 'CLIENT') return [
    { to: '/subscriptions/my', label: 'Accueil', icon: <CreditCard size={20} /> },
    { to: '/client/classes',   label: 'Cours',      icon: <Calendar  size={20} />, featureKey: 'classes' },
    { to: '/client/qr',        label: 'Badge',      icon: <QrCode    size={20} />, featureKey: 'client_qr' },
    { action: 'search-gym',    label: 'Salle',      icon: <Search    size={20} />, featureKey: 'search_gym' },
    { to: '/profile',          label: 'Profil',     icon: <User      size={20} />, end: true },
  ].filter(keep);
  return navGroups(role, disabledFeatures).flatMap(g => g.items);
}

function pageTitle(path: string) {
  if (path === '/dashboard')             return 'Dashboard';
  if (path === '/clients/new')           return 'Nouveau client';
  if (/\/clients\/.+\/edit/.test(path))  return 'Modifier client';
  if (/\/clients\/.+/.test(path))        return 'Détail client';
  if (path === '/clients')               return 'Clients';
  if (path === '/requests')              return 'Demandes';
  if (path === '/subscriptions/plans')   return 'Plans tarifaires';
  if (path.startsWith('/subscriptions')) return 'Abonnements';
  if (path.startsWith('/checkin'))       return 'Contrôle accès';
  if (path.startsWith('/payments'))      return 'Paiements';
  if (path === '/client/qr')             return 'Mon badge';
  if (path === '/client/payments')       return 'Mes paiements';
  if (path === '/client/classes')        return 'Cours collectifs';
  if (path === '/client/progress')       return 'Ma progression';
  if (path === '/classes')               return 'Cours collectifs';
  if (path === '/tenant/team')           return 'Mon équipe';
  if (path === '/tenant/audit-log')      return "Journal d'activité";
  if (path === '/tenant/billing')        return 'Abonnement plateforme';
  if (path.startsWith('/tenant'))        return 'Ma salle';
  if (path.startsWith('/profile'))       return 'Mon profil';
  if (path.startsWith('/admin/gyms'))    return 'Salles de sport';
  if (path.startsWith('/admin/users'))   return 'Utilisateurs';
  if (path.startsWith('/admin/stats'))   return 'Statistiques';
  if (path.startsWith('/admin/billing')) return 'Facturation';
  if (path.startsWith('/admin/plans'))   return 'Plans plateforme';
  if (path.startsWith('/admin'))         return 'Vue globale';
  return 'FitTrace';
}

/* ─── Sidebar nav item ──────────────────────────────────────── */
function NavItem({ item, expanded, onAction }: { item: Item; expanded: boolean; onAction: (a: string) => void }) {
  const location = useLocation();

  const isParentActive =
    location.pathname === item.to ||
    item.subs?.some(s => location.pathname === s.to);

  const [open, setOpen] = useState(!!isParentActive);
  const hasSubs = !!item.subs?.length;

  useEffect(() => {
    if (isParentActive) setOpen(true);
  }, [isParentActive]);

  /* ── Item action (bouton sans navigation) ── */
  if (item.action) {
    return (
      <button
        onClick={() => onAction(item.action!)}
        className={[
          'flex items-center gap-2.5 rounded-xl transition-all duration-150 w-full text-left',
          expanded ? 'px-2.5 py-2' : 'justify-center w-10 h-10 mx-auto',
          'text-white/45 hover:text-white/80 hover:bg-white/5',
        ].join(' ')}
      >
        <span className="flex-shrink-0">{item.icon}</span>
        {expanded && (
          <span className="text-sm font-medium leading-none tracking-tight truncate">
            {item.label}
          </span>
        )}
      </button>
    );
  }

  return (
    <div>
      {/* Main row */}
      <div className="flex items-center gap-1">
        <NavLink
          to={item.to!}
          end={item.end ?? (!hasSubs)}
          className={({ isActive }) => [
            'flex items-center gap-2.5 rounded-xl transition-all duration-150 flex-1 min-w-0',
            expanded ? 'px-2.5 py-2' : 'justify-center w-10 h-10 mx-auto',
            isActive || isParentActive
              ? 'text-[#22d3ee] bg-[rgba(34,211,238,0.1)]'
              : 'text-white/45 hover:text-white/80 hover:bg-white/5',
          ].join(' ')}
        >
          <span className="flex-shrink-0 relative">
            {item.icon}
            {!expanded && !!item.badge && (
              <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center px-0.5">
                {item.badge > 9 ? '9+' : item.badge}
              </span>
            )}
          </span>
          {expanded && (
            <span className="text-sm font-medium leading-none tracking-tight truncate flex-1">
              {item.label}
            </span>
          )}
          {expanded && !!item.badge && (
            <span className="ml-auto flex-shrink-0 min-w-[18px] h-[18px] rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center px-1">
              {item.badge > 9 ? '9+' : item.badge}
            </span>
          )}
        </NavLink>

        {/* Chevron toggle for subs — only when expanded */}
        {hasSubs && expanded && (
          <button
            onClick={() => setOpen(o => !o)}
            className="w-6 h-6 flex items-center justify-center rounded-lg transition-all duration-150 flex-shrink-0 text-white/25 hover:text-white/60 hover:bg-white/5"
          >
            <ChevronDown
              size={12}
              style={{ transform: open ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform 150ms' }}
            />
          </button>
        )}
      </div>

      {/* Sub-items */}
      {hasSubs && expanded && open && (
        <div className="ml-4 mt-0.5 pl-3 border-l border-white/8 space-y-0.5">
          {item.subs!.map(s => (
            <NavLink
              key={s.to}
              to={s.to}
              end
              className={({ isActive }) => [
                'flex items-center h-7 px-2 rounded-lg text-xs font-medium tracking-tight transition-all duration-150',
                isActive
                  ? 'text-[#22d3ee] bg-[rgba(34,211,238,0.08)]'
                  : 'text-white/38 hover:text-white/70 hover:bg-white/5',
              ].join(' ')}
            >
              {s.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── AppLayout ─────────────────────────────────────────────── */
export default function AppLayout() {
  const [expanded,       setExpanded]       = useState(() => localStorage.getItem('sidebar_expanded') !== 'false');
  const [activeModal,    setActiveModal]    = useState<string | null>(null);
  const [notifOpen,      setNotifOpen]      = useState(false);
  const [profileOpen,    setProfileOpen]    = useState(false);

  const { user, logout } = useAuthStore();
  const { theme, toggle: toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const location = useLocation();

  const isOwner = user?.role === 'GYM_OWNER' || user?.role === 'STAFF';
  const isClient = user?.role === 'CLIENT';
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  // CLIENT sans salle → rediriger vers search-gym (sauf profil)
  useEffect(() => {
    if (isClient && !user?.tenantId && location.pathname !== '/profile') {
      navigate('/search-gym', { replace: true });
    }
  }, [isClient, user?.tenantId, location.pathname, navigate]);

  // AppLayout ne se démonte pas entre deux pages (seul l'Outlet change) : une modale ouverte
  // (scanner QR, recherche de salle...) restait donc affichée par-dessus la nouvelle page si on
  // changeait d'onglet sans la fermer d'abord — d'où la superposition. On la ferme au changement de route.
  useEffect(() => {
    setActiveModal(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const { data: tenant } = useQuery<TenantInfo>({
    queryKey: ['tenant', user?.tenantId],
    queryFn: () => api.get<TenantInfo>(`/tenants/api/v1/tenants/${user?.tenantId}`).then(r => r.data),
    enabled: !!user?.tenantId,
    staleTime: 5 * 60 * 1000,
  });

  /* ── Notifications (propriétaire) : demandes en attente + expirations imminentes ── */
  const { data: pendingClaims } = useQuery<SubscriptionLite[]>({
    queryKey: ['pending-claims', user?.tenantId],
    queryFn: () => api.get<SubscriptionLite[]>(`/subscriptions/api/v1/subscriptions/pending-claims?tenantId=${user?.tenantId}`).then(r => r.data),
    enabled: isOwner && !!user?.tenantId,
    staleTime: 60 * 1000,
  });

  const { data: joinRequests } = useQuery<ClientLite[]>({
    queryKey: ['join-requests', user?.tenantId],
    queryFn: () => api.get<ClientLite[]>(`/clients/api/v1/tenants/${user?.tenantId}/clients?status=JOIN_REQUESTED`).then(r => r.data),
    enabled: isOwner && !!user?.tenantId,
    staleTime: 60 * 1000,
  });

  const { data: leaveRequests } = useQuery<ClientLite[]>({
    queryKey: ['leave-requests', user?.tenantId],
    queryFn: () => api.get<ClientLite[]>(`/clients/api/v1/tenants/${user?.tenantId}/clients?status=LEAVE_REQUESTED`).then(r => r.data),
    enabled: isOwner && !!user?.tenantId,
    staleTime: 60 * 1000,
  });

  const { data: payments } = useQuery<PaymentLite[]>({
    queryKey: ['payments', user?.tenantId],
    queryFn: () => api.get<PaymentLite[]>(`/payments/api/v1/payments/tenant/${user?.tenantId}`).then(r => r.data),
    enabled: isOwner && !!user?.tenantId,
    staleTime: 60 * 1000,
  });
  const pendingPayments = (payments ?? []).filter(p => p.status === 'PENDING');

  const { data: expiringSoon } = useQuery<SubscriptionLite[]>({
    queryKey: ['expiring-soon', user?.tenantId],
    queryFn: () => api.get<SubscriptionLite[]>(`/subscriptions/api/v1/subscriptions/expiring-soon?days=5&tenantId=${user?.tenantId}`).then(r => r.data),
    enabled: isOwner && !!user?.tenantId,
    staleTime: 60 * 1000,
  });

  /* ── Notifications (client) : ma demande en attente + mon abonnement qui expire ── */
  const { data: navClientProfile, isFetched: navClientProfileFetched } = useQuery<ClientLite>({
    queryKey: ['my-client-profile', user?.id, user?.tenantId],
    queryFn: () => api.get<ClientLite>(`/clients/api/v1/clients/by-user?userId=${user?.id}&tenantId=${user?.tenantId}`).then(r => r.data),
    enabled: isClient && !!user?.id && !!user?.tenantId,
    retry: false,
    staleTime: 60 * 1000,
  });

  const { data: navClientSub, isFetched: navClientSubFetched } = useQuery<SubscriptionLite>({
    queryKey: ['client-sub', navClientProfile?.id, user?.tenantId],
    queryFn: () => api.get<SubscriptionLite>(`/subscriptions/api/v1/clients/${navClientProfile?.id}/subscriptions/active?tenantId=${user?.tenantId}`).then(r => r.data),
    enabled: isClient && !!navClientProfile?.id && !!user?.tenantId,
    retry: false,
    staleTime: 60 * 1000,
  });

  const { data: navClientHistory, isFetched: navClientHistoryFetched } = useQuery<SubscriptionLite[]>({
    queryKey: ['sub-history', navClientProfile?.id, user?.tenantId],
    queryFn: () => api.get<SubscriptionLite[]>(`/subscriptions/api/v1/clients/${navClientProfile?.id}/subscriptions?tenantId=${user?.tenantId}`).then(r => r.data),
    enabled: isClient && !!navClientProfile?.id && !!user?.tenantId,
    retry: false,
    staleTime: 60 * 1000,
  });

  /* Paiement initié mais pas encore confirmé reçu par la salle : aucune Subscription n'existe
     encore à ce stade (créée seulement à la confirmation propriétaire) — sans ce check, un client
     qui vient de payer retomberait sur le carrousel de choix de plan alors qu'il a déjà une
     demande en cours. */
  const { data: navClientPayments, isFetched: navClientPaymentsFetched } = useQuery<PaymentLite[]>({
    queryKey: ['my-payments', navClientProfile?.id],
    queryFn: () => api.get<PaymentLite[]>(`/payments/api/v1/payments/client/${navClientProfile?.id}`).then(r => r.data),
    enabled: isClient && !!navClientProfile?.id,
    retry: false,
    staleTime: 60 * 1000,
  });

  /* CLIENT actif, dans une salle, sans aucun abonnement ni demande en cours → écran de choix de
     plan plein écran obligatoire avant le menu (cf. useEffect plus bas). On attend que toutes les
     requêtes soient résolues avant de trancher, sinon on redirige à tort le temps que les données
     chargent (faux positif sur un client qui a bien un abonnement actif). */
  const clientPlanDataReady = navClientProfileFetched && navClientSubFetched && navClientHistoryFetched && navClientPaymentsFetched;
  const clientHasNoPlan = isClient && !!user?.tenantId && navClientProfile?.status === 'ACTIVE'
    && !navClientSub
    && !(navClientHistory ?? []).some(s => s.status === 'PENDING_VALIDATION')
    && !(navClientPayments ?? []).some(p => p.status === 'PENDING');

  // CLIENT actif sans abonnement/demande en cours → écran de choix de plan plein écran, avant le
  // menu (sauf profil, pour ne pas complètement bloquer le compte).
  useEffect(() => {
    if (clientPlanDataReady && clientHasNoPlan && location.pathname !== '/profile' && location.pathname !== '/choose-plan') {
      navigate('/choose-plan', { replace: true });
    }
  }, [clientPlanDataReady, clientHasNoPlan, location.pathname, navigate]);

  /* ── Notifications (Super Admin) : salles en attente de validation de paiement plateforme ── */
  const { data: allTenants } = useQuery<TenantLite[]>({
    queryKey: ['admin-tenants-nav'],
    queryFn: () => api.get<TenantLite[]>('/tenants/api/v1/tenants').then(r => r.data),
    enabled: isSuperAdmin,
    staleTime: 60 * 1000,
  });
  const pendingTenants = (allTenants ?? []).filter(t => t.platformBillingStatus === 'PENDING_VALIDATION');

  const notifications: NotifItem[] = [];
  if (isSuperAdmin && pendingTenants.length > 0) {
    notifications.push({
      id: 'pending-tenants', icon: <Clock size={14} />, color: '#a78bfa',
      text: `${pendingTenants.length} salle${pendingTenants.length > 1 ? 's' : ''} en attente de validation de paiement`,
      to: '/admin/billing',
    });
  }
  if (isOwner) {
    if (pendingClaims && pendingClaims.length > 0) {
      notifications.push({
        id: 'claims', icon: <Clock size={14} />, color: '#a78bfa',
        text: `${pendingClaims.length} demande${pendingClaims.length > 1 ? 's' : ''} en attente de validation`,
        to: '/requests',
      });
    }
    if (joinRequests && joinRequests.length > 0) {
      notifications.push({
        id: 'join-requests', icon: <UserPlus size={14} />, color: '#22d3ee',
        text: `${joinRequests.length} demande${joinRequests.length > 1 ? 's' : ''} d'adhésion en attente`,
        to: '/requests',
      });
    }
    if (leaveRequests && leaveRequests.length > 0) {
      notifications.push({
        id: 'leave-requests', icon: <LogOut size={14} />, color: '#a78bfa',
        text: `${leaveRequests.length} demande${leaveRequests.length > 1 ? 's' : ''} de départ en attente`,
        to: '/requests',
      });
    }
    if (pendingPayments.length > 0) {
      notifications.push({
        id: 'pending-payments', icon: <Clock size={14} />, color: '#fb923c',
        text: `${pendingPayments.length} paiement${pendingPayments.length > 1 ? 's' : ''} en attente de confirmation`,
        to: '/requests',
      });
    }
    if (expiringSoon && expiringSoon.length > 0) {
      notifications.push({
        id: 'expiring', icon: <AlertTriangle size={14} />, color: '#fb923c',
        text: `${expiringSoon.length} abonnement${expiringSoon.length > 1 ? 's' : ''} expirent bientôt`,
        to: '/subscriptions',
      });
    }
    if (user?.role === 'GYM_OWNER' && tenant?.platformBillingStatus && tenant.platformBillingStatus !== 'UP_TO_DATE') {
      const billingText: Record<string, string> = {
        LATE: 'Votre abonnement plateforme est en retard de paiement',
        SUSPENDED: 'Votre accès de gestion est suspendu pour impayé',
        PENDING_VALIDATION: 'Votre déclaration de paiement plateforme est en attente de validation',
      };
      notifications.push({
        id: 'platform-billing', icon: <AlertTriangle size={14} />,
        color: tenant.platformBillingStatus === 'SUSPENDED' ? '#f87171' : '#fb923c',
        text: billingText[tenant.platformBillingStatus] ?? 'Votre abonnement plateforme nécessite votre attention',
        to: '/tenant/billing',
      });
    }
  }
  if (isClient) {
    const myPending = (navClientHistory ?? []).find(s => s.status === 'PENDING_VALIDATION');
    if (myPending) {
      notifications.push({
        id: 'my-pending', icon: <Clock size={14} />, color: '#a78bfa',
        text: 'Votre demande est en attente de validation par la salle',
        to: '/subscriptions/my',
      });
    }
    if (navClientSub && navClientSub.remainingDays >= 0 && navClientSub.remainingDays <= 7) {
      notifications.push({
        id: 'my-expiry', icon: <AlertTriangle size={14} />, color: '#fb923c',
        text: `Votre abonnement expire dans ${navClientSub.remainingDays} jour${navClientSub.remainingDays > 1 ? 's' : ''}`,
        to: '/subscriptions/my',
      });
    }
  }

  const disabledFeatures = new Set(tenant?.disabledFeatures ?? []);
  const requestsBadge = (joinRequests?.length ?? 0) + (leaveRequests?.length ?? 0) + (pendingClaims?.length ?? 0) + pendingPayments.length;
  const groups = navGroups(user?.role ?? '', disabledFeatures).map(g => ({
    ...g,
    items: g.items.map(item => {
      if (item.to === '/requests' && requestsBadge > 0) return { ...item, badge: requestsBadge };
      if (item.to === '/admin/billing' && pendingTenants.length > 0) return { ...item, badge: pendingTenants.length };
      return item;
    }),
  }));
  const mobile = mobileItems(user?.role ?? '', disabledFeatures);
  const title  = pageTitle(location.pathname);
  const roleColor = ROLE_COLOR[user?.role ?? ''] ?? { bg: 'rgba(255,255,255,0.08)', fg: 'rgba(255,255,255,0.5)' };

  function toggleSidebar() {
    const next = !expanded;
    setExpanded(next);
    localStorage.setItem('sidebar_expanded', String(next));
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg)' }}>
      {activeModal === 'search-gym' && <SearchGymModal onClose={() => setActiveModal(null)} />}
      <MeshBackground />

      {/* ══ Sidebar — desktop ══ */}
      <aside
        className="app-sidebar hidden md:flex flex-col flex-shrink-0 z-20"
        style={{
          width: expanded ? '228px' : '64px',
          background: 'rgba(3,4,7,0.85)',
          borderRight: '1px solid rgba(var(--ink-rgb),0.06)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          transition: 'width 200ms cubic-bezier(0.4,0,0.2,1)',
        }}
      >
        {/* Logo + toggle */}
        <div
          className="flex items-center flex-shrink-0 px-3 gap-3"
          style={{ height: '56px', borderBottom: '1px solid rgba(var(--ink-rgb),0.05)' }}
        >
          <Link
            to="/"
            className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden"
            style={tenant?.logoUrl ? undefined : { background: 'linear-gradient(135deg,#22d3ee,#0ea5e9)' }}
          >
            {tenant?.logoUrl ? (
              <img src={resolveLogoUrl(tenant.logoUrl)} alt={tenant.name} className="w-full h-full object-cover" />
            ) : (
              <Dumbbell size={16} style={{ color: '#030407' }} />
            )}
          </Link>
          {expanded && (
            <>
              <span className="font-black text-white text-sm tracking-tight flex-1 truncate" title={tenant?.name}>
                {tenant?.name ?? 'FitTrace'}
              </span>
              <button
                onClick={toggleSidebar}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-white/20 hover:text-white/60 hover:bg-white/5 transition-all flex-shrink-0"
              >
                <PanelLeftClose size={14} />
              </button>
            </>
          )}
          {!expanded && (
            <button
              onClick={toggleSidebar}
              className="sr-only"
            />
          )}
        </div>

        {/* Expand button when collapsed */}
        {!expanded && (
          <button
            onClick={toggleSidebar}
            className="mx-auto mt-2 w-9 h-9 rounded-xl flex items-center justify-center text-white/20 hover:text-white/60 hover:bg-white/5 transition-all"
          >
            <PanelLeftOpen size={14} />
          </button>
        )}

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-2 px-2 space-y-4">
          {groups.map((group, gi) => (
            <div key={gi}>
              {expanded && group.label && (
                <p className="px-2 mb-1 text-[10px] font-bold uppercase tracking-[1.5px] text-white/20 select-none">
                  {group.label}
                </p>
              )}
              {!expanded && gi > 0 && (
                <div className="h-px mx-1 bg-white/5 my-1" />
              )}
              <div className="space-y-0.5">
                {group.items.map((item, ii) => (
                  <NavItem key={item.to ?? item.action ?? ii} item={item} expanded={expanded} onAction={setActiveModal} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div
          className="flex-shrink-0 p-2 space-y-1"
          style={{ borderTop: '1px solid rgba(var(--ink-rgb),0.05)' }}
        >
          {/* Profile row */}
          <Link
            to="/profile"
            className="flex items-center gap-2.5 rounded-xl px-2 py-2 transition-all duration-150 hover:bg-white/5"
            style={{ minWidth: 0 }}
          >
            <div className="w-7 h-7 rounded-full overflow-hidden flex-shrink-0">
              <Avatar name={[user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || user?.phone || 'U'} size="sm" />
            </div>
            {expanded && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white/75 truncate leading-none">
                  {[user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || user?.phone}
                </p>
                <span
                  className="inline-block text-[10px] font-bold mt-1 px-1.5 py-0.5 rounded-md uppercase tracking-wide"
                  style={{ background: roleColor.bg, color: roleColor.fg }}
                >
                  {ROLE_LABEL[user?.role ?? ''] ?? user?.role}
                </span>
              </div>
            )}
          </Link>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className={[
              'w-full flex items-center gap-2.5 rounded-xl px-2 py-2 text-white/30',
              'hover:text-[#f87171] hover:bg-[rgba(248,113,113,0.07)]',
              'transition-all duration-150',
              !expanded && 'justify-center',
            ].join(' ')}
          >
            <LogOut size={16} className="flex-shrink-0" />
            {expanded && <span className="text-xs font-medium">Déconnexion</span>}
          </button>
        </div>
      </aside>

      {/* ══ Main ══ */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Toolbar */}
        <header
          className="app-toolbar flex items-center px-5 gap-3 flex-shrink-0"
          style={{
            height: '56px',
            background: 'rgba(3,4,7,0.85)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            borderBottom: '1px solid rgba(var(--ink-rgb),0.06)',
            zIndex: 10,
          }}
        >
          <h2 className="text-base font-bold text-white tracking-tight flex-1 truncate">
            {title}
          </h2>
          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="w-8 h-8 rounded-xl flex items-center justify-center transition-all flex-shrink-0"
            style={{ color: 'rgba(var(--ink-rgb),0.4)', background: 'rgba(var(--ink-rgb),0.04)' }}
            title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          {/* Notifications */}
          <div className="relative flex-shrink-0">
            <button
              onClick={() => { setNotifOpen(o => !o); setProfileOpen(false); }}
              className="relative w-8 h-8 rounded-xl flex items-center justify-center text-white/35 hover:text-white/70 hover:bg-white/5 transition-all"
            >
              <Bell size={15} />
              {notifications.length > 0 && (
                <span
                  className="absolute top-1 right-1 min-w-[14px] h-[14px] px-0.5 rounded-full flex items-center justify-center text-[9px] font-bold"
                  style={{ background: '#fb923c', color: '#030407' }}
                >
                  {notifications.length}
                </span>
              )}
            </button>
            {notifOpen && (
              <>
                <button className="fixed inset-0 z-40 cursor-default" onClick={() => setNotifOpen(false)} />
                <div
                  className="glass-card dropdown-panel absolute right-0 top-10 w-80 rounded-2xl overflow-hidden z-50"
                  style={{ border: '1px solid rgba(var(--ink-rgb),0.08)', boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }}
                >
                  <div className="px-4 py-3" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
                    <p className="text-xs font-bold uppercase tracking-wider text-white/50">Notifications</p>
                  </div>
                  {notifications.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 py-8 px-4 text-center">
                      <BellOff size={20} className="text-white/20" />
                      <p className="text-xs text-white/35">Aucune notification pour le moment</p>
                    </div>
                  ) : (
                    <div className="py-1">
                      {notifications.map(n => (
                        <button
                          key={n.id}
                          onClick={() => { setNotifOpen(false); navigate(n.to); }}
                          className="w-full flex items-start gap-2.5 px-4 py-3 text-left hover:bg-white/5 transition-all"
                        >
                          <span className="flex-shrink-0 mt-0.5" style={{ color: n.color }}>{n.icon}</span>
                          <span className="text-xs text-white/75 leading-snug">{n.text}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Profil */}
          <div className="relative flex-shrink-0">
            <button onClick={() => { setProfileOpen(o => !o); setNotifOpen(false); }} className="w-7 h-7 rounded-full overflow-hidden">
              <Avatar name={[user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || user?.phone || 'U'} size="sm" />
            </button>
            {profileOpen && (
              <>
                <button className="fixed inset-0 z-40 cursor-default" onClick={() => setProfileOpen(false)} />
                <div
                  className="glass-card dropdown-panel absolute right-0 top-10 w-60 rounded-2xl overflow-hidden z-50"
                  style={{ border: '1px solid rgba(var(--ink-rgb),0.08)', boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }}
                >
                  <div className="flex items-center gap-2.5 px-4 py-3" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
                    <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0">
                      <Avatar name={[user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || user?.phone || 'U'} size="sm" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-white/80 truncate">{[user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || user?.phone}</p>
                      <span
                        className="inline-block text-[9px] font-bold mt-0.5 px-1.5 py-0.5 rounded-md uppercase tracking-wide"
                        style={{ background: roleColor.bg, color: roleColor.fg }}
                      >
                        {ROLE_LABEL[user?.role ?? ''] ?? user?.role}
                      </span>
                    </div>
                  </div>
                  <div className="py-1">
                    <button
                      onClick={() => { setProfileOpen(false); navigate('/profile'); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-left text-white/70 hover:text-white hover:bg-white/5 transition-all"
                    >
                      <User size={14} />
                      <span className="text-xs font-medium">Mon profil</span>
                    </button>
                    <button
                      onClick={() => { setProfileOpen(false); handleLogout(); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-left text-white/50 hover:text-[#f87171] hover:bg-[rgba(248,113,113,0.07)] transition-all"
                    >
                      <LogOut size={14} />
                      <span className="text-xs font-medium">Déconnexion</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </header>

        {/* Content */}
        <main className="app-content flex-1 overflow-y-auto pb-16 md:pb-0">
          <div className="p-5 animate-in">
            <Outlet />
          </div>
        </main>
      </div>

      {/* ══ Mobile bottom tab ══ */}
      <nav
        className="app-sidebar md:hidden fixed bottom-0 left-0 right-0 flex items-center justify-around px-1 z-50"
        style={{
          height: '60px',
          background: 'rgba(3,4,7,0.97)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          borderTop: '1px solid rgba(var(--ink-rgb),0.07)',
        }}
      >
        {mobile.map((item, ii) =>
          item.action ? (
            <button
              key={item.action}
              onClick={() => setActiveModal(item.action!)}
              className="flex flex-col items-center gap-0.5 px-1.5 py-1.5 rounded-xl transition-all duration-150 text-white/30 hover:text-[#22d3ee]"
            >
              {item.icon}
              <span className="text-[9px] font-bold uppercase tracking-wide">{item.label}</span>
            </button>
          ) : (
            <NavLink
              key={item.to ?? ii}
              to={item.to!}
              end={item.end}
              className={({ isActive }) => [
                'flex flex-col items-center gap-0.5 px-1.5 py-1.5 rounded-xl transition-all duration-150',
                isActive ? 'text-[#22d3ee] bg-[rgba(34,211,238,0.08)]' : 'text-white/30 hover:text-white/60',
              ].join(' ')}
            >
              {item.icon}
              <span className="text-[9px] font-bold uppercase tracking-wide">{item.label}</span>
            </NavLink>
          )
        )}
      </nav>
    </div>
  );
}
