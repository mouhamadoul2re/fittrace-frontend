import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, Edit, UserX, UserCheck, Mail, Phone, Calendar, Clock,
  CheckCircle2, XCircle, CreditCard, Plus, History, LogOut, Scale, Percent, Trash2, Flame,
  UserCog, MessageSquareText, Wallet, Camera, Tag,
} from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { resolveLogoUrl } from '../../lib/media';
import { planTypeLabel } from '../../lib/plan';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ReasonPromptModal } from '../../components/ReasonPromptModal';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import api from '../../lib/api';
import type { Client, Subscription, CheckIn, SubscriptionPlan, ClientMeasurement, StreakStats } from '../../types';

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

// ── Assign Subscription Modal ─────────────────────────────────────────────────
function AssignSubscriptionModal({
  clientId,
  tenantId,
  onClose,
  onSuccess,
}: {
  clientId: string;
  tenantId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [customPrice, setCustomPrice] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Espèces');

  const { data: plans, isLoading } = useQuery({
    queryKey: ['plans', tenantId, 'active'],
    queryFn: () =>
      api.get<SubscriptionPlan[]>(`/subscriptions/api/v1/tenants/${tenantId}/plans?activeOnly=true`)
        .then(r => r.data),
    enabled: !!tenantId,
  });

  const selectedPlan = plans?.find(p => p.id === selectedPlanId) ?? null;

  function selectPlan(plan: SubscriptionPlan) {
    setSelectedPlanId(plan.id);
    setCustomPrice(String(plan.priceFcfa));
    setAmountPaid(String(plan.priceFcfa));
  }

  const mutation = useMutation({
    mutationFn: () =>
      api.post('/subscriptions/api/v1/subscriptions', {
        tenantId,
        clientId,
        planId: selectedPlanId,
        priceOverrideFcfa: customPrice !== '' ? Number(customPrice) : undefined,
        declaredAmountFcfa: Number(amountPaid),
        paymentRef: paymentMethod,
      }),
    onSuccess: () => { onSuccess(); onClose(); },
  });

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)' }}
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4">
        <div
          onClick={e => e.stopPropagation()}
          className="relative w-full max-w-lg glass-card dropdown-panel p-0 overflow-hidden scale-in"
          style={{ boxShadow: '0 24px 80px rgba(0,0,0,0.7)' }}
        >
        <div
          className="flex items-center justify-between px-6 py-4"
          style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}
        >
          <h3 className="text-base font-bold text-white">Assigner un abonnement</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-white/10 text-white/50 hover:text-white transition-colors"
          >
            <XCircle size={16} />
          </button>
        </div>
        <div className="p-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Spinner size="lg" className="text-[#22d3ee]" />
            </div>
          ) : !plans || plans.length === 0 ? (
            <EmptyState title="Aucun plan actif" description="Créez d'abord des plans tarifaires." />
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-white/50 mb-4">Sélectionnez un plan pour ce client</p>
              <div className="grid gap-3 max-h-[340px] overflow-y-auto pr-1">
                {plans.map(plan => (
                  <button
                    key={plan.id}
                    onClick={() => selectPlan(plan)}
                    className="w-full text-left p-4 rounded-2xl transition-all duration-150"
                    style={{
                      background: selectedPlanId === plan.id ? 'rgba(34,211,238,0.1)' : 'rgba(var(--ink-rgb),0.04)',
                      border: selectedPlanId === plan.id
                        ? '1.5px solid rgba(34,211,238,0.4)'
                        : '1.5px solid rgba(var(--ink-rgb),0.08)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-white">{plan.name}</p>
                        {plan.description && (
                          <p className="text-xs text-white/40 mt-0.5">{plan.description}</p>
                        )}
                        <p className="text-xs text-white/30 mt-1">{plan.durationDays} jours</p>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-black" style={{ color: '#22d3ee' }}>
                          {plan.priceFcfa.toLocaleString('fr-FR')}
                        </p>
                        <p className="text-[10px] text-white/30">FCFA</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
              {selectedPlan && (
                <>
                  <Input
                    label="Prix à payer (FCFA)"
                    type="number"
                    value={customPrice}
                    onChange={e => setCustomPrice(e.target.value)}
                    hint={Number(customPrice) !== selectedPlan.priceFcfa
                      ? `Prix catalogue : ${selectedPlan.priceFcfa.toLocaleString('fr-FR')} FCFA`
                      : undefined}
                  />
                  <Input
                    label="Montant réellement reçu (FCFA)"
                    type="number"
                    value={amountPaid}
                    onChange={e => setAmountPaid(e.target.value)}
                    hint={amountPaid !== '' && Number(amountPaid) !== Number(customPrice)
                      ? Number(amountPaid) < Number(customPrice)
                        ? 'Paiement partiel — à vérifier avant validation'
                        : 'Montant supérieur au prix — à vérifier avant validation'
                      : undefined}
                  />
                  <div>
                    <label className="text-xs font-semibold text-white/50 mb-2 block">Mode de paiement</label>
                    <div className="flex gap-2 flex-wrap">
                      {['Espèces', 'Wave', 'Orange Money', 'Autre'].map(method => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all"
                          style={{
                            background: paymentMethod === method ? 'rgba(34,211,238,0.15)' : 'rgba(var(--ink-rgb),0.04)',
                            border: paymentMethod === method
                              ? '1.5px solid rgba(34,211,238,0.4)'
                              : '1.5px solid rgba(var(--ink-rgb),0.08)',
                            color: paymentMethod === method ? '#22d3ee' : 'rgba(255,255,255,0.6)',
                          }}
                        >
                          {method}
                        </button>
                      ))}
                    </div>
                  </div>
                  {paymentMethod !== 'Espèces' && (
                    <p className="text-xs text-white/40 -mt-2">
                      ⓘ L'abonnement sera créé en attente de validation — confirmez la réception du paiement depuis la liste des demandes en attente.
                    </p>
                  )}
                </>
              )}
              <div className="flex gap-2 pt-2">
                <button className="btn-secondary flex-1 py-2.5 text-sm" onClick={onClose}>
                  Annuler
                </button>
                <Button
                  variant="primary"
                  className="flex-1"
                  disabled={!selectedPlanId || amountPaid === '' || Number(amountPaid) <= 0}
                  loading={mutation.isPending}
                  onClick={() => mutation.mutate()}
                >
                  Confirmer
                </Button>
              </div>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}

// ── Record Measurement Modal ──────────────────────────────────────────────────
function RecordMeasurementModal({
  clientId,
  onClose,
  onSuccess,
}: {
  clientId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [weightKg, setWeightKg] = useState('');
  const [bodyFatPercent, setBodyFatPercent] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () => api.post(`/clients/api/v1/clients/${clientId}/measurements`, {
      weightKg: weightKg ? Number(weightKg) : undefined,
      bodyFatPercent: bodyFatPercent ? Number(bodyFatPercent) : undefined,
      notes: notes || undefined,
    }),
    onSuccess: () => { onSuccess(); onClose(); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? "Erreur lors de l'enregistrement.");
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!weightKg && !bodyFatPercent) { setError('Indiquez au moins le poids ou la masse grasse.'); return; }
    mutation.mutate();
  }

  return (
    <Modal open onClose={onClose} title="Nouveau relevé de progression">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="Poids (kg)" type="number" step="0.1" placeholder="72.5" value={weightKg} onChange={e => setWeightKg(e.target.value)} leftIcon={<Scale size={15} />} />
        <Input label="Masse grasse (%)" type="number" step="0.1" placeholder="18.2" value={bodyFatPercent} onChange={e => setBodyFatPercent(e.target.value)} leftIcon={<Percent size={15} />} />
        <Input label="Notes (optionnel)" placeholder="Ressenti, contexte..." value={notes} onChange={e => setNotes(e.target.value)} />
        {error && (
          <p className="text-xs text-[#f87171] bg-[rgba(239,68,68,0.08)] border border-[rgba(239,68,68,0.2)] rounded-lg px-3 py-2">{error}</p>
        )}
        <div className="flex gap-3 pt-1">
          <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>Annuler</Button>
          <Button type="submit" className="flex-1" loading={mutation.isPending}>Enregistrer</Button>
        </div>
      </form>
    </Modal>
  );
}

// ── Correct Subscription Modal ────────────────────────────────────────────────
function CorrectSubscriptionModal({
  subscription,
  tenantId,
  onClose,
  onSuccess,
}: {
  subscription: Subscription;
  tenantId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [selectedPlanId, setSelectedPlanId] = useState(subscription.planId);
  const [customPrice, setCustomPrice] = useState(
    String(subscription.effectivePriceFcfa ?? subscription.planPriceFcfa ?? '')
  );

  const { data: plans, isLoading } = useQuery({
    queryKey: ['plans', tenantId, 'active'],
    queryFn: () =>
      api.get<SubscriptionPlan[]>(`/subscriptions/api/v1/tenants/${tenantId}/plans?activeOnly=true`)
        .then(r => r.data),
    enabled: !!tenantId,
  });

  const mutation = useMutation({
    mutationFn: () =>
      api.patch(`/subscriptions/api/v1/subscriptions/${subscription.id}/correct?tenantId=${tenantId}`, {
        planId: selectedPlanId !== subscription.planId ? selectedPlanId : undefined,
        priceOverrideFcfa: customPrice !== '' ? Number(customPrice) : undefined,
      }),
    onSuccess: () => { onSuccess(); onClose(); },
  });

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)' }}
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4">
        <div
          onClick={e => e.stopPropagation()}
          className="relative w-full max-w-lg glass-card dropdown-panel p-0 overflow-hidden scale-in"
          style={{ boxShadow: '0 24px 80px rgba(0,0,0,0.7)' }}
        >
          <div
            className="flex items-center justify-between px-6 py-4"
            style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}
          >
            <h3 className="text-base font-bold text-white">Corriger l'abonnement</h3>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-white/10 text-white/50 hover:text-white transition-colors"
            >
              <XCircle size={16} />
            </button>
          </div>
          <div className="p-6">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Spinner size="lg" className="text-[#22d3ee]" />
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-white/50 mb-4">
                  Corrigez le plan choisi ou le prix convenu en cas d'erreur de saisie.
                </p>
                <div className="grid gap-3 max-h-[280px] overflow-y-auto pr-1">
                  {(plans ?? []).map(plan => (
                    <button
                      key={plan.id}
                      onClick={() => setSelectedPlanId(plan.id)}
                      className="w-full text-left p-4 rounded-2xl transition-all duration-150"
                      style={{
                        background: selectedPlanId === plan.id ? 'rgba(34,211,238,0.1)' : 'rgba(var(--ink-rgb),0.04)',
                        border: selectedPlanId === plan.id
                          ? '1.5px solid rgba(34,211,238,0.4)'
                          : '1.5px solid rgba(var(--ink-rgb),0.08)',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-bold text-white">{plan.name}</p>
                          <p className="text-xs text-white/30 mt-1">{plan.durationDays} jours</p>
                        </div>
                        <div className="text-right">
                          <p className="text-base font-black" style={{ color: '#22d3ee' }}>
                            {plan.priceFcfa.toLocaleString('fr-FR')}
                          </p>
                          <p className="text-[10px] text-white/30">FCFA</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
                <Input
                  label="Prix à payer (FCFA)"
                  type="number"
                  value={customPrice}
                  onChange={e => setCustomPrice(e.target.value)}
                />
                <div className="flex gap-2 pt-2">
                  <button className="btn-secondary flex-1 py-2.5 text-sm" onClick={onClose}>
                    Annuler
                  </button>
                  <Button
                    variant="primary"
                    className="flex-1"
                    disabled={!selectedPlanId}
                    loading={mutation.isPending}
                    onClick={() => mutation.mutate()}
                  >
                    Enregistrer
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const adminTenantId = searchParams.get('tenantId');
  const tenantId = adminTenantId || user?.tenantId || '';
  const editLink = adminTenantId ? `/clients/${id}/edit?tenantId=${adminTenantId}` : `/clients/${id}/edit`;
  const backLink = adminTenantId ? `/admin/gyms/${adminTenantId}` : '/clients';

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showCorrectModal, setShowCorrectModal] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [rejectLeavePrompt, setRejectLeavePrompt] = useState(false);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
  };

  const { data: client, isLoading } = useQuery({
    queryKey: ['client', id],
    queryFn: () => api.get<Client>(`/clients/api/v1/clients/${id}`).then(r => r.data),
    enabled: !!id,
  });

  const { data: subscription, refetch: refetchSub } = useQuery({
    queryKey: ['client-sub', id, tenantId],
    queryFn: () =>
      api.get<Subscription>(`/subscriptions/api/v1/clients/${id}/subscriptions/active?tenantId=${tenantId}`)
        .then(r => r.data)
        .catch((err) => {
          if (err.response?.status === 404) return null; // pas d'abonnement actif — cas normal
          throw err;
        }),
    enabled: !!id && !!tenantId,
  });

  const { data: plans } = useQuery({
    queryKey: ['plans', tenantId, 'active'],
    queryFn: () =>
      api.get<SubscriptionPlan[]>(`/subscriptions/api/v1/tenants/${tenantId}/plans?activeOnly=true`)
        .then(r => r.data),
    enabled: !!tenantId,
  });

  const { data: subHistory } = useQuery({
    queryKey: ['client-sub-history', id, tenantId],
    queryFn: () =>
      api.get<Subscription[]>(`/subscriptions/api/v1/clients/${id}/subscriptions?tenantId=${tenantId}`)
        .then(r => r.data),
    enabled: !!id && !!tenantId,
  });

  const { data: checkins } = useQuery({
    queryKey: ['client-checkins', id, tenantId],
    queryFn: () =>
      api.get<CheckIn[]>(`/checkins/api/v1/checkins/clients/${id}?tenantId=${tenantId}`).then(r => r.data),
    enabled: !!id && !!tenantId,
  });

  const { data: measurements } = useQuery({
    queryKey: ['client-measurements', id],
    queryFn: () => api.get<ClientMeasurement[]>(`/clients/api/v1/clients/${id}/measurements`).then(r => r.data),
    enabled: !!id,
  });

  const { data: streak } = useQuery({
    queryKey: ['client-streak', id, tenantId],
    queryFn: () => api.get<StreakStats>(`/checkins/api/v1/checkins/clients/${id}/streak?tenantId=${tenantId}`).then(r => r.data),
    enabled: !!id && !!tenantId,
  });

  const [showMeasurementModal, setShowMeasurementModal] = useState(false);

  const deleteMeasurementMutation = useMutation({
    mutationFn: (measurementId: string) => api.delete(`/clients/api/v1/clients/${id}/measurements/${measurementId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['client-measurements', id] }),
  });

  const photoMutation = useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return api.post(`/clients/api/v1/clients/${id}/photo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['client', id] });
      showToast('Photo mise à jour');
    },
    onError: () => showToast("Erreur lors de l'envoi de la photo", 'error'),
  });

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) photoMutation.mutate(file);
    e.target.value = '';
  }

  const suspendClientMutation = useMutation({
    mutationFn: () => api.patch(`/clients/api/v1/clients/${id}/suspend?tenantId=${tenantId}&reason=`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['client', id] });
      showToast('Client suspendu');
    },
    onError: () => showToast('Erreur lors de la suspension', 'error'),
  });

  const reactivateClientMutation = useMutation({
    mutationFn: () => api.patch(`/clients/api/v1/clients/${id}/reactivate?tenantId=${tenantId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['client', id] });
      showToast('Client réactivé');
    },
    onError: () => showToast('Erreur lors de la réactivation', 'error'),
  });

  const approveLeaveMutation = useMutation({
    mutationFn: () => api.patch(`/clients/api/v1/clients/${id}/leave/approve?tenantId=${tenantId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['client', id] });
      showToast('Départ validé — le client a quitté la salle');
    },
    onError: () => showToast('Erreur lors de la validation du départ', 'error'),
  });

  const rejectLeaveMutation = useMutation({
    mutationFn: (reason: string) => api.patch(`/clients/api/v1/clients/${id}/leave/reject?tenantId=${tenantId}&reason=${encodeURIComponent(reason)}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['client', id] });
      showToast('Demande de départ refusée — le client reste actif');
      setRejectLeavePrompt(false);
    },
    onError: () => showToast('Erreur lors du refus', 'error'),
  });

  const suspendSubMutation = useMutation({
    mutationFn: (subId: string) =>
      api.patch(`/subscriptions/api/v1/subscriptions/${subId}/suspend?tenantId=${tenantId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['client-sub', id, tenantId] });
      qc.invalidateQueries({ queryKey: ['client-sub-history', id, tenantId] });
      showToast('Abonnement suspendu');
    },
    onError: () => showToast('Erreur lors de la suspension', 'error'),
  });

  const reactivateSubMutation = useMutation({
    mutationFn: (subId: string) =>
      api.patch(`/subscriptions/api/v1/subscriptions/${subId}/reactivate?tenantId=${tenantId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['client-sub', id, tenantId] });
      qc.invalidateQueries({ queryKey: ['client-sub-history', id, tenantId] });
      showToast('Abonnement réactivé');
    },
    onError: () => showToast('Erreur lors de la réactivation', 'error'),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" className="text-[var(--accent)]" />
      </div>
    );
  }

  if (!client) {
    return (
      <EmptyState
        title="Client introuvable"
        description="Ce client n'existe pas ou a été supprimé."
        ctaLabel="Retour"
        onCta={() => navigate(backLink)}
      />
    );
  }

  const name = client.fullName ?? `${client.firstName} ${client.lastName}`;

  const progressPct = subscription && subscription.totalDays
    ? Math.min(100, ((subscription.remainingDays ?? 0) / subscription.totalDays) * 100)
    : 0;

  function daysColor(days: number) {
    if (days <= 0) return '#f87171';
    if (days <= 7) return '#fb923c';
    return '#4ade80';
  }

  return (
    <div className="animate-in space-y-5">
      {toast && (
        <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />
      )}
      {showAssignModal && id && (
        <AssignSubscriptionModal
          clientId={id}
          tenantId={tenantId}
          onClose={() => setShowAssignModal(false)}
          onSuccess={() => {
            refetchSub();
            qc.invalidateQueries({ queryKey: ['client-sub-history', id, tenantId] });
            showToast('Abonnement créé, en attente de validation du paiement');
          }}
        />
      )}
      {showCorrectModal && subscription && (
        <CorrectSubscriptionModal
          subscription={subscription}
          tenantId={tenantId}
          onClose={() => setShowCorrectModal(false)}
          onSuccess={() => {
            refetchSub();
            qc.invalidateQueries({ queryKey: ['client-sub-history', id, tenantId] });
            showToast('Abonnement corrigé avec succès');
          }}
        />
      )}
      {showMeasurementModal && id && (
        <RecordMeasurementModal
          clientId={id}
          onClose={() => setShowMeasurementModal(false)}
          onSuccess={() => {
            qc.invalidateQueries({ queryKey: ['client-measurements', id] });
            showToast('Relevé enregistré');
          }}
        />
      )}
      {rejectLeavePrompt && (
        <ReasonPromptModal
          open={rejectLeavePrompt}
          onClose={() => setRejectLeavePrompt(false)}
          variant="danger"
          loading={rejectLeaveMutation.isPending}
          title="Refuser le départ"
          description={`${name} — ${client.phone}`}
          confirmLabel="Refuser"
          onConfirm={reason => rejectLeaveMutation.mutate(reason)}
        />
      )}

      {/* Back */}
      <button
        onClick={() => navigate(backLink)}
        className="flex items-center gap-1.5 text-sm text-[var(--text-2)] hover:text-[var(--text)] transition-colors"
      >
        <ArrowLeft size={14} /> {adminTenantId ? 'Retour à la salle' : 'Retour aux clients'}
      </button>

      {/* Header */}
      <Card padding="md">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <label className="relative cursor-pointer group flex-shrink-0" title="Changer la photo">
              <Avatar name={name} size="xl" src={resolveLogoUrl(client.photoUrl)} />
              <span
                className="absolute inset-0 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ background: 'rgba(0,0,0,0.5)' }}
              >
                {photoMutation.isPending ? <Spinner size="sm" /> : <Camera size={18} className="text-white" />}
              </span>
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handlePhotoChange} />
            </label>
            <div>
              <h1 className="text-xl font-bold text-[var(--text)]">{name}</h1>
              <p className="text-sm text-[var(--text-2)] mt-0.5">{client.phone}</p>
              <div className="mt-2">
                <Badge variant={statusVariant(client.status)}>{client.status}</Badge>
              </div>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button
              variant="secondary"
              size="sm"
              icon={<Edit size={14} />}
              onClick={() => navigate(editLink)}
            >
              Modifier
            </Button>
            {client.status === 'ACTIVE' ? (
              <Button
                variant="danger"
                size="sm"
                icon={<UserX size={14} />}
                loading={suspendClientMutation.isPending}
                onClick={() => suspendClientMutation.mutate()}
              >
                Suspendre
              </Button>
            ) : client.status === 'SUSPENDED' ? (
              <Button
                variant="primary"
                size="sm"
                icon={<UserCheck size={14} />}
                loading={reactivateClientMutation.isPending}
                onClick={() => reactivateClientMutation.mutate()}
              >
                Réactiver
              </Button>
            ) : client.status === 'LEAVE_REQUESTED' ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<XCircle size={14} />}
                  onClick={() => setRejectLeavePrompt(true)}
                >
                  Refuser le départ
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={<CheckCircle2 size={14} />}
                  loading={approveLeaveMutation.isPending}
                  onClick={() => approveLeaveMutation.mutate()}
                >
                  Valider le départ
                </Button>
              </>
            ) : null}
          </div>
        </div>
        {client.status === 'LEAVE_REQUESTED' && (
          <div className="mt-4 flex items-center gap-3 px-4 py-3 rounded-xl bg-[rgba(167,139,250,0.1)] border border-[rgba(167,139,250,0.25)]">
            <LogOut size={16} className="text-[#a78bfa] flex-shrink-0" />
            <p className="text-xs text-[#a78bfa] font-medium">
              Ce client a demandé à quitter la salle. Il garde l'accès tant que vous n'avez pas validé ou refusé sa demande.
            </p>
          </div>
        )}
      </Card>

      {streak && streak.totalVisits > 0 && (
        <Card padding="md">
          <div className="grid grid-cols-3 gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(234,88,12,0.12)' }}>
                <Flame size={18} style={{ color: '#c2410c' }} />
              </div>
              <div>
                <p className="text-lg font-bold text-[var(--text)]">{streak.currentStreak}</p>
                <p className="text-[11px] text-[var(--text-3)]">jour{streak.currentStreak > 1 ? 's' : ''} de suite</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(167,139,250,0.12)' }}>
                <History size={18} className="text-[#a78bfa]" />
              </div>
              <div>
                <p className="text-lg font-bold text-[var(--text)]">{streak.longestStreak}</p>
                <p className="text-[11px] text-[var(--text-3)]">meilleure série</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(34,211,238,0.12)' }}>
                <CheckCircle2 size={18} className="text-[#22d3ee]" />
              </div>
              <div>
                <p className="text-lg font-bold text-[var(--text)]">{streak.totalVisits}</p>
                <p className="text-[11px] text-[var(--text-3)]">visites au total</p>
              </div>
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Personal info */}
        <Card padding="md">
          <h3 className="text-sm font-semibold text-[var(--text)] mb-4">Informations personnelles</h3>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Phone size={15} className="text-[var(--text-3)] flex-shrink-0" />
              <div>
                <p className="text-xs text-[var(--text-3)]">Téléphone</p>
                <p className="text-sm text-[var(--text)]">{client.phone}</p>
              </div>
            </div>
            {client.email && (
              <div className="flex items-center gap-3">
                <Mail size={15} className="text-[var(--text-3)] flex-shrink-0" />
                <div>
                  <p className="text-xs text-[var(--text-3)]">Email</p>
                  <p className="text-sm text-[var(--text)]">{client.email}</p>
                </div>
              </div>
            )}
            <div className="flex items-center gap-3">
              <Calendar size={15} className="text-[var(--text-3)] flex-shrink-0" />
              <div>
                <p className="text-xs text-[var(--text-3)]">Inscrit le</p>
                <p className="text-sm text-[var(--text)]">
                  {new Date(client.createdAt).toLocaleDateString('fr-FR', {
                    day: 'numeric', month: 'long', year: 'numeric',
                  })}
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* Subscription */}
        <Card padding="md">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[var(--text)]">Abonnement</h3>
            {!subscription && (
              <Button
                variant="primary"
                size="sm"
                icon={<Plus size={13} />}
                onClick={() => setShowAssignModal(true)}
              >
                Assigner
              </Button>
            )}
          </div>

          {subscription ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-base font-bold text-[var(--text)]">{subscription.planName}</p>
                <Badge variant={statusVariant(subscription.status)}>{subscription.status}</Badge>
              </div>

              {/* Progress bar */}
              {subscription.totalDays && subscription.totalDays > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-[var(--text-3)]">Progression</span>
                    <span className="text-xs font-semibold" style={{ color: daysColor(subscription.remainingDays ?? 0) }}>
                      {subscription.remainingDays === -1 ? '∞' : subscription.remainingDays} jours restants
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'rgba(var(--ink-rgb),0.08)' }}>
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${progressPct}%`,
                        background: daysColor(subscription.remainingDays ?? 0),
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[var(--surface-2)] rounded-xl p-3">
                  <p className="text-xs text-[var(--text-3)]">Jours restants</p>
                  <p className="text-xl font-bold text-[var(--text)]">
                    {subscription.remainingDays === -1 ? '∞' : subscription.remainingDays}
                  </p>
                </div>
                <div className="bg-[var(--surface-2)] rounded-xl p-3">
                  <p className="text-xs text-[var(--text-3)]">Sessions</p>
                  <p className="text-xl font-bold text-[var(--text)]">
                    {subscription.sessionsUsed}
                    {subscription.sessionsLimit ? `/${subscription.sessionsLimit}` : ''}
                  </p>
                </div>
              </div>

              {subscription.endDate && (
                <p className="text-xs text-[var(--text-2)]">
                  Expire le {new Date(subscription.endDate).toLocaleDateString('fr-FR')}
                </p>
              )}
              {subscription.effectivePriceFcfa !== undefined && (
                <p className="text-xs text-[var(--text-2)]">
                  {subscription.effectivePriceFcfa.toLocaleString('fr-FR')} FCFA
                  {subscription.planPriceFcfa !== undefined &&
                    subscription.effectivePriceFcfa !== subscription.planPriceFcfa && (
                      <span className="text-[var(--text-3)] line-through ml-2">
                        {subscription.planPriceFcfa.toLocaleString('fr-FR')} FCFA
                      </span>
                  )}
                </p>
              )}

              {/* Actions */}
              <div className="flex gap-2 pt-1">
                {subscription.status === 'ACTIVE' && (
                  <Button
                    variant="danger"
                    size="sm"
                    loading={suspendSubMutation.isPending}
                    onClick={() => suspendSubMutation.mutate(subscription.id)}
                  >
                    Suspendre
                  </Button>
                )}
                {subscription.status === 'SUSPENDED' && (
                  <Button
                    variant="primary"
                    size="sm"
                    loading={reactivateSubMutation.isPending}
                    onClick={() => reactivateSubMutation.mutate(subscription.id)}
                  >
                    Réactiver
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Edit size={13} />}
                  onClick={() => setShowCorrectModal(true)}
                >
                  Modifier
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Plus size={13} />}
                  onClick={() => setShowAssignModal(true)}
                >
                  Nouvel abonnement
                </Button>
              </div>
            </div>
          ) : (
            <EmptyState title="Aucun abonnement actif" />
          )}
        </Card>
      </div>

      {/* Subscription History */}
      {subHistory && subHistory.length > 0 && (
        <Card padding="none">
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center gap-2">
            <History size={15} className="text-[var(--text-2)]" />
            <h3 className="text-sm font-semibold text-[var(--text)]">Historique des abonnements</h3>
            <Badge variant="default">{subHistory.length}</Badge>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {[...subHistory].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(s => {
              const plan = plans?.find(pl => pl.id === s.planId);
              const typeLabel = planTypeLabel(plan, s.sessionsLimit);
              return (
              <div key={s.id} className="px-5 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CreditCard size={14} className="text-[var(--text-3)] flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text)]">
                        {s.planName ?? '—'}{typeLabel ? ` · ${typeLabel}` : ''}
                      </p>
                      <p className="text-xs text-[var(--text-3)]">
                        {s.startDate && s.endDate ? (
                          <>{new Date(s.startDate).toLocaleDateString('fr-FR')} → {new Date(s.endDate).toLocaleDateString('fr-FR')}</>
                        ) : (
                          <>Demandé le {new Date(s.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}</>
                        )}
                        {s.sessionsLimit != null && ` · ${s.sessionsUsed}/${s.sessionsLimit} séances`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    {s.effectivePriceFcfa !== undefined && (
                      <span className="text-xs text-[var(--text-2)]">
                        {s.effectivePriceFcfa.toLocaleString('fr-FR')} FCFA
                      </span>
                    )}
                    <Badge variant={statusVariant(s.status)}>{s.status}</Badge>
                  </div>
                </div>
                {(s.paymentMethod || s.validatedByName) && (
                  <div className="flex items-center gap-3 flex-wrap mt-1.5 pl-[26px]">
                    {s.paymentMethod && (
                      <span className="flex items-center gap-1 text-[11px] text-[var(--text-3)]">
                        <Wallet size={10} /> {s.paymentMethod}
                      </span>
                    )}
                    {s.validatedByName && (
                      <span className="flex items-center gap-1 text-[11px] text-[var(--text-3)]">
                        <UserCog size={10} /> Validé par {s.validatedByName}
                      </span>
                    )}
                  </div>
                )}
                {s.paymentNote && (
                  <p className="flex items-start gap-1 text-[11px] text-[var(--text-3)] mt-1 pl-[26px]">
                    <MessageSquareText size={10} className="mt-0.5 flex-shrink-0" /> {s.paymentNote}
                  </p>
                )}
                {s.decisionReason && (
                  <p className="flex items-start gap-1 text-[11px] text-[var(--text-3)] mt-1 pl-[26px]">
                    <Tag size={10} className="mt-0.5 flex-shrink-0" /> Motif : {s.decisionReason}
                  </p>
                )}
              </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Progress tracking */}
      <Card padding="none">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale size={15} className="text-[var(--text-2)]" />
            <h3 className="text-sm font-semibold text-[var(--text)]">Progression</h3>
            {measurements && measurements.length > 0 && <Badge variant="default">{measurements.length}</Badge>}
          </div>
          <Button variant="ghost" size="sm" icon={<Plus size={13} />} onClick={() => setShowMeasurementModal(true)}>
            Ajouter
          </Button>
        </div>
        {!measurements || measurements.length === 0 ? (
          <EmptyState title="Aucun relevé enregistré" />
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {[...measurements].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)).slice(0, 8).map(m => (
              <div key={m.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm font-semibold text-[var(--text)]">
                    {new Date(m.recordedAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
                  </p>
                  {m.notes && <p className="text-xs text-[var(--text-3)] mt-0.5">{m.notes}</p>}
                </div>
                <div className="flex items-center gap-4">
                  {m.weightKg !== undefined && (
                    <span className="flex items-center gap-1 text-sm text-[var(--text-2)]"><Scale size={12} />{m.weightKg} kg</span>
                  )}
                  {m.bodyFatPercent !== undefined && (
                    <span className="flex items-center gap-1 text-sm text-[var(--text-2)]"><Percent size={12} />{m.bodyFatPercent}%</span>
                  )}
                  <button
                    onClick={() => deleteMeasurementMutation.mutate(m.id)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--text-3)] hover:text-[#f87171] hover:bg-[rgba(248,113,113,0.08)] transition-colors"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Check-in history */}
      <Card padding="none">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center gap-2">
          <Clock size={15} className="text-[var(--text-2)]" />
          <h3 className="text-sm font-semibold text-[var(--text)]">Historique des entrées</h3>
          {checkins && <Badge variant="default">{checkins.length}</Badge>}
        </div>
        <div className="divide-y divide-[var(--border)]">
          {(checkins ?? []).slice(0, 20).map(c => (
            <div key={c.id} className="flex items-center gap-3 px-5 py-3">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                  c.accessGranted ? 'bg-[rgba(16,185,129,0.1)]' : 'bg-[rgba(239,68,68,0.1)]'
                }`}
              >
                {c.accessGranted
                  ? <CheckCircle2 size={14} className="text-[#10b981]" />
                  : <XCircle size={14} className="text-[#ef4444]" />}
              </div>
              <div className="flex-1">
                <p className="text-sm text-[var(--text)]">
                  {c.accessGranted ? 'Accès accordé' : 'Accès refusé'}
                </p>
                {c.denialReason && (
                  <p className="text-xs text-[#fca5a5]">{c.denialReason}</p>
                )}
                {c.processedByName && (
                  <p className="text-xs text-[var(--text-3)]">Scanné par {c.processedByName}</p>
                )}
              </div>
              <p className="text-xs text-[var(--text-3)]">
                {new Date(c.checkedInAt).toLocaleString('fr-FR', {
                  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                })}
              </p>
            </div>
          ))}
          {(!checkins || checkins.length === 0) && (
            <EmptyState title="Aucune entrée enregistrée" />
          )}
        </div>
      </Card>
    </div>
  );
}
