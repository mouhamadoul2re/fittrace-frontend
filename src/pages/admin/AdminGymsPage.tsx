import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Building2, Plus, Search,
  ToggleLeft, ToggleRight, Archive, ChevronRight, AlertTriangle,
} from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import NewGymModal from '../../components/NewGymModal';
import api from '../../lib/api';
import { resolveLogoUrl } from '../../lib/media';
import type { Tenant } from '../../types';

// ── Toast ─────────────────────────────────────────────────────────────────────
function Toast({ msg, type, onDone }: { msg: string; type: 'success' | 'error'; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [onDone]);
  const ok = type === 'success';
  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-3 rounded-2xl text-sm font-semibold shadow-xl"
      style={{
        background: ok ? 'rgba(74,222,128,0.15)' : 'rgba(248,113,113,0.15)',
        border: `1px solid ${ok ? 'rgba(74,222,128,0.3)' : 'rgba(248,113,113,0.3)'}`,
        color: ok ? '#4ade80' : '#f87171',
      }}
    >
      {msg}
    </div>
  );
}

// ── ConfirmModal ──────────────────────────────────────────────────────────────
function ConfirmModal({
  title, description, confirmLabel, danger,
  loading, onConfirm, onCancel,
}: {
  title: string; description: string; confirmLabel: string;
  danger?: boolean; loading?: boolean;
  onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)' }}
    >
      <div className="glass-card dropdown-panel w-full max-w-sm p-6 scale-in">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: danger ? 'rgba(248,113,113,0.1)' : 'rgba(251,146,60,0.1)' }}>
            <AlertTriangle size={18} style={{ color: danger ? '#f87171' : '#fb923c' }} />
          </div>
          <div>
            <h3 className="font-bold text-white text-sm">{title}</h3>
            <p className="text-xs mt-1" style={{ color: 'rgba(var(--ink-rgb),0.45)' }}>{description}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={onCancel} className="btn-secondary flex-1 py-2.5 text-sm">
            Annuler
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 py-2.5 text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all"
            style={{
              background: danger ? 'rgba(248,113,113,0.15)' : 'rgba(251,146,60,0.15)',
              border: `1px solid ${danger ? 'rgba(248,113,113,0.3)' : 'rgba(251,146,60,0.3)'}`,
              color: danger ? '#f87171' : '#fb923c',
            }}
          >
            {loading ? <Spinner size="sm" /> : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Page principale ───────────────────────────────────────────────────────────
type Filter = 'all' | 'active' | 'inactive' | 'archived';

export default function AdminGymsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [confirm, setConfirm] = useState<{ tenant: Tenant; action: 'toggle' | 'archive' } | null>(null);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => setToast({ msg, type });

  // Clé dédiée (pas 'admin-tenants') : ce queryKey est partagé par AdminDashboardPage / AdminStatsPage /
  // AdminBillingPage / AdminUsersPage, qui ne veulent que les salles non archivées. React Query
  // identifie le cache uniquement par clé (pas par queryFn) — réutiliser la même clé ici ferait
  // hériter silencieusement du résultat (sans les archivées) déjà chargé par une de ces pages.
  const { data: tenants, isLoading } = useQuery({
    queryKey: ['admin-tenants-all'],
    // L'endpoint principal exclut les salles archivées (findByArchivedFalse côté backend) : sans le
    // second appel, une salle archivée disparaît purement et simplement de la liste, y compris de
    // l'onglet "Archivées" qui filtre côté client sur ces mêmes données.
    queryFn: () =>
      Promise.all([
        api.get<Tenant[]>('/tenants/api/v1/tenants').then(r => r.data),
        api.get<Tenant[]>('/tenants/api/v1/tenants/archived').then(r => r.data),
      ]).then(([active, archived]) => [...active, ...archived]),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      api.patch(`/tenants/api/v1/tenants/${id}/toggle?active=${!active}`),
    onSuccess: (_, { id, active }) => {
      qc.invalidateQueries({ queryKey: ['admin-tenants'] });
      qc.invalidateQueries({ queryKey: ['admin-tenants-all'] });
      qc.invalidateQueries({ queryKey: ['admin-tenant', id] });
      showToast(active ? 'Salle désactivée' : 'Salle activée');
      setConfirm(null);
    },
    onError: () => { showToast('Erreur', 'error'); setConfirm(null); },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/tenants/api/v1/tenants/${id}`),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ['admin-tenants'] });
      qc.invalidateQueries({ queryKey: ['admin-tenants-all'] });
      qc.invalidateQueries({ queryKey: ['admin-tenant', id] });
      showToast('Salle archivée');
      setConfirm(null);
    },
    onError: () => { showToast('Erreur', 'error'); setConfirm(null); },
  });

  const counts = {
    all:      (tenants ?? []).length,
    active:   (tenants ?? []).filter(t => t.active && !t.archived).length,
    inactive: (tenants ?? []).filter(t => !t.active && !t.archived).length,
    archived: (tenants ?? []).filter(t => t.archived).length,
  };

  const filtered = (tenants ?? []).filter(t => {
    const matchSearch = t.name.toLowerCase().includes(search.toLowerCase()) || t.slug.toLowerCase().includes(search.toLowerCase());
    if (!matchSearch) return false;
    if (filter === 'active')   return t.active && !t.archived;
    if (filter === 'inactive') return !t.active && !t.archived;
    if (filter === 'archived') return t.archived;
    return true;
  });

  const FILTERS: { key: Filter; label: string; color?: string }[] = [
    { key: 'all',      label: `Toutes (${counts.all})` },
    { key: 'active',   label: `Actives (${counts.active})`,   color: '#4ade80' },
    { key: 'inactive', label: `Inactives (${counts.inactive})`, color: '#fb923c' },
    { key: 'archived', label: `Archivées (${counts.archived})`, color: '#94a3b8' },
  ];

  return (
    <div className="animate-in space-y-5">
      {showModal && (
        <NewGymModal
          onClose={() => setShowModal(false)}
          onCreated={name => showToast(`Salle "${name}" créée avec succès !`)}
        />
      )}
      {toast && <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />}

      {/* ConfirmModal */}
      {confirm && (
        <ConfirmModal
          title={confirm.action === 'toggle'
            ? (confirm.tenant.active ? 'Désactiver la salle ?' : 'Activer la salle ?')
            : 'Archiver la salle ?'}
          description={confirm.action === 'toggle'
            ? (confirm.tenant.active
                ? `Les membres de ${confirm.tenant.name} ne pourront plus accéder à l'application.`
                : `${confirm.tenant.name} sera de nouveau accessible.`)
            : `${confirm.tenant.name} sera archivée et retirée de la liste active. Difficile à annuler.`}
          confirmLabel={confirm.action === 'toggle'
            ? (confirm.tenant.active ? 'Désactiver' : 'Activer')
            : 'Archiver'}
          danger={confirm.action === 'archive' || confirm.tenant.active}
          loading={toggleMutation.isPending || archiveMutation.isPending}
          onConfirm={() => {
            if (confirm.action === 'toggle') toggleMutation.mutate({ id: confirm.tenant.id, active: confirm.tenant.active });
            else archiveMutation.mutate(confirm.tenant.id);
          }}
          onCancel={() => setConfirm(null)}
        />
      )}

      <PageHeader
        title="Salles de sport"
        subtitle={`${tenants?.length ?? 0} établissements enregistrés`}
        action={
          <Button variant="primary" size="sm" onClick={() => setShowModal(true)}>
            <Plus size={14} className="mr-1" /> Nouvelle salle
          </Button>
        }
      />

      {/* Filters + search */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Status tabs */}
        <div className="flex gap-1 p-1 rounded-xl flex-wrap"
          style={{ background: 'rgba(var(--ink-rgb),0.04)', border: '1px solid rgba(var(--ink-rgb),0.07)' }}>
          {FILTERS.map(f => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150"
              style={{
                background: filter === f.key ? 'rgba(34,211,238,0.12)' : 'transparent',
                color: filter === f.key ? '#22d3ee' : 'rgba(var(--ink-rgb),0.4)',
                border: filter === f.key ? '1px solid rgba(34,211,238,0.25)' : '1px solid transparent',
              }}
            >
              {f.key !== 'all' && f.color && (
                <span className="inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle" style={{ background: f.color }} />
              )}
              {f.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            className="input-field pl-10 h-9 text-sm"
            placeholder="Rechercher…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Card padding="none">
        {isLoading ? (
          <div className="flex items-center justify-center py-16"><Spinner size="lg" className="text-[#22d3ee]" /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Building2 size={22} />} title="Aucune salle trouvée" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
                  {['Salle', 'Statut', 'Plan', 'Facturation', 'Frais/mois', 'Créée le', 'Actions'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-white/25">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(t => {
                  const isActive = t.active && !t.archived;
                  return (
                    <tr
                      key={t.id}
                      className="transition-colors hover:bg-white/2 cursor-pointer"
                      style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.04)' }}
                      onClick={() => navigate(`/admin/gyms/${t.id}`)}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={t.name} size="sm" src={resolveLogoUrl(t.logoUrl)} />
                          <div>
                            <p className="text-sm font-semibold text-white">{t.name}</p>
                            <p className="text-[11px] text-white/30 font-mono">{t.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {t.archived ? (
                          <span className="flex items-center gap-1.5 text-xs text-white/30">
                            <Archive size={11} /> Archivée
                          </span>
                        ) : isActive ? (
                          <span className="flex items-center gap-1.5 text-xs text-[#4ade80]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#4ade80]" /> Actif
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 text-xs text-[#fb923c]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#fb923c]" /> Inactif
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-white/50">{t.platformPlan ?? '—'}</td>
                      <td className="px-4 py-3">
                        <Badge variant={t.platformBillingStatus === 'UP_TO_DATE' ? 'active' : t.platformBillingStatus === 'LATE' ? 'warning' : 'danger'}>
                          {t.platformBillingStatus ?? '—'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-white/50">
                        {t.platformMonthlyFee ? `${t.platformMonthlyFee.toLocaleString('fr-FR')} F` : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-white/30">
                        {new Date(t.createdAt).toLocaleDateString('fr-FR')}
                      </td>
                      <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          {!t.archived && (
                            <button
                              title={isActive ? 'Désactiver' : 'Activer'}
                              onClick={() => setConfirm({ tenant: t, action: 'toggle' })}
                              className="w-8 h-8 flex items-center justify-center rounded-xl transition-all"
                              style={{
                                background: isActive ? 'rgba(248,113,113,0.08)' : 'rgba(74,222,128,0.08)',
                                color: isActive ? '#f87171' : '#4ade80',
                                border: `1px solid ${isActive ? 'rgba(248,113,113,0.2)' : 'rgba(74,222,128,0.2)'}`,
                              }}
                              onMouseEnter={e => { e.currentTarget.style.opacity = '0.75'; }}
                              onMouseLeave={e => { e.currentTarget.style.opacity = '1'; }}
                            >
                              {isActive ? <ToggleLeft size={14} /> : <ToggleRight size={14} />}
                            </button>
                          )}
                          {!t.archived && (
                            <button
                              title="Archiver"
                              onClick={() => setConfirm({ tenant: t, action: 'archive' })}
                              className="w-8 h-8 flex items-center justify-center rounded-xl transition-all text-white/25 hover:text-white/60"
                              style={{ background: 'rgba(var(--ink-rgb),0.04)', border: '1px solid rgba(var(--ink-rgb),0.07)' }}
                            >
                              <Archive size={13} />
                            </button>
                          )}
                          <button
                            title="Voir le détail"
                            onClick={() => navigate(`/admin/gyms/${t.id}`)}
                            className="w-8 h-8 flex items-center justify-center rounded-xl transition-all text-white/25 hover:text-white/60"
                            style={{ background: 'rgba(var(--ink-rgb),0.04)', border: '1px solid rgba(var(--ink-rgb),0.07)' }}
                          >
                            <ChevronRight size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
