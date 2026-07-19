import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Search, UserPlus, Users, Filter, MoreHorizontal, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { resolveLogoUrl } from '../../lib/media';
import { EmptyState } from '../../components/ui/EmptyState';
import { Spinner } from '../../components/ui/Spinner';
import api from '../../lib/api';
import type { Client, Subscription } from '../../types';

function daysColor(days: number | undefined) {
  if (days === undefined) return 'var(--text-3)';
  if (days === -1) return '#4ade80';
  if (days <= 0) return '#f87171';
  if (days <= 7) return '#fb923c';
  return '#4ade80';
}

const STATUS_FILTERS = ['ALL', 'ACTIVE', 'SUSPENDED', 'LEAVE_REQUESTED', 'DELETED'] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

const FILTER_LABELS: Record<StatusFilter, string> = {
  ALL: 'Tous',
  ACTIVE: 'Actifs',
  SUSPENDED: 'Suspendus',
  LEAVE_REQUESTED: 'Départs en attente',
  DELETED: 'Supprimés',
};

export default function ClientListPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const tenantId = user?.tenantId ?? '';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(0);
  const ITEMS_PER_PAGE = 50;

  const { data: clients, isLoading } = useQuery({
    queryKey: ['clients', tenantId],
    queryFn: () => api.get<Client[]>(`/clients/api/v1/tenants/${tenantId}/clients`).then(r => r.data),
    enabled: !!tenantId,
  });

  const { data: subs } = useQuery({
    queryKey: ['subscriptions', tenantId],
    queryFn: () => api.get<Subscription[]>(`/subscriptions/api/v1/tenants/${tenantId}/subscriptions`).then(r => r.data),
    enabled: !!tenantId,
  });

  const subByClientId = useMemo(() => {
    const map = new Map<string, Subscription>();
    for (const s of subs ?? []) {
      if (s.status !== 'ACTIVE') continue;
      const existing = map.get(s.clientId);
      if (!existing || (s.endDate ?? '') > (existing.endDate ?? '')) map.set(s.clientId, s);
    }
    return map;
  }, [subs]);

  const suspendMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/clients/api/v1/clients/${id}/suspend?tenantId=${tenantId}&reason=`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clients', tenantId] }),
  });

  const bulkSuspendMutation = useMutation({
    mutationFn: (ids: string[]) => Promise.all(ids.map(id => api.patch(`/clients/api/v1/clients/${id}/suspend?tenantId=${tenantId}&reason=`))),
    onSuccess: (_, ids) => {
      qc.invalidateQueries({ queryKey: ['clients', tenantId] });
      setSelectedIds(new Set());
      // Toast amélioré avec nombre + undo
      const toastMsg = `✓ ${ids.length} client${ids.length > 1 ? 's' : ''} suspendu${ids.length > 1 ? 's' : ''} avec succès`;
      // TODO: Ajouter bouton undo qui rappelle activate sur les IDs
      alert(toastMsg);
    },
  });

  const toggleSelected = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) newSelected.delete(id);
    else newSelected.add(id);
    setSelectedIds(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map(c => c.id)));
    }
  };

  const allFiltered = useMemo(() => {
    if (!clients) return [];
    return clients.filter(c => {
      const matchSearch = !search || [c.fullName, c.firstName, c.lastName, c.phone, c.email ?? '']
        .some(f => f?.toLowerCase().includes(search.toLowerCase()));
      const matchStatus = statusFilter === 'ALL' || c.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [clients, search, statusFilter]);

  const filtered = useMemo(() => {
    const start = page * ITEMS_PER_PAGE;
    return allFiltered.slice(start, start + ITEMS_PER_PAGE);
  }, [allFiltered, page]);

  const totalPages = Math.ceil(allFiltered.length / ITEMS_PER_PAGE);

  const expiringSoonCount = useMemo(
    () => Array.from(subByClientId.values()).filter(s => s.remainingDays !== -1 && s.remainingDays <= 7).length,
    [subByClientId]
  );

  const exportCSV = () => {
    if (!clients) return;
    const headers = ['Nom', 'Téléphone', 'Email', 'Statut', 'Abonnement', 'Jours restants', 'Inscrit le'];
    const rows = filtered.map(c => {
      const sub = subByClientId.get(c.id);
      return [
        c.fullName ?? `${c.firstName} ${c.lastName}`,
        c.phone,
        c.email ?? '-',
        c.status,
        sub?.planName ?? '-',
        sub ? (sub.remainingDays === -1 ? 'Illimité' : String(sub.remainingDays)) : '-',
        c.createdAt ? new Date(c.createdAt).toLocaleDateString('fr-FR') : '-'
      ];
    });

    const csv = [
      headers.join(','),
      ...rows.map(r => r.map(v => `"${v}"`).join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clients-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-in space-y-5 pb-20 md:pb-0">
      <PageHeader
        title="Clients"
        subtitle={`${clients?.length ?? 0} membre${(clients?.length ?? 0) !== 1 ? 's' : ''} au total${expiringSoonCount > 0 ? ` · ${expiringSoonCount} abonnement${expiringSoonCount > 1 ? 's' : ''} expire${expiringSoonCount > 1 ? 'nt' : ''} sous 7j` : ''}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={<Download size={15} />} size="sm" onClick={exportCSV}>
              Exporter
            </Button>
            <Button icon={<UserPlus size={15} />} onClick={() => navigate('/clients/new')}>
              Nouveau client
            </Button>
          </div>
        }
      />

      {/* Bulk Actions Bar */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 glass-card px-6 py-3 flex items-center gap-4 rounded-full">
          <span className="text-sm font-semibold">{selectedIds.size} sélectionné{selectedIds.size > 1 ? 's' : ''}</span>
          <div className="h-6 w-px" style={{ background: 'rgba(var(--ink-rgb),0.1)' }} />
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              if (confirm('Suspendre ces clients ?')) {
                bulkSuspendMutation.mutate(Array.from(selectedIds));
              }
            }}
            disabled={bulkSuspendMutation.isPending}
          >
            Suspendre sélection
          </Button>
          <button
            onClick={() => setSelectedIds(new Set())}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
            style={{ background: 'rgba(var(--ink-rgb),0.04)', color: 'var(--text-2)' }}
          >
            Fermer
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="flex-1 relative">
          <span
            className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-3)' }}
          >
            <Search size={15} />
          </span>
          <input
            type="text"
            placeholder="Rechercher par nom, téléphone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-11"
          />
        </div>
        {/* Status pills */}
        <div className="flex gap-1.5 flex-wrap">
          {STATUS_FILTERS.map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className="flex items-center gap-1.5 px-4 h-[50px] rounded-full text-xs font-bold transition-all duration-150"
              style={
                statusFilter === s
                  ? { background: 'rgba(34,211,238,0.15)', color: '#22d3ee', border: '1px solid rgba(34,211,238,0.3)' }
                  : { background: 'rgba(var(--ink-rgb),0.04)', border: '1px solid rgba(var(--ink-rgb),0.08)', color: 'var(--text-2)' }
              }
            >
              {s === 'ALL' && <Filter size={11} />}
              {FILTER_LABELS[s]}
            </button>
          ))}
        </div>
      </div>

      {/* Pagination info */}
      {allFiltered.length > ITEMS_PER_PAGE && (
        <div className="flex items-center justify-between px-4 py-2 text-xs" style={{ color: 'var(--text-2)' }}>
          <span>
            {allFiltered.length === 0 ? '0' : page * ITEMS_PER_PAGE + 1}–{Math.min((page + 1) * ITEMS_PER_PAGE, allFiltered.length)} sur {allFiltered.length}
          </span>
          <div className="flex gap-1">
            <button
              onClick={() => setPage(Math.max(0, page - 1))}
              disabled={page === 0}
              className="p-1.5 rounded-lg transition-colors disabled:opacity-40"
              style={{ background: 'rgba(var(--ink-rgb),0.04)' }}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
              disabled={page >= totalPages - 1}
              className="p-1.5 rounded-lg transition-colors disabled:opacity-40"
              style={{ background: 'rgba(var(--ink-rgb),0.04)' }}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="glass-card overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="lg" className="text-[#22d3ee]" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Users size={22} />}
            title="Aucun client trouvé"
            description={search ? 'Essayez une autre recherche.' : 'Créez votre premier client.'}
            ctaLabel="Nouveau client"
            onCta={() => navigate('/clients/new')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.06)' }}>
                  <th className="px-5 py-3 w-5">
                    <input
                      type="checkbox"
                      checked={selectedIds.size === filtered.length && filtered.length > 0}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 rounded cursor-pointer"
                    />
                  </th>
                  <th className="text-left px-5 py-3 label">Client</th>
                  <th className="text-left px-4 py-3 label hidden sm:table-cell">Téléphone</th>
                  <th className="text-left px-4 py-3 label">Statut</th>
                  <th className="text-left px-4 py-3 label">Abonnement</th>
                  <th className="text-left px-4 py-3 label hidden lg:table-cell">Inscrit le</th>
                  <th className="px-4 py-3 w-10" />
                </tr>
              </thead>
              <tbody>
                {filtered.map(client => {
                  const name = client.fullName ?? `${client.firstName} ${client.lastName}`;
                  return (
                    <tr
                      key={client.id}
                      className="transition-colors"
                      style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.04)', background: selectedIds.has(client.id) ? 'rgba(34,211,238,0.05)' : 'transparent' }}
                      onMouseEnter={(e) => { if (!selectedIds.has(client.id)) (e.currentTarget as HTMLTableRowElement).style.background = 'rgba(var(--ink-rgb),0.03)'; }}
                      onMouseLeave={(e) => { if (!selectedIds.has(client.id)) (e.currentTarget as HTMLTableRowElement).style.background = 'transparent'; }}
                    >
                      <td className="px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(client.id)}
                          onChange={() => toggleSelected(client.id)}
                          className="w-4 h-4 rounded cursor-pointer"
                        />
                      </td>
                      <td className="px-5 py-3.5 cursor-pointer" onClick={() => navigate(`/clients/${client.id}`)}>
                        <div className="flex items-center gap-3">
                          <Avatar name={name} size="sm" src={resolveLogoUrl(client.photoUrl)} />
                          <div>
                            <p className="text-sm font-semibold text-white">{name}</p>
                            {client.email && (
                              <p className="text-xs" style={{ color: 'var(--text-3)' }}>{client.email}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-sm hidden sm:table-cell" style={{ color: 'var(--text-2)' }}>
                        {client.phone}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={statusVariant(client.status)}>{client.status}</Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        {(() => {
                          const sub = subByClientId.get(client.id);
                          if (!sub) return <span className="text-xs" style={{ color: 'var(--text-3)' }}>Aucun</span>;
                          return (
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold" style={{ color: daysColor(sub.remainingDays) }}>
                                {sub.remainingDays === -1 ? '∞' : `${sub.remainingDays}j`}
                              </span>
                              <span className="text-xs" style={{ color: 'var(--text-3)' }}>{sub.planName ?? ''}</span>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-3.5 text-sm hidden lg:table-cell" style={{ color: 'var(--text-3)' }}>
                        {new Date(client.createdAt).toLocaleDateString('fr-FR')}
                      </td>
                      <td className="px-4 py-3.5" onClick={e => e.stopPropagation()}>
                        <div className="flex gap-1.5 justify-end">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => navigate(`/clients/${client.id}`)}
                          >
                            Voir
                          </Button>
                          {client.status === 'ACTIVE' && (
                            <Button
                              variant="danger"
                              size="sm"
                              loading={suspendMutation.isPending}
                              onClick={() => suspendMutation.mutate(client.id)}
                            >
                              Suspendre
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// silence unused import warning
void MoreHorizontal;
