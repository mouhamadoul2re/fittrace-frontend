import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Building2, Users, DollarSign, TrendingUp, AlertTriangle, Plus, ChevronRight, Archive } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { BarChart } from '../../components/ui/BarChart';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import NewGymModal from '../../components/NewGymModal';
import api from '../../lib/api';
import type { Tenant } from '../../types';

const PLAN_COLORS: Record<string, string> = {
  STARTER: 'text-[var(--text-2)]',
  BASIC: 'text-[#6ee7b7]',
  PRO: 'text-[#a5b4fc]',
  ENTERPRISE: 'text-[#fcd34d]',
};

const BILLING_VARIANTS: Record<string, 'active' | 'warning' | 'danger' | 'default'> = {
  UP_TO_DATE: 'active',
  LATE: 'warning',
  SUSPENDED: 'danger',
};

/* ─── Page principale ──────────────────────────────────────── */
export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);

  const { data: tenants, isLoading } = useQuery({
    queryKey: ['admin-tenants'],
    queryFn: () => api.get<Tenant[]>('/tenants/api/v1/tenants').then(r => r.data),
  });

  const { data: users } = useQuery({
    queryKey: ['admin-users-all'],
    queryFn: () => api.get<{ id: string; active: boolean; role: string }[]>('/auth/api/v1/auth/users').then(r => r.data).catch(() => []),
  });

  const activeTenants = (tenants ?? []).filter(t => t.active && !t.archived);
  const totalRevenue = (tenants ?? []).reduce((s, t) => s + (t.platformMonthlyFee ?? 0), 0);
  const lateTenants = (tenants ?? []).filter(t => t.platformBillingStatus === 'LATE' || t.platformBillingStatus === 'SUSPENDED');
  const activeUsers = (users ?? []).filter(u => u.active).length;
  const topTenants = [...(tenants ?? [])].sort((a, b) => (b.platformMonthlyFee ?? 0) - (a.platformMonthlyFee ?? 0)).slice(0, 5);

  return (
    <div className="animate-in space-y-6">
      {showModal && <NewGymModal onClose={() => setShowModal(false)} onCreated={() => setShowModal(false)} />}

      <PageHeader
        title="Administration"
        subtitle="Vue globale de la plateforme FitTrace"
      />

      {/* KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<Building2 size={18} />}
          label="Salles actives"
          value={isLoading ? '...' : activeTenants.length}
          loading={isLoading}
        />
        <StatCard
          icon={<Users size={18} />}
          label="Utilisateurs actifs"
          value={isLoading ? '...' : activeUsers}
          loading={isLoading}
          iconColor="text-[#a5b4fc]"
        />
        <StatCard
          icon={<DollarSign size={18} />}
          label="Revenus mensuels"
          value={isLoading ? '...' : `${totalRevenue.toLocaleString('fr-FR')} FCFA`}
          loading={isLoading}
          iconColor="text-[#fcd34d]"
        />
        <StatCard
          icon={<TrendingUp size={18} />}
          label="Paiements en retard"
          value={isLoading ? '...' : lateTenants.length}
          loading={isLoading}
          iconColor="text-[#fca5a5]"
        />
      </div>

      {/* Graphiques */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card padding="md">
          <h3 className="text-sm font-semibold text-white mb-4">Revenus par salle (top 5)</h3>
          {topTenants.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-white/30">
              <Building2 size={28} className="mb-2" />
              <p className="text-xs">Aucune salle configurée</p>
            </div>
          ) : (
            <BarChart
              data={topTenants.map(t => ({ label: t.name, value: t.platformMonthlyFee ?? 0 }))}
              height="250px"
            />
          )}
        </Card>

        <Card padding="md">
          <h3 className="text-sm font-semibold text-white mb-4">Statut de facturation</h3>
          <BarChart
            data={[
              { label: 'À jour', value: (tenants ?? []).filter(t => t.platformBillingStatus === 'UP_TO_DATE').length },
              { label: 'En retard', value: (tenants ?? []).filter(t => t.platformBillingStatus === 'LATE').length },
              { label: 'Suspendu', value: (tenants ?? []).filter(t => t.platformBillingStatus === 'SUSPENDED').length },
            ]}
            height="250px"
          />
        </Card>
      </div>

      {/* Late billing alert */}
      {lateTenants.length > 0 && (
        <Card className="border-[rgba(239,68,68,0.25)] bg-[rgba(239,68,68,0.05)]" padding="md">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="text-[#fca5a5] flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-[var(--text)]">
                {lateTenants.length} salle{lateTenants.length > 1 ? 's' : ''} avec paiement en retard
              </p>
              <p className="text-xs text-[var(--text-2)] mt-0.5">
                {lateTenants.map(t => t.name).join(', ')}
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Tenants list */}
      <Card padding="none">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center gap-2">
          <Building2 size={15} className="text-[var(--text-2)]" />
          <h3 className="text-sm font-semibold text-[var(--text)]">Toutes les salles</h3>
          {tenants && <Badge variant="default">{tenants.length}</Badge>}
          <div className="ml-auto">
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowModal(true)}
            >
              <Plus size={14} className="mr-1" /> Nouvelle salle
            </Button>
          </div>
        </div>
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="lg" className="text-[var(--accent)]" />
          </div>
        ) : !tenants || tenants.length === 0 ? (
          <EmptyState icon={<Building2 size={22} />} title="Aucune salle enregistrée" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  <th className="text-left px-5 py-3 text-xs font-medium text-[var(--text-3)] uppercase tracking-wide">Salle</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-3)] uppercase tracking-wide hidden sm:table-cell">Plan</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-3)] uppercase tracking-wide">Facturation</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-3)] uppercase tracking-wide hidden md:table-cell">Frais/mois</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-3)] uppercase tracking-wide hidden lg:table-cell">Statut</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-3)] uppercase tracking-wide hidden lg:table-cell">Créée le</th>
                  <th className="px-4 py-3 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {tenants.map(t => (
                  <tr
                    key={t.id}
                    className="hover:bg-[rgba(var(--ink-rgb),0.02)] transition-colors cursor-pointer"
                    onClick={() => navigate(`/admin/gyms/${t.id}`)}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={t.name} size="sm" />
                        <div>
                          <p className="text-sm font-medium text-[var(--text)]">{t.name}</p>
                          <p className="text-xs text-[var(--text-3)]">{t.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span className={`text-xs font-medium ${PLAN_COLORS[t.platformPlan ?? ''] ?? 'text-[var(--text-2)]'}`}>
                        {t.platformPlan ?? '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={BILLING_VARIANTS[t.platformBillingStatus ?? ''] ?? 'default'}>
                        {t.platformBillingStatus ?? '—'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-sm text-[var(--text-2)] hidden md:table-cell">
                      {t.platformMonthlyFee ? `${t.platformMonthlyFee.toLocaleString('fr-FR')} FCFA` : '—'}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      {t.active && !t.archived ? (
                        <span className="flex items-center gap-1.5 text-xs text-[#6ee7b7]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#4ade80]" /> Actif
                        </span>
                      ) : t.archived ? (
                        <span className="flex items-center gap-1.5 text-xs text-[var(--text-3)]">
                          <Archive size={10} /> Archivé
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 text-xs text-[#fca5a5]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#fb923c]" /> Inactif
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--text-3)] hidden lg:table-cell">
                      {new Date(t.createdAt).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="px-4 py-3 text-white/20">
                      <ChevronRight size={14} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
