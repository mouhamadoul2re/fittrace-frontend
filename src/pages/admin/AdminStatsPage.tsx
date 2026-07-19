import { useQuery } from '@tanstack/react-query';
import { BarChart3, Building2, Users, TrendingUp, DollarSign, LogIn, ShieldAlert } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import api from '../../lib/api';
import type { Tenant, User } from '../../types';

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin', GYM_OWNER: 'Propriétaire', STAFF: 'Staff', CLIENT: 'Client',
};

const BILLING_STATUS_LABEL: Record<string, string> = {
  UP_TO_DATE: 'À jour', LATE: 'En retard', SUSPENDED: 'Suspendues', PENDING_VALIDATION: 'En attente',
};
const BILLING_STATUS_COLOR: Record<string, string> = {
  UP_TO_DATE: '#4ade80', LATE: '#fb923c', SUSPENDED: '#f87171', PENDING_VALIDATION: '#a78bfa',
};

/** Nombre de nouvelles salles par mois sur les `months` derniers mois (inclus le mois courant). */
function tenantGrowthByMonth(tenants: Tenant[], months: number) {
  const now = new Date();
  const buckets: { key: string; label: string; count: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    buckets.push({ key, label: d.toLocaleDateString('fr-FR', { month: 'short' }), count: 0 });
  }
  const byKey = new Map(buckets.map(b => [b.key, b]));
  for (const t of tenants) {
    const d = new Date(t.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const bucket = byKey.get(key);
    if (bucket) bucket.count++;
  }
  return buckets;
}

export default function AdminStatsPage() {
  const { data: tenants, isLoading } = useQuery({
    queryKey: ['admin-tenants'],
    queryFn: () => api.get<Tenant[]>('/tenants/api/v1/tenants').then(r => r.data),
  });

  const { data: users } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => api.get<User[]>('/auth/api/v1/auth/users').then(r => r.data),
  });

  const recentLogins = (users ?? [])
    .filter(u => u.lastLoginAt)
    .sort((a, b) => new Date(b.lastLoginAt!).getTime() - new Date(a.lastLoginAt!).getTime())
    .slice(0, 8);

  const neverLoggedIn = (users ?? []).filter(u => !u.lastLoginAt).length;

  const active   = (tenants ?? []).filter(t => t.active && !t.archived).length;
  const archived = (tenants ?? []).filter(t => t.archived).length;
  const revenue  = (tenants ?? []).reduce((s, t) => s + (t.platformMonthlyFee ?? 0), 0);
  const plans    = ['STARTER', 'BASIC', 'PRO', 'ENTERPRISE'];
  const byPlan   = plans.map(p => ({
    name: p,
    count: (tenants ?? []).filter(t => t.platformPlan === p).length,
  }));
  const maxCount = Math.max(...byPlan.map(p => p.count), 1);

  const growth = tenantGrowthByMonth(tenants ?? [], 6);
  const maxGrowth = Math.max(...growth.map(g => g.count), 1);

  const billingStatuses = ['UP_TO_DATE', 'LATE', 'SUSPENDED', 'PENDING_VALIDATION'];
  const byBillingStatus = billingStatuses.map(s => ({
    status: s,
    count: (tenants ?? []).filter(t => t.platformBillingStatus === s).length,
  }));
  const atRiskTenants = (tenants ?? []).filter(t =>
    t.platformBillingStatus === 'LATE' || t.platformBillingStatus === 'SUSPENDED');

  return (
    <div className="animate-in space-y-5">
      <PageHeader title="Statistiques" subtitle="Vue analytique de la plateforme" />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<Building2 size={18} />} label="Salles actives"  value={isLoading ? '…' : active}   loading={isLoading} />
        <StatCard icon={<Building2 size={18} />} label="Total salles"    value={isLoading ? '…' : (tenants?.length ?? 0)} loading={isLoading} iconColor="text-[#a78bfa]" />
        <StatCard icon={<TrendingUp size={18} />} label="Archivées"      value={isLoading ? '…' : archived} loading={isLoading} iconColor="text-[#fb923c]" />
        <StatCard icon={<DollarSign size={18} />} label="Rev. mensuel"   value={isLoading ? '…' : `${revenue.toLocaleString('fr-FR')} F`} loading={isLoading} iconColor="text-[#4ade80]" />
      </div>

      {/* Croissance des salles */}
      <Card>
        <div className="p-5">
          <p className="text-sm font-semibold text-white mb-5 flex items-center gap-2">
            <TrendingUp size={15} className="text-[#22d3ee]" /> Nouvelles salles par mois
          </p>
          <div className="flex items-end gap-2 h-28">
            {growth.map((g, i) => {
              const isLast = i === growth.length - 1;
              const heightPct = (g.count / maxGrowth) * 100;
              return (
                <div key={g.key} className="flex-1 flex flex-col items-center gap-1.5">
                  <span className="text-[9px] font-bold" style={{ color: '#22d3ee', opacity: isLast ? 1 : 0, marginBottom: 2 }}>
                    {g.count}
                  </span>
                  <div className="w-full flex flex-col justify-end" style={{ height: '80px' }}>
                    <div
                      className="w-full rounded-t-md transition-all duration-500"
                      style={{
                        height: `${Math.max(heightPct, g.count > 0 ? 8 : 2)}%`,
                        background: isLast ? 'linear-gradient(180deg, #22d3ee, #0ea5e9)' : 'rgba(34,211,238,0.25)',
                        boxShadow: isLast ? '0 0 12px rgba(34,211,238,0.3)' : 'none',
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-bold capitalize text-white/40">{g.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Santé de la facturation */}
      <Card>
        <div className="p-5">
          <p className="text-sm font-semibold text-white mb-5 flex items-center gap-2">
            <ShieldAlert size={15} className="text-[#fb923c]" /> Santé du portefeuille de salles
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            {byBillingStatus.map(s => (
              <div key={s.status} className="rounded-xl p-3 text-center" style={{ background: `${BILLING_STATUS_COLOR[s.status]}15` }}>
                <p className="text-xl font-black" style={{ color: BILLING_STATUS_COLOR[s.status] }}>{s.count}</p>
                <p className="text-[10px] font-semibold text-white/50 mt-0.5">{BILLING_STATUS_LABEL[s.status]}</p>
              </div>
            ))}
          </div>
          {atRiskTenants.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-white/7">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/30 mb-2">Salles à risque</p>
              {atRiskTenants.map(t => (
                <div key={t.id} className="flex items-center justify-between py-1.5">
                  <span className="text-sm text-white/80">{t.name}</span>
                  <Badge variant={t.platformBillingStatus === 'SUSPENDED' ? 'danger' : 'warning'}>
                    {BILLING_STATUS_LABEL[t.platformBillingStatus ?? ''] ?? t.platformBillingStatus}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Distribution par plan */}
      <Card>
        <div className="p-5">
          <p className="text-sm font-semibold text-white mb-5 flex items-center gap-2">
            <BarChart3 size={15} className="text-[#22d3ee]" /> Distribution par plan
          </p>
          <div className="space-y-3">
            {byPlan.map(p => (
              <div key={p.name} className="flex items-center gap-3">
                <span className="text-xs font-semibold text-white/50 w-20">{p.name}</span>
                <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: 'rgba(var(--ink-rgb),0.06)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${(p.count / maxCount) * 100}%`,
                      background: 'linear-gradient(90deg, #22d3ee, #0ea5e9)',
                    }}
                  />
                </div>
                <span className="text-xs font-bold text-white w-6 text-right">{p.count}</span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Taux actif */}
      <Card>
        <div className="p-5">
          <p className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <Users size={15} className="text-[#a78bfa]" /> Taux d'activité
          </p>
          <div className="flex items-center gap-4">
            <div className="relative w-24 h-24 flex-shrink-0">
              <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgba(var(--ink-rgb),0.06)" strokeWidth="3" />
                <circle
                  cx="18" cy="18" r="15.9" fill="none"
                  stroke="#22d3ee" strokeWidth="3"
                  strokeDasharray={`${tenants?.length ? (active / tenants.length) * 100 : 0} 100`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-lg font-black text-white">
                  {tenants?.length ? Math.round((active / tenants.length) * 100) : 0}%
                </span>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#4ade80]" />
                <span className="text-xs text-white/50">{active} salles actives</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#f87171]" />
                <span className="text-xs text-white/50">{archived} archivées</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-white/20" />
                <span className="text-xs text-white/50">{(tenants?.length ?? 0) - active - archived} inactives</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Connexions récentes */}
      <Card>
        <div className="p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-semibold text-white flex items-center gap-2">
              <LogIn size={15} className="text-[#4ade80]" /> Connexions récentes
            </p>
            {users && (
              <span className="text-xs text-white/30">{neverLoggedIn} compte{neverLoggedIn !== 1 ? 's' : ''} jamais connecté{neverLoggedIn !== 1 ? 's' : ''}</span>
            )}
          </div>
          {recentLogins.length === 0 ? (
            <EmptyState title="Aucune connexion enregistrée" />
          ) : (
            <div className="space-y-1">
              {recentLogins.map(u => (
                <div key={u.id} className="flex items-center justify-between py-2 px-1 rounded-lg hover:bg-white/2 transition-colors">
                  <div className="flex items-center gap-3">
                    <Avatar name={(u.firstName ? `${u.firstName} ${u.lastName ?? ''}` : u.email) ?? u.phone} size="sm" />
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {u.firstName ? `${u.firstName} ${u.lastName ?? ''}`.trim() : (u.email ?? u.phone)}
                      </p>
                      <Badge variant="default">{ROLE_LABEL[u.role] ?? u.role}</Badge>
                    </div>
                  </div>
                  <span className="text-xs text-white/40">
                    {new Date(u.lastLoginAt!).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
