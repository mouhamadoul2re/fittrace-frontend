import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Building2, Globe, Phone, Mail, MapPin, Hash, User,
  CheckCircle2, Clock, CreditCard, Archive, Trash2,
  ToggleLeft, ToggleRight, AlertTriangle, Pencil, Save, X, Send,
  Users, Search, PauseCircle, PlayCircle, RefreshCw, ClipboardCheck, History,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { resolveLogoUrl } from '../../lib/media';
import { Button } from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import api from '../../lib/api';
import type { Tenant, Client, Subscription, PlatformPlan, PlatformBillingPayment, FeatureRole } from '../../types';
import { FEATURE_KEYS } from '../../types';

const FEATURE_ROLE_LABEL: Record<FeatureRole, string> = {
  GYM_OWNER: 'Propriétaire',
  STAFF: 'Staff',
  CLIENT: 'Client',
};

// ── ConfirmModal ─────────────────────────────────────────────────────────────
function ConfirmModal({
  title, description, confirmLabel, danger, loading, onConfirm, onCancel,
}: {
  title: string; description: string; confirmLabel: string;
  danger?: boolean; loading?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)' }}
    >
      <div className="glass-card w-full max-w-sm p-6 scale-in">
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
          <button onClick={onCancel} className="btn-secondary flex-1 py-2.5 text-sm">Annuler</button>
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

// ── Toast ────────────────────────────────────────────────────────────────────
function Toast({ msg, type, onDone }: { msg: string; type: 'success' | 'error'; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [onDone]);
  const isOk = type === 'success';
  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-3 rounded-2xl text-sm font-semibold shadow-xl"
      style={{
        background: isOk ? 'rgba(74,222,128,0.15)' : 'rgba(248,113,113,0.15)',
        border: `1px solid ${isOk ? 'rgba(74,222,128,0.3)' : 'rgba(248,113,113,0.3)'}`,
        color: isOk ? '#4ade80' : '#f87171',
      }}
    >
      {msg}
    </div>
  );
}

const PLAN_COLOR: Record<string, string> = {
  STARTER:    '#94a3b8',
  BASIC:      '#22d3ee',
  PRO:        '#a78bfa',
  ENTERPRISE: '#fbbf24',
};
function planColor(plan?: string) {
  return PLAN_COLOR[(plan ?? '').toUpperCase()] ?? '#94a3b8';
}

const BILLING_VARIANT: Record<string, 'active' | 'pending_validation' | 'warning' | 'danger'> = {
  UP_TO_DATE: 'active',
  PENDING_VALIDATION: 'pending_validation',
  LATE:       'warning',
  SUSPENDED:  'danger',
};

const STATUS_PRIORITY: Record<string, number> = {
  ACTIVE: 0, PENDING_VALIDATION: 1, SUSPENDED: 2, PENDING: 3, EXPIRED: 4, CANCELLED: 5,
};

function daysColor(days: number | undefined) {
  if (!days || days <= 0) return '#f87171';
  if (days <= 7) return '#fb923c';
  return '#4ade80';
}

// ── RenewModal ───────────────────────────────────────────────────────────────
function RenewModal({
  sub, onClose, onSuccess,
}: { sub: Subscription; onClose: () => void; onSuccess: () => void }) {
  const mutation = useMutation({
    mutationFn: () => api.post(`/subscriptions/api/v1/subscriptions/${sub.id}/renew`, { planId: sub.planId }),
    onSuccess: () => { onSuccess(); onClose(); },
  });

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)' }}
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4">
      <div onClick={e => e.stopPropagation()} className="relative glass-card w-full max-w-sm p-6 scale-in">
        <h3 className="text-base font-bold text-white mb-2">Renouveler l'abonnement</h3>
        <p className="text-sm text-white/50 mb-5">
          Renouveler <strong className="text-[var(--text)]">{sub.planName}</strong> pour{' '}
          <strong className="text-[var(--text)]">{sub.clientName}</strong> ?
        </p>
        <div className="flex gap-2">
          <button className="btn-secondary flex-1 py-2.5 text-sm" onClick={onClose}>Annuler</button>
          <Button variant="primary" className="flex-1" loading={mutation.isPending} onClick={() => mutation.mutate()}>
            Renouveler
          </Button>
        </div>
      </div>
      </div>
    </div>
  );
}

