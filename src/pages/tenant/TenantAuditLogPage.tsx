import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  History, User as UserIcon, Users, CreditCard, ShieldCheck,
  CheckCircle2, XCircle, PauseCircle, PlayCircle, Pencil, Trash2, Plus, LogOut,
} from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import api from '../../lib/api';
import type { AuditLog, PageResponse } from '../../types';

const ACTION_LABELS: Record<string, string> = {
  CREATE: 'Création',
  UPDATE: 'Modification',
  DELETE: 'Suppression',
  ACTIVATE: 'Activation',
  DEACTIVATE: 'Désactivation',
  ARCHIVE: 'Archivage',
  HARD_DELETE: 'Suppression définitive',
  SUSPEND: 'Suspension',
  REACTIVATE: 'Réactivation',
  APPROVE_LEAVE: 'Départ validé',
  REJECT_LEAVE: 'Départ refusé',
  VALIDATE_PAYMENT: 'Paiement validé',
  REJECT_PAYMENT: 'Paiement refusé',
  CORRECT: 'Correction',
};

const ACTION_ICON: Record<string, React.ReactNode> = {
  CREATE: <Plus size={14} />,
  UPDATE: <Pencil size={14} />,
  DELETE: <Trash2 size={14} />,
  ACTIVATE: <CheckCircle2 size={14} />,
  DEACTIVATE: <XCircle size={14} />,
  ARCHIVE: <Trash2 size={14} />,
  HARD_DELETE: <Trash2 size={14} />,
  SUSPEND: <PauseCircle size={14} />,
  REACTIVATE: <PlayCircle size={14} />,
  APPROVE_LEAVE: <LogOut size={14} />,
  REJECT_LEAVE: <XCircle size={14} />,
  VALIDATE_PAYMENT: <CreditCard size={14} />,
  REJECT_PAYMENT: <XCircle size={14} />,
  CORRECT: <Pencil size={14} />,
};

const ACTION_COLOR: Record<string, string> = {
  CREATE: '#4ade80', UPDATE: '#22d3ee', DELETE: '#f87171', ACTIVATE: '#4ade80',
  DEACTIVATE: '#94a3b8', ARCHIVE: '#f87171', HARD_DELETE: '#f87171',
  SUSPEND: '#fb923c', REACTIVATE: '#4ade80', APPROVE_LEAVE: '#60a5fa',
  REJECT_LEAVE: '#f87171', VALIDATE_PAYMENT: '#4ade80', REJECT_PAYMENT: '#f87171',
  CORRECT: '#a78bfa',
};

const ENTITY_LABELS: Record<string, string> = {
  CLIENT: 'Client',
  SUBSCRIPTION: 'Abonnement',
  SUBSCRIPTION_PLAN: 'Plan tarifaire',
  USER: 'Compte',
};

const ROLE_LABELS: Record<string, string> = {
  GYM_OWNER: 'Propriétaire',
  STAFF: 'Staff',
  SUPER_ADMIN: 'Super Admin',
  CLIENT: 'Client',
};

type ActorFilter = 'ALL' | 'STAFF' | 'GYM_OWNER';

export default function TenantAuditLogPage() {
  const { user } = useAuthStore();
  const tenantId = user?.tenantId ?? '';
  const [page, setPage] = useState(0);
  const [actorFilter, setActorFilter] = useState<ActorFilter>('ALL');
  const size = 25;

  const { data, isLoading } = useQuery({
    queryKey: ['audit-log', tenantId, page],
    queryFn: () =>
      api.get<PageResponse<AuditLog>>(`/audit/api/v1/audit-logs/tenant/${tenantId}?page=${page}&size=${size}`)
        .then(r => r.data),
    enabled: !!tenantId,
  });

  const logs = (data?.content ?? []).filter(l => actorFilter === 'ALL' || l.actorRole === actorFilter);

  return (
    <div className="animate-in space-y-5">
      <PageHeader
        title="Journal d'activité"
        subtitle="Toutes les actions de gestion effectuées par vous et votre équipe"
      />

      {/* Filtre par acteur */}
      <div className="flex gap-1.5 flex-wrap">
        {([
          { id: 'ALL' as const, label: 'Tous', icon: <History size={13} /> },
          { id: 'STAFF' as const, label: 'Staff uniquement', icon: <Users size={13} /> },
          { id: 'GYM_OWNER' as const, label: 'Moi uniquement', icon: <ShieldCheck size={13} /> },
        ]).map(f => (
          <button
            key={f.id}
            onClick={() => setActorFilter(f.id)}
            className="flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-bold transition-all duration-150"
            style={
              actorFilter === f.id
                ? { background: 'rgba(34,211,238,0.15)', color: '#22d3ee', border: '1px solid rgba(34,211,238,0.3)' }
                : { background: 'rgba(var(--ink-rgb),0.04)', border: '1px solid rgba(var(--ink-rgb),0.08)', color: 'var(--text-2)' }
            }
          >
            {f.icon} {f.label}
          </button>
        ))}
      </div>

      <Card padding="none">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="lg" className="text-[#22d3ee]" />
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon={<History size={22} />}
            title="Aucune action enregistrée"
            description={actorFilter === 'STAFF' ? "Votre équipe n'a encore effectué aucune action de gestion." : 'Les actions de gestion (suspensions, validations de paiement, modifications de plan…) apparaîtront ici.'}
          />
        ) : (
          <div className="divide-y" style={{ borderColor: 'rgba(var(--ink-rgb),0.05)' }}>
            {logs.map(log => (
              <div key={log.id} className="flex items-start gap-3 px-5 py-3.5">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5"
                  style={{ background: `${ACTION_COLOR[log.action] ?? '#94a3b8'}1a`, color: ACTION_COLOR[log.action] ?? '#94a3b8' }}
                >
                  {ACTION_ICON[log.action] ?? <History size={14} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-white">
                      {ACTION_LABELS[log.action] ?? log.action}
                    </p>
                    <span className="text-xs text-white/40">·</span>
                    <span className="text-xs text-white/50">{ENTITY_LABELS[log.entityType] ?? log.entityType}</span>
                  </div>
                  {log.description && (
                    <p className="text-xs text-white/60 mt-0.5">{log.description}</p>
                  )}
                  <div className="flex items-center gap-2 mt-1.5">
                    <Avatar name={log.actorName ?? '?'} size="sm" />
                    <span className="text-xs font-semibold text-white/70">{log.actorName ?? 'Utilisateur inconnu'}</span>
                    {log.actorRole && (
                      <Badge variant={log.actorRole === 'STAFF' ? 'warning' : 'default'}>
                        {ROLE_LABELS[log.actorRole] ?? log.actorRole}
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs text-white/40 flex-shrink-0">
                  <UserIcon size={11} className="opacity-0" />
                  {new Date(log.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                  {' '}
                  {new Date(log.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-between px-1">
          <span className="text-xs text-white/40">
            Page {page + 1} / {data.totalPages} · {data.totalElements} action{data.totalElements > 1 ? 's' : ''}
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage(p => Math.max(0, p - 1))}>
              Précédent
            </Button>
            <Button variant="secondary" size="sm" disabled={data.last} onClick={() => setPage(p => p + 1)}>
              Suivant
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