// ── EditOwnerModal ───────────────────────────────────────────────────────────
function EditOwnerModal({
  tenant, loading, error, onSubmit, onCancel,
}: {
  tenant: Tenant;
  loading?: boolean;
  error?: string | null;
  onSubmit: (data: { firstName: string; lastName: string; email: string; phone: string }) => void;
  onCancel: () => void;
}) {
  const [firstName, setFirstName] = useState(tenant.ownerFirstName ?? '');
  const [lastName, setLastName] = useState(tenant.ownerLastName ?? '');
  const [email, setEmail] = useState(tenant.ownerEmail ?? '');
  const [phone, setPhone] = useState(tenant.ownerPhone ?? '');

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(12px)' }}
      onClick={onCancel}
    >
      <div onClick={e => e.stopPropagation()} className="glass-card w-full max-w-md p-6 scale-in">
        <h3 className="text-base font-bold text-white mb-4">Modifier le propriétaire</h3>
        <form onSubmit={e => { e.preventDefault(); onSubmit({ firstName, lastName, email, phone }); }} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label block mb-1.5">Prénom</label>
              <input className="input-field text-sm w-full" placeholder="Prénom" value={firstName} onChange={e => setFirstName(e.target.value)} />
            </div>
            <div>
              <label className="label block mb-1.5">Nom</label>
              <input className="input-field text-sm w-full" placeholder="Nom" value={lastName} onChange={e => setLastName(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="label block mb-1.5">Email</label>
            <input className="input-field text-sm w-full" type="email" placeholder="email@exemple.com" value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label block mb-1.5">Téléphone</label>
            <input className="input-field text-sm w-full" placeholder="+221771234567" value={phone} onChange={e => setPhone(e.target.value)} />
          </div>

          {error && <p className="text-xs px-3 py-2.5 rounded-xl bg-[rgba(248,113,113,0.1)] text-[#f87171] border border-[rgba(248,113,113,0.2)]">{error}</p>}

          <div className="flex gap-2 pt-2 border-t border-white/7">
            <button type="button" onClick={onCancel} className="btn-secondary flex-1 py-2.5 text-sm">Annuler</button>
            <Button type="submit" variant="primary" loading={loading} className="flex-1">
              Enregistrer
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3">
      <div className="text-white/30 mt-0.5 flex-shrink-0">{icon}</div>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-white/25 mb-0.5">{label}</p>
        <p className="text-sm text-white/80">{value}</p>
      </div>
    </div>
  );
}

export default function AdminGymDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [confirm, setConfirm] = useState<{ action: 'toggle' | 'archive' | 'unarchive' | 'hardDelete' } | null>(null);
  const [editingBilling, setEditingBilling] = useState(false);
  const [billingForm, setBillingForm] = useState({
    platformPlan: 'BASIC',
    platformBillingStatus: 'UP_TO_DATE',
    platformMonthlyFee: '',
    platformNextBillingDate: '',
  });
  const [clientSearch, setClientSearch] = useState('');
  const [editingOwner, setEditingOwner] = useState(false);
  const [ownerError, setOwnerError] = useState<string | null>(null);
  const { data: platformPlans } = useQuery({
    queryKey: ['platform-plans'],
    queryFn: () => api.get<PlatformPlan[]>('/tenants/api/v1/platform-plans').then(r => r.data),
  });
  const [renewSub, setRenewSub] = useState<Subscription | null>(null);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => setToast({ msg, type });

  const { data: tenant, isLoading } = useQuery({
    queryKey: ['admin-tenant', id],
    queryFn: () => api.get<Tenant>(`/tenants/api/v1/tenants/${id}`).then(r => r.data),
    enabled: !!id,
  });

  const { data: clients, isLoading: loadingClients } = useQuery({
    queryKey: ['admin-clients', id],
    queryFn: () => api.get<Client[]>(`/clients/api/v1/tenants/${id}/clients`).then(r => r.data),
    enabled: !!id,
  });

  const { data: subscriptions, isLoading: loadingSubs } = useQuery({
    queryKey: ['admin-subscriptions', id],
    queryFn: () => api.get<Subscription[]>(`/subscriptions/api/v1/tenants/${id}/subscriptions`).then(r => r.data),
    enabled: !!id,
  });

  const { data: pendingClaims } = useQuery({
    queryKey: ['admin-pending-claims', id],
    queryFn: () => api.get<Subscription[]>(`/subscriptions/api/v1/subscriptions/pending-claims?tenantId=${id}`).then(r => r.data),
    enabled: !!id,
  });

  const currentSubByClient = new Map<string, Subscription>();
  (subscriptions ?? []).forEach(s => {
    const existing = currentSubByClient.get(s.clientId);
    if (!existing) { currentSubByClient.set(s.clientId, s); return; }
    const pe = STATUS_PRIORITY[existing.status] ?? 9;
    const ps = STATUS_PRIORITY[s.status] ?? 9;
    if (ps < pe || (ps === pe && new Date(s.createdAt) > new Date(existing.createdAt))) {
      currentSubByClient.set(s.clientId, s);
    }
  });

  const filteredClients = (clients ?? []).filter(c => {
    const name = c.fullName ?? `${c.firstName} ${c.lastName}`;
    return name.toLowerCase().includes(clientSearch.toLowerCase()) || c.phone.includes(clientSearch);
  });

  const suspendSubMutation = useMutation({
    mutationFn: (subId: string) => api.patch(`/subscriptions/api/v1/subscriptions/${subId}/suspend?tenantId=${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-subscriptions', id] });
      showToast('Abonnement suspendu');
    },
    onError: () => showToast('Erreur lors de la suspension', 'error'),
  });

  const reactivateSubMutation = useMutation({
    mutationFn: (subId: string) => api.patch(`/subscriptions/api/v1/subscriptions/${subId}/reactivate?tenantId=${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-subscriptions', id] });
      showToast('Abonnement réactivé');
    },
    onError: () => showToast('Erreur lors de la réactivation', 'error'),
  });

  const validateClaimMutation = useMutation({
    mutationFn: (subId: string) => api.post(`/subscriptions/api/v1/subscriptions/${subId}/validate-manual?tenantId=${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-pending-claims', id] });
      qc.invalidateQueries({ queryKey: ['admin-subscriptions', id] });
      showToast('Demande validée');
    },
    onError: () => showToast('Erreur lors de la validation', 'error'),
  });

  const rejectClaimMutation = useMutation({
    mutationFn: (subId: string) => api.post(`/subscriptions/api/v1/subscriptions/${subId}/reject-manual?tenantId=${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-pending-claims', id] });
      showToast('Demande refusée');
    },
    onError: () => showToast('Erreur lors du refus', 'error'),
  });

  const REQUEST_LABELS: Record<string, string> = {
    NEW: 'Nouvel abonnement',
    RENEW: 'Renouvellement',
    UPGRADE: 'Upgrade',
    DOWNGRADE: 'Downgrade',
    CANCEL: 'Résiliation',
  };

  const toggleMutation = useMutation({
    mutationFn: () => api.patch(`/tenants/api/v1/tenants/${id}/toggle?active=${!tenant?.active}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-tenant', id] });
      qc.invalidateQueries({ queryKey: ['admin-tenants'] });
      qc.invalidateQueries({ queryKey: ['admin-tenants-all'] });
      showToast(tenant?.active ? 'Salle désactivée' : 'Salle activée');
      setConfirm(null);
    },
    onError: () => { showToast('Erreur lors de la mise à jour', 'error'); setConfirm(null); },
  });

  const archiveMutation = useMutation({
    mutationFn: () => api.delete(`/tenants/api/v1/tenants/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-tenant', id] });
      qc.invalidateQueries({ queryKey: ['admin-tenants'] });
      qc.invalidateQueries({ queryKey: ['admin-tenants-all'] });
      showToast('Salle archivée');
      setConfirm(null);
    },
    onError: () => { showToast("Erreur lors de l'archivage", 'error'); setConfirm(null); },
  });

  const unarchiveMutation = useMutation({
    mutationFn: () => api.post(`/tenants/api/v1/tenants/${id}/unarchive`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-tenant', id] });
      qc.invalidateQueries({ queryKey: ['admin-tenants'] });
      qc.invalidateQueries({ queryKey: ['admin-tenants-all'] });
      showToast('Salle restaurée');
      setConfirm(null);
    },
    onError: () => { showToast('Erreur lors de la restauration', 'error'); setConfirm(null); },
  });

  const hardDeleteMutation = useMutation({
    mutationFn: () => api.delete(`/tenants/api/v1/tenants/${id}/permanent`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-tenant', id] });
      qc.invalidateQueries({ queryKey: ['admin-tenants'] });
      qc.invalidateQueries({ queryKey: ['admin-tenants-all'] });
      showToast('Salle supprimée définitivement');
      setConfirm(null);
      setTimeout(() => navigate('/admin/gyms'), 1500);
    },
    onError: () => { showToast('Erreur lors de la suppression', 'error'); setConfirm(null); },
  });

  const updateOwnerMutation = useMutation({
    mutationFn: async (data: { firstName: string; lastName: string; email: string; phone: string }) => {
      await api.patch(`/auth/api/v1/auth/users/${tenant?.ownerId}`, data);
      await api.patch(`/tenants/api/v1/tenants/${id}/owner`, {
        ownerFirstName: data.firstName,
        ownerLastName: data.lastName,
        ownerEmail: data.email,
        ownerPhone: data.phone,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-tenant', id] });
      qc.invalidateQueries({ queryKey: ['admin-tenants'] });
      showToast('Propriétaire mis à jour');
      setEditingOwner(false);
      setOwnerError(null);
    },
    onError: (err: any) => setOwnerError(err.response?.data?.message ?? 'Erreur lors de la mise à jour.'),
  });

  const resendCredentialsMutation = useMutation({
    mutationFn: () => api.post<{ message: string }>(
      `/auth/api/v1/auth/users/${tenant?.ownerId}/resend-credentials`,
      { gymName: tenant?.name }
    ),
    onSuccess: (res) => showToast(res.data.message),
    onError: (err: any) => showToast(err.response?.data?.message ?? "Erreur lors de l'envoi.", 'error'),
  });

  const updateBillingMutation = useMutation({
    mutationFn: () => api.put(`/tenants/api/v1/tenants/${id}/platform-billing`, {
      platformPlan: billingForm.platformPlan,
      platformBillingStatus: billingForm.platformBillingStatus,
      platformMonthlyFee: billingForm.platformMonthlyFee ? Number(billingForm.platformMonthlyFee) : null,
      platformNextBillingDate: billingForm.platformNextBillingDate || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-tenant', id] });
      qc.invalidateQueries({ queryKey: ['admin-tenants'] });
      qc.invalidateQueries({ queryKey: ['admin-tenants-all'] });
      showToast('Facturation mise à jour');
      setEditingBilling(false);
    },
    onError: () => showToast('Erreur lors de la mise à jour de la facturation', 'error'),
  });

  const validateBillingMutation = useMutation({
    mutationFn: () => api.post(`/tenants/api/v1/tenants/${id}/platform-billing/validate`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-tenant', id] });
      qc.invalidateQueries({ queryKey: ['admin-tenants'] });
      qc.invalidateQueries({ queryKey: ['admin-tenants-all'] });
      qc.invalidateQueries({ queryKey: ['platform-billing-history', id] });
      showToast('Paiement validé');
    },
    onError: () => showToast('Erreur lors de la validation', 'error'),
  });

  const rejectBillingMutation = useMutation({
    mutationFn: () => api.post(`/tenants/api/v1/tenants/${id}/platform-billing/reject`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-tenant', id] });
      qc.invalidateQueries({ queryKey: ['admin-tenants'] });
      qc.invalidateQueries({ queryKey: ['admin-tenants-all'] });
      qc.invalidateQueries({ queryKey: ['platform-billing-history', id] });
      showToast('Déclaration refusée');
    },
    onError: () => showToast('Erreur lors du refus', 'error'),
  });

  const { data: billingHistory } = useQuery({
    queryKey: ['platform-billing-history', id],
    queryFn: () => api.get<PlatformBillingPayment[]>(`/tenants/api/v1/tenants/${id}/platform-billing/history`).then(r => r.data),
    enabled: !!id,
  });

  const updateFeaturesMutation = useMutation({
    mutationFn: (disabledFeatures: string[]) => api.patch(`/tenants/api/v1/tenants/${id}/features`, { disabledFeatures }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-tenant', id] });
      showToast('Fonctionnalités mises à jour');
    },
    onError: () => showToast('Erreur lors de la mise à jour des fonctionnalités', 'error'),
  });

  function toggleFeature(key: string, role: string) {
    const featureKey = `${role}:${key}`;
    const current = new Set(tenant?.disabledFeatures ?? []);
    if (current.has(featureKey)) current.delete(featureKey); else current.add(featureKey);
    updateFeaturesMutation.mutate(Array.from(current));
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" className="text-[#22d3ee]" />
      </div>
    );
  }

  if (!tenant) {
    return (
      <EmptyState
        title="Salle introuvable"
        description="Cette salle n'existe pas ou a été supprimée."
        ctaLabel="Retour"
        onCta={() => navigate('/admin/gyms')}
      />
    );
  }

  const isActive = tenant.active && !tenant.archived;

  return (
    <div className="animate-in space-y-5">
      {toast && <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />}

      {/* ConfirmModal */}
      {confirm && (
        <ConfirmModal
          title={confirm.action === 'toggle'
            ? (isActive ? 'Désactiver la salle ?' : 'Activer la salle ?')
            : confirm.action === 'archive' ? 'Archiver la salle ?'
            : confirm.action === 'unarchive' ? 'Restaurer la salle ?'
            : 'Supprimer définitivement ?'}
          description={confirm.action === 'toggle'
            ? (isActive
                ? `Les membres de ${tenant.name} ne pourront plus accéder à l'application.`
                : `${tenant.name} sera de nouveau accessible.`)
            : confirm.action === 'archive'
              ? `${tenant.name} sera archivée et retirée de la liste active.`
              : confirm.action === 'unarchive'
                ? `${tenant.name} sera restaurée et réapparaîtra dans la liste active.`
                : `Suppression définitive et irréversible de ${tenant.name} et de toutes ses données. Cette action NE PEUT PAS être annulée.`}
          confirmLabel={confirm.action === 'toggle' ? (isActive ? 'Désactiver' : 'Activer') : confirm.action === 'archive' ? 'Archiver' : confirm.action === 'unarchive' ? 'Restaurer' : 'Supprimer définitivement'}
          danger={confirm.action === 'archive' || confirm.action === 'hardDelete' || isActive}
          loading={toggleMutation.isPending || archiveMutation.isPending || unarchiveMutation.isPending || hardDeleteMutation.isPending}
          onConfirm={() => {
            if (confirm.action === 'toggle') toggleMutation.mutate();
            else if (confirm.action === 'archive') archiveMutation.mutate();
            else if (confirm.action === 'unarchive') unarchiveMutation.mutate();
            else hardDeleteMutation.mutate();
          }}
          onCancel={() => setConfirm(null)}
        />
      )}

      {renewSub && (
        <RenewModal
          sub={renewSub}
          onClose={() => setRenewSub(null)}
          onSuccess={() => {
            qc.invalidateQueries({ queryKey: ['admin-subscriptions', id] });
            showToast('Abonnement renouvelé');
          }}
        />
      )}

      {/* Back */}
      <button
        onClick={() => navigate('/admin/gyms')}
        className="flex items-center gap-1.5 text-sm text-white/40 hover:text-white transition-colors"
      >
        <ArrowLeft size={14} /> Retour aux salles
      </button>

      {/* Header */}
      <Card padding="md">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            {tenant.logoUrl ? (
              <img src={tenant.logoUrl} alt={tenant.name} className="w-14 h-14 rounded-2xl object-cover" />
            ) : (
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.2)' }}
              >
                <Building2 size={24} className="text-[#22d3ee]" />
              </div>
            )}
            <div>
              <h1 className="text-xl font-bold text-white">{tenant.name}</h1>
              <p className="text-sm text-white/40 mt-0.5">/{tenant.slug}</p>
              <div className="flex items-center gap-2 mt-2">
                {isActive ? (
                  <span className="flex items-center gap-1.5 text-xs text-[#4ade80]">
                    <CheckCircle2 size={12} /> Actif
                  </span>
                ) : tenant.archived ? (
                  <span className="flex items-center gap-1.5 text-xs text-white/30">
                    <Archive size={12} /> Archivé
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-xs text-white/30">
                    <Clock size={12} /> Inactif
                  </span>
                )}
                {tenant.platformPlan && (
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                    style={{
                      background: `${planColor(tenant.platformPlan)}18`,
                      color: planColor(tenant.platformPlan),
                      border: `1px solid ${planColor(tenant.platformPlan)}30`,
                    }}
                  >
                    {tenant.platformPlan}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            {!tenant.archived && (
              <Button
                variant={isActive ? 'danger' : 'primary'}
                size="sm"
                icon={isActive ? <ToggleLeft size={14} /> : <ToggleRight size={14} />}
                onClick={() => setConfirm({ action: 'toggle' })}
              >
                {isActive ? 'Désactiver' : 'Activer'}
              </Button>
            )}
            {!tenant.archived && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Archive size={14} />}
                onClick={() => setConfirm({ action: 'archive' })}
              >
                Archiver
              </Button>
            )}
            {tenant.archived && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Archive size={14} />}
                  onClick={() => setConfirm({ action: 'unarchive' })}
                >
                  Restaurer
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={<Trash2 size={14} />}
                  onClick={() => setConfirm({ action: 'hardDelete' })}
                >
                  Supprimer définitivement
                </Button>
              </>
            )}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* General info */}
        <Card padding="md">
          <h3 className="text-sm font-semibold text-white mb-4">Informations générales</h3>
          <div className="space-y-4">
            <InfoRow icon={<Hash size={15} />} label="ID" value={tenant.id} />
            <InfoRow icon={<Mail size={15} />} label="Email" value={tenant.email} />
            <InfoRow icon={<Phone size={15} />} label="Téléphone" value={tenant.phone} />
            <InfoRow icon={<MapPin size={15} />} label="Adresse" value={tenant.address} />
            <InfoRow icon={<Globe size={15} />} label="Slug" value={`/${tenant.slug}`} />
            {tenant.description && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/25 mb-1">Description</p>
                <p className="text-sm text-white/60">{tenant.description}</p>
              </div>
            )}
            {tenant.openingHours && (
              <div className="flex items-start gap-3">
                <Clock size={15} className="text-white/30 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-white/25 mb-0.5">Horaires</p>
                  <p className="text-sm text-white/80">{tenant.openingHours}</p>
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Billing */}
        <Card padding="md">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Facturation plateforme</h3>
            {!editingBilling && (
              <button
                onClick={() => {
                  setBillingForm({
                    platformPlan: tenant.platformPlan ?? 'BASIC',
                    platformBillingStatus: tenant.platformBillingStatus ?? 'UP_TO_DATE',
                    platformMonthlyFee: tenant.platformMonthlyFee != null ? String(tenant.platformMonthlyFee) : '',
                    platformNextBillingDate: tenant.platformNextBillingDate ?? '',
                  });
                  setEditingBilling(true);
                }}
                className="flex items-center gap-1 text-[11px] font-semibold transition-colors"
                style={{ color: 'rgba(var(--ink-rgb),0.35)' }}
                onMouseEnter={e => (e.currentTarget.style.color = '#22d3ee')}
                onMouseLeave={e => (e.currentTarget.style.color = 'rgba(var(--ink-rgb),0.35)')}
              >
                <Pencil size={11} /> Modifier
              </button>
            )}
          </div>

          {editingBilling ? (
            <div className="space-y-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/25 mb-1">Plan</p>
                <select
                  className="input-field text-sm w-full"
                  value={billingForm.platformPlan}
                  onChange={e => setBillingForm(f => ({ ...f, platformPlan: e.target.value }))}
                  style={{ cursor: 'pointer' }}
                >
                  {(platformPlans ?? []).filter(p => p.active).map(p => (
                    <option key={p.id} value={p.name}>{p.name} ({p.monthlyPriceFcfa.toLocaleString('fr-FR')} FCFA/mois)</option>
                  ))}
                  {!(platformPlans ?? []).some(p => p.name === billingForm.platformPlan) && billingForm.platformPlan && (
                    <option value={billingForm.platformPlan}>{billingForm.platformPlan}</option>
                  )}
                </select>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/25 mb-1">Statut</p>
                <select
                  className="input-field text-sm w-full"
                  value={billingForm.platformBillingStatus}
                  onChange={e => setBillingForm(f => ({ ...f, platformBillingStatus: e.target.value }))}
                  style={{ cursor: 'pointer' }}
                >
                  {['UP_TO_DATE', 'PENDING_VALIDATION', 'LATE', 'SUSPENDED'].map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/25 mb-1">Frais mensuel (FCFA)</p>
                <input
                  type="number"
                  className="input-field text-sm w-full"
                  value={billingForm.platformMonthlyFee}
                  onChange={e => setBillingForm(f => ({ ...f, platformMonthlyFee: e.target.value }))}
                />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/25 mb-1">Prochaine échéance</p>
                <input
                  type="date"
                  className="input-field text-sm w-full"
                  value={billingForm.platformNextBillingDate}
                  onChange={e => setBillingForm(f => ({ ...f, platformNextBillingDate: e.target.value }))}
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => updateBillingMutation.mutate()}
                  disabled={updateBillingMutation.isPending}
                  className="flex items-center justify-center gap-1.5 flex-1 py-2 rounded-xl text-xs font-bold transition-all"
                  style={{ background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.2)', color: '#4ade80' }}
                >
                  {updateBillingMutation.isPending ? <Spinner size="sm" /> : <Save size={13} />} Enregistrer
                </button>
                <button
                  onClick={() => setEditingBilling(false)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all text-white/30 hover:text-white/60"
                  style={{ background: 'rgba(var(--ink-rgb),0.05)', border: '1px solid rgba(var(--ink-rgb),0.08)' }}
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/25 mb-2">Plan</p>
                {tenant.platformPlan ? (
                  <span
                    className="px-3 py-1.5 rounded-xl text-sm font-bold"
                    style={{
                      background: `${planColor(tenant.platformPlan)}15`,
                      color: planColor(tenant.platformPlan),
                      border: `1px solid ${planColor(tenant.platformPlan)}30`,
                    }}
                  >
                    {tenant.platformPlan}
                  </span>
                ) : <span className="text-sm text-white/30">—</span>}
              </div>

              <div className="bg-white/4 rounded-2xl p-4 flex items-center gap-3">
                <CreditCard size={20} className="text-[#22d3ee]" />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-white/25 mb-0.5">Frais mensuel</p>
                  <p className="text-lg font-black text-white">
                    {tenant.platformMonthlyFee
                      ? `${tenant.platformMonthlyFee.toLocaleString('fr-FR')} FCFA`
                      : '—'}
                  </p>
                </div>
              </div>

              {tenant.platformBillingStatus && (
                <div className="flex items-center justify-between">
                  <p className="text-sm text-white/50">Statut facturation</p>
                  <Badge variant={BILLING_VARIANT[tenant.platformBillingStatus] ?? 'default'}>
                    {tenant.platformBillingStatus}
                  </Badge>
                </div>
              )}

              {tenant.platformNextBillingDate && (
                <div className="flex items-center justify-between">
                  <p className="text-sm text-white/50">Prochaine échéance</p>
                  <p className="text-sm font-semibold text-white">
                    {new Date(tenant.platformNextBillingDate).toLocaleDateString('fr-FR', {
                      day: 'numeric', month: 'long', year: 'numeric',
                    })}
                  </p>
                </div>
              )}

              {tenant.platformBillingStatus === 'PENDING_VALIDATION' && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => rejectBillingMutation.mutate()}
                    disabled={rejectBillingMutation.isPending || validateBillingMutation.isPending}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all"
                    style={{ background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.2)', color: '#f87171' }}
                  >
                    Refuser
                  </button>
                  <button
                    onClick={() => validateBillingMutation.mutate()}
                    disabled={validateBillingMutation.isPending || rejectBillingMutation.isPending}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all"
                    style={{ background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.2)', color: '#4ade80' }}
                  >
                    {validateBillingMutation.isPending ? <Spinner size="sm" /> : <RefreshCw size={12} />} Valider
                  </button>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Historique de facturation */}
      {billingHistory && billingHistory.length > 0 && (
        <Card padding="none">
          <div className="px-5 py-4 border-b border-white/8 flex items-center gap-2">
            <History size={15} className="text-white/50" />
            <h3 className="text-sm font-semibold text-white">Historique de facturation</h3>
            <Badge variant="default">{billingHistory.length}</Badge>
          </div>
          <div className="divide-y divide-white/5">
            {billingHistory.map(p => (
              <div key={p.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {p.status === 'UP_TO_DATE' ? (
                    <CheckCircle2 size={14} className="text-[#4ade80] flex-shrink-0" />
                  ) : (
                    <AlertTriangle size={14} className="text-[#f87171] flex-shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">
                      {p.status === 'UP_TO_DATE' ? 'Paiement validé' : 'Déclaration refusée'}
                    </p>
                    <p className="text-xs text-white/40">
                      {new Date(p.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  {p.status === 'UP_TO_DATE' && p.amountFcfa != null ? (
                    <span className="text-sm font-semibold text-[#4ade80]">{p.amountFcfa.toLocaleString('fr-FR')} FCFA</span>
                  ) : p.declaredAmountFcfa != null ? (
                    <span className="text-xs text-white/40">{p.declaredAmountFcfa.toLocaleString('fr-FR')} FCFA déclarés</span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Fonctionnalités visibles */}
      <Card padding="md">
        <h3 className="text-sm font-semibold text-white mb-1">Fonctionnalités visibles</h3>
        <p className="text-xs text-white/40 mb-4">
          Désactivez un menu pour le masquer chez le propriétaire/staff et/ou ses clients (n'affecte pas les autres salles).
        </p>
        <div className="space-y-2">
          {FEATURE_KEYS.map(f => (
            <div
              key={f.key}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl flex-wrap"
              style={{ background: 'rgba(var(--ink-rgb),0.04)', border: '1px solid rgba(var(--ink-rgb),0.08)' }}
            >
              <span className="text-xs font-semibold text-white/80">{f.label}</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {f.roles.map(role => {
                  const disabled = (tenant.disabledFeatures ?? []).includes(`${role}:${f.key}`);
                  return (
                    <button
                      key={role}
                      onClick={() => toggleFeature(f.key, role)}
                      disabled={updateFeaturesMutation.isPending}
                      className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full flex-shrink-0 transition-all"
                      style={{
                        background: disabled ? 'rgba(248,113,113,0.15)' : 'rgba(74,222,128,0.15)',
                        color: disabled ? '#f87171' : '#4ade80',
                        border: `1px solid ${disabled ? 'rgba(248,113,113,0.3)' : 'rgba(74,222,128,0.3)'}`,
                      }}
                      title={disabled ? `Réactiver pour ${FEATURE_ROLE_LABEL[role]}` : `Désactiver pour ${FEATURE_ROLE_LABEL[role]}`}
                    >
                      {FEATURE_ROLE_LABEL[role]}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Pending claims */}
      {pendingClaims && pendingClaims.length > 0 && (
        <Card padding="none">
          <div className="px-5 py-4 flex items-center gap-2" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
            <ClipboardCheck size={15} className="text-[#22d3ee]" />
            <h3 className="text-sm font-semibold text-white">Paiements en attente de validation</h3>
            <span
              className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
              style={{ background: 'rgba(34,211,238,0.12)', color: '#22d3ee' }}
            >
              {pendingClaims.length}
            </span>
          </div>
          <div className="divide-y" style={{ borderColor: 'rgba(var(--ink-rgb),0.05)' }}>
            {pendingClaims.map(c => (
              <div key={c.id} className="flex items-center justify-between px-5 py-3 gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={c.clientName ?? '?'} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{c.clientName ?? c.clientId}</p>
                    <p className="text-xs text-white/40">{c.planName ?? '—'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Badge variant="warning">{REQUEST_LABELS[c.requestType ?? 'NEW']}</Badge>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={rejectClaimMutation.isPending}
                    onClick={() => rejectClaimMutation.mutate(c.id)}
                  >
                    Refuser
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={validateClaimMutation.isPending}
                    onClick={() => validateClaimMutation.mutate(c.id)}
                  >
                    Valider
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Clients & abonnements */}
      <Card padding="none">
        <div
          className="px-5 py-4 flex items-center justify-between flex-wrap gap-3"
          style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}
        >
          <div className="flex items-center gap-2">
            <Users size={15} className="text-white/40" />
            <h3 className="text-sm font-semibold text-white">Clients & abonnements</h3>
            <span
              className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
              style={{ background: 'rgba(var(--ink-rgb),0.06)', color: 'rgba(var(--ink-rgb),0.5)' }}
            >
              {clients?.length ?? 0}
            </span>
          </div>
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              className="input-field pl-9 h-8 text-xs w-48"
              placeholder="Rechercher un client…"
              value={clientSearch}
              onChange={e => setClientSearch(e.target.value)}
            />
          </div>
        </div>
        {loadingClients || loadingSubs ? (
          <div className="flex items-center justify-center py-12">
            <Spinner size="lg" className="text-[#22d3ee]" />
          </div>
        ) : filteredClients.length === 0 ? (
          <EmptyState
            icon={<Users size={20} />}
            title="Aucun client"
            description="Cette salle n'a pas encore de membres."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
                  {['Client', 'Téléphone', 'Abonnement', 'Statut', 'Jours restants', 'Actions'].map(h => (
                    <th key={h} className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-white/25">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredClients.map(c => {
                  const sub = currentSubByClient.get(c.id);
                  const name = c.fullName ?? `${c.firstName} ${c.lastName}`;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => navigate(`/clients/${c.id}?tenantId=${id}`)}
                      className="transition-colors hover:bg-white/2 cursor-pointer"
                      style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.04)' }}
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={name} size="sm" src={resolveLogoUrl(c.photoUrl)} />
                          <span className="text-sm font-semibold text-white">{name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-sm text-white/60">{c.phone}</td>
                      <td className="px-5 py-3 text-sm text-white/70">{sub?.planName ?? '—'}</td>
                      <td className="px-5 py-3">
                        {sub
                          ? <Badge variant={statusVariant(sub.status)}>{sub.status}</Badge>
                          : <span className="text-xs text-white/25">Aucun</span>}
                      </td>
                      <td className="px-5 py-3">
                        {sub && sub.status === 'ACTIVE' ? (
                          <span className="text-sm font-bold" style={{ color: daysColor(sub.remainingDays) }}>
                            {sub.remainingDays === -1 ? '∞' : `${sub.remainingDays}j`}
                          </span>
                        ) : <span className="text-xs text-white/25">—</span>}
                      </td>
                      <td className="px-5 py-3" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          {sub?.status === 'ACTIVE' && (
                            <button
                              title="Suspendre"
                              onClick={() => suspendSubMutation.mutate(sub.id)}
                              disabled={suspendSubMutation.isPending}
                              className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors"
                              style={{ background: 'rgba(251,146,60,0.1)', color: '#fb923c' }}
                            >
                              <PauseCircle size={14} />
                            </button>
                          )}
                          {sub?.status === 'SUSPENDED' && (
                            <button
                              title="Réactiver"
                              onClick={() => reactivateSubMutation.mutate(sub.id)}
                              disabled={reactivateSubMutation.isPending}
                              className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors"
                              style={{ background: 'rgba(74,222,128,0.1)', color: '#4ade80' }}
                            >
                              <PlayCircle size={14} />
                            </button>
                          )}
                          {sub?.status === 'EXPIRED' && (
                            <button
                              title="Renouveler"
                              onClick={() => setRenewSub(sub)}
                              className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors"
                              style={{ background: 'rgba(34,211,238,0.1)', color: '#22d3ee' }}
                            >
                              <RefreshCw size={14} />
                            </button>
                          )}
                          {!sub && <span className="text-xs text-white/20">—</span>}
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

      {/* Owner info */}
      <Card padding="md">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white">Propriétaire</h3>
          {tenant.ownerId && (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={<Pencil size={13} />}
                onClick={() => { setOwnerError(null); setEditingOwner(true); }}
              >
                Modifier
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Send size={13} />}
                loading={resendCredentialsMutation.isPending}
                onClick={() => resendCredentialsMutation.mutate()}
              >
                Envoyer un code de connexion
              </Button>
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <InfoRow icon={<User size={15} />} label="Nom" value={[tenant.ownerFirstName, tenant.ownerLastName].filter(Boolean).join(' ') || undefined} />
          <InfoRow icon={<Hash size={15} />} label="ID utilisateur" value={tenant.ownerId} />
          <InfoRow icon={<Mail size={15} />} label="Email" value={tenant.ownerEmail} />
          <InfoRow icon={<Phone size={15} />} label="Téléphone" value={tenant.ownerPhone} />
        </div>
      </Card>

      {editingOwner && tenant.ownerId && (
        <EditOwnerModal
          tenant={tenant}
          loading={updateOwnerMutation.isPending}
          error={ownerError}
          onSubmit={data => updateOwnerMutation.mutate(data)}
          onCancel={() => { setEditingOwner(false); setOwnerError(null); }}
        />
      )}

      {/* Dates */}
      <Card padding="md">
        <h3 className="text-sm font-semibold text-white mb-4">Dates</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/25 mb-1">Créée le</p>
            <p className="text-sm text-white/70">
              {new Date(tenant.createdAt).toLocaleDateString('fr-FR', {
                day: 'numeric', month: 'long', year: 'numeric',
              })}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/25 mb-1">Mis à jour le</p>
            <p className="text-sm text-white/70">
              {new Date(tenant.updatedAt).toLocaleDateString('fr-FR', {
                day: 'numeric', month: 'long', year: 'numeric',
              })}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
