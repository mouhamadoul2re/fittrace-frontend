import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { X, Smartphone, CreditCard, ExternalLink, AlertCircle, ArrowRight, Clock } from 'lucide-react';
import { Spinner } from './ui/Spinner';
import api from '../lib/api';
import type { PaymentProvider, UpgradePreview } from '../types';

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  planId: string;
  planName: string;
  priceFcfa: number;
  tenantId: string;
  clientId: string;
  onSuccess: () => void;
  /** Abonnement existant concerné si ce paiement règle un renouvellement/upgrade (sinon nouvelle souscription). */
  existingSubscriptionId?: string;
  changeType?: 'RENEW' | 'UPGRADE';
}

type Step = 'provider' | 'payment' | 'done' | 'error';

interface InitiateResponse {
  id: string;
  paymentUrl?: string;
  status: string;
}

const PROVIDERS: { id: PaymentProvider; label: string; description: string; color: string; bg: string; icon: React.ReactNode }[] = [
  {
    id: 'WAVE',
    label: 'Wave',
    description: 'Paiement mobile rapide',
    color: '#22d3ee',
    bg: 'rgba(34,211,238,0.08)',
    icon: <Smartphone size={20} />,
  },
  {
    id: 'ORANGE_MONEY',
    label: 'Orange Money',
    description: 'Mobile money Orange',
    color: '#fb923c',
    bg: 'rgba(251,146,60,0.08)',
    icon: <CreditCard size={20} />,
  },
];

export default function PaymentModal({
  open, onClose, planId, planName, priceFcfa, tenantId, clientId, onSuccess,
  existingSubscriptionId, changeType,
}: PaymentModalProps) {
  const [step, setStep] = useState<Step>('provider');
  const [provider, setProvider] = useState<PaymentProvider | null>(null);
  const [payment, setPayment] = useState<InitiateResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (open) {
      setStep('provider');
      setProvider(null);
      setPayment(null);
      setErrorMsg('');
    }
  }, [open]);

  const isUpgrade = changeType === 'UPGRADE' && !!existingSubscriptionId;

  const { data: upgradePreview, isLoading: loadingPreview } = useQuery<UpgradePreview>({
    queryKey: ['payment-modal-upgrade-preview', existingSubscriptionId, planId],
    queryFn: () =>
      api.get<UpgradePreview>(`/subscriptions/api/v1/subscriptions/${existingSubscriptionId}/upgrade-preview?newPlanId=${planId}`)
        .then(r => r.data),
    enabled: open && isUpgrade,
  });

  const payAmount = isUpgrade ? (upgradePreview?.upgradeCost ?? null) : priceFcfa;
  const headerLabel = changeType === 'RENEW' ? 'Renouvellement' : changeType === 'UPGRADE' ? 'Upgrade' : 'Souscription';

  const initiateMutation = useMutation({
    mutationFn: () =>
      api.post<InitiateResponse>('/payments/api/v1/payments/initiate', {
        tenantId, clientId, planId,
        amountFcfa: payAmount,
        provider,
        ...(existingSubscriptionId && changeType ? { existingSubscriptionId, changeType } : {}),
      }).then(r => r.data),
    onSuccess: (data) => {
      setPayment(data);
      setStep('payment');
    },
    onError: (err: any) => {
      setErrorMsg(err.response?.data?.message ?? "Erreur lors de l'initiation du paiement.");
      setStep('error');
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async () => {
      if (!payment) throw new Error('No payment');
      // Le sandbox-confirm déclenche déjà l'activation de l'abonnement côté serveur.
      await api.post(`/payments/api/v1/payments/sandbox/confirm/${payment.id}`);
    },
    onSuccess: () => setStep('done'),
    onError: (err: any) => {
      setErrorMsg(err.response?.data?.message ?? 'Erreur lors de la confirmation.');
      setStep('error');
    },
  });

  if (!open) return null;

  const selectedProvider = PROVIDERS.find(p => p.id === provider);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)' }}
    >
      <div className="absolute inset-0" onClick={onClose} />
      <div
        className="relative w-full sm:max-w-md glass-card overflow-hidden scale-in"
        style={{
          borderRadius: '24px 24px 0 0',
          maxHeight: '92vh',
          boxShadow: '0 -8px 60px rgba(0,0,0,0.6)',
        }}
      >
        {/* Handle bar (mobile) */}
        <div className="sm:hidden flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full" style={{ background: 'rgba(var(--ink-rgb),0.12)' }} />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between px-6 py-4" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: 'rgba(var(--ink-rgb),0.3)' }}>
              {headerLabel}
            </p>
            <h3 className="text-base font-black text-white leading-tight">{planName}</h3>
            {isUpgrade ? (
              loadingPreview ? (
                <p className="text-xs mt-1 flex items-center gap-1.5" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
                  <Spinner size="sm" /> Calcul du montant…
                </p>
              ) : (
                <p className="text-lg font-black mt-0.5" style={{ color: '#22d3ee' }}>
                  {(payAmount ?? 0).toLocaleString('fr-FR')} <span className="text-sm font-semibold">FCFA</span>
                </p>
              )
            ) : (
              <p className="text-lg font-black mt-0.5" style={{ color: '#22d3ee' }}>
                {priceFcfa.toLocaleString('fr-FR')} <span className="text-sm font-semibold">FCFA</span>
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-white/10 text-white/40 hover:text-white transition-all mt-0.5"
          >
            <X size={16} />
          </button>
        </div>

        {/* Steps pills */}
        {step !== 'done' && step !== 'error' && (
          <div className="flex gap-1.5 px-6 py-3" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.05)' }}>
            {['Méthode', 'Paiement', 'Confirmation'].map((label, i) => {
              const idx = step === 'provider' ? 0 : step === 'payment' ? 1 : 2;
              const done = i < idx;
              const active = i === idx;
              return (
                <div key={label} className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1">
                    <div
                      className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black"
                      style={{
                        background: done ? '#4ade80' : active ? '#22d3ee' : 'rgba(var(--ink-rgb),0.08)',
                        color: done || active ? '#030407' : 'rgba(var(--ink-rgb),0.25)',
                      }}
                    >
                      {done ? '✓' : i + 1}
                    </div>
                    <span className="text-[11px] font-semibold" style={{ color: active ? '#22d3ee' : done ? '#4ade80' : 'rgba(var(--ink-rgb),0.25)' }}>
                      {label}
                    </span>
                  </div>
                  {i < 2 && <div className="w-6 h-px" style={{ background: 'rgba(var(--ink-rgb),0.08)' }} />}
                </div>
              );
            })}
          </div>
        )}

        {/* Content */}
        <div className="p-6 overflow-y-auto" style={{ maxHeight: '60vh' }}>

          {/* Step 1: Choisir prestataire */}
          {step === 'provider' && (
            <div className="space-y-3">
              <p className="text-sm font-semibold mb-4" style={{ color: 'var(--text-2)' }}>
                Choisissez votre moyen de paiement
              </p>
              {PROVIDERS.map(p => (
                <button
                  key={p.id}
                  onClick={() => setProvider(p.id)}
                  className="w-full flex items-center gap-4 p-4 rounded-2xl transition-all duration-150 text-left"
                  style={{
                    background: provider === p.id ? p.bg : 'rgba(var(--ink-rgb),0.03)',
                    border: provider === p.id ? `1.5px solid ${p.color}50` : '1.5px solid rgba(var(--ink-rgb),0.07)',
                    outline: 'none',
                  }}
                >
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0"
                    style={{ background: provider === p.id ? `${p.color}20` : 'rgba(var(--ink-rgb),0.05)', color: p.color }}
                  >
                    {p.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-white">{p.label}</p>
                    <p className="text-xs mt-0.5" style={{ color: 'rgba(var(--ink-rgb),0.35)' }}>{p.description}</p>
                  </div>
                  <div
                    className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all"
                    style={{
                      borderColor: provider === p.id ? p.color : 'rgba(var(--ink-rgb),0.15)',
                      background: provider === p.id ? p.color : 'transparent',
                    }}
                  >
                    {provider === p.id && <div className="w-2 h-2 rounded-full bg-[#030407]" />}
                  </div>
                </button>
              ))}

              <button
                className="w-full py-3.5 text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all duration-150 mt-2"
                disabled={!provider || initiateMutation.isPending || (isUpgrade && (loadingPreview || !payAmount))}
                onClick={() => initiateMutation.mutate()}
                style={{
                  background: provider ? 'linear-gradient(135deg,#22d3ee,#0ea5e9)' : 'rgba(var(--ink-rgb),0.06)',
                  color: provider ? '#030407' : 'rgba(var(--ink-rgb),0.25)',
                  opacity: provider ? 1 : 0.6,
                }}
              >
                {initiateMutation.isPending
                  ? <Spinner size="sm" />
                  : <><span>Continuer</span><ArrowRight size={15} /></>}
              </button>
            </div>
          )}

          {/* Step 2: Lien paiement */}
          {step === 'payment' && payment && (
            <div className="space-y-4">
              {/* Recap */}
              <div className="rounded-2xl p-4 flex items-center justify-between"
                style={{ background: 'rgba(34,211,238,0.06)', border: '1px solid rgba(34,211,238,0.12)' }}>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'rgba(var(--ink-rgb),0.3)' }}>Montant</p>
                  <p className="text-2xl font-black mt-0.5" style={{ color: '#22d3ee' }}>
                    {(payAmount ?? priceFcfa).toLocaleString('fr-FR')} <span className="text-sm font-semibold">FCFA</span>
                  </p>
                </div>
                {selectedProvider && (
                  <div className="text-right">
                    <p className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'rgba(var(--ink-rgb),0.3)' }}>Via</p>
                    <span className="text-sm font-bold" style={{ color: selectedProvider.color }}>
                      {selectedProvider.label}
                    </span>
                  </div>
                )}
              </div>

              {payment.paymentUrl && (
                <a
                  href={payment.paymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full py-3.5 text-sm font-bold rounded-xl transition-all"
                  style={{
                    background: 'linear-gradient(135deg,#22d3ee,#0ea5e9)',
                    color: '#030407',
                  }}
                >
                  <ExternalLink size={15} /> Finaliser sur {selectedProvider?.label}
                </a>
              )}

              <div className="rounded-xl p-4" style={{ background: 'rgba(var(--ink-rgb),0.03)', border: '1px solid rgba(var(--ink-rgb),0.06)' }}>
                <p className="text-[10px] font-bold uppercase tracking-widest text-center mb-3" style={{ color: 'rgba(var(--ink-rgb),0.25)' }}>
                  Mode sandbox — test uniquement
                </p>
                <button
                  className="w-full py-3 text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all"
                  disabled={confirmMutation.isPending}
                  onClick={() => confirmMutation.mutate()}
                  style={{ background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.2)', color: '#4ade80' }}
                >
                  {confirmMutation.isPending ? <Spinner size="sm" /> : '✓ Simuler confirmation'}
                </button>
              </div>
            </div>
          )}

          {/* Done */}
          {step === 'done' && (
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <div
                className="w-20 h-20 rounded-3xl flex items-center justify-center"
                style={{ background: 'rgba(251,146,60,0.1)', border: '1px solid rgba(251,146,60,0.2)' }}
              >
                <Clock size={36} style={{ color: '#fb923c' }} />
              </div>
              <div>
                <h3 className="text-xl font-black text-white">Paiement reçu — en attente de validation</h3>
                <p className="text-sm mt-1" style={{ color: 'rgba(var(--ink-rgb),0.45)' }}>
                  Votre demande pour <span className="font-semibold text-white">{planName}</span> a été transmise à la salle.
                  Votre abonnement sera activé dès que le paiement sera confirmé côté propriétaire.
                </p>
              </div>
              <button
                className="w-full py-3.5 text-sm font-bold rounded-xl mt-2"
                style={{ background: 'linear-gradient(135deg,#22d3ee,#0ea5e9)', color: '#030407' }}
                onClick={() => { onSuccess(); onClose(); }}
              >
                Voir mon abonnement
              </button>
            </div>
          )}

          {/* Error */}
          {step === 'error' && (
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <div
                className="w-20 h-20 rounded-3xl flex items-center justify-center"
                style={{ background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.2)' }}
              >
                <AlertCircle size={36} style={{ color: '#f87171' }} />
              </div>
              <div>
                <h3 className="text-xl font-black text-white">Paiement échoué</h3>
                <p className="text-sm mt-1" style={{ color: 'rgba(var(--ink-rgb),0.45)' }}>{errorMsg}</p>
              </div>
              <div className="flex gap-2 w-full mt-2">
                <button
                  className="flex-1 py-3 text-sm font-bold rounded-xl"
                  style={{ background: 'rgba(var(--ink-rgb),0.06)', border: '1px solid rgba(var(--ink-rgb),0.08)', color: 'rgba(var(--ink-rgb),0.7)' }}
                  onClick={() => setStep('provider')}
                >
                  Réessayer
                </button>
                <button
                  className="flex-1 py-3 text-sm font-bold rounded-xl"
                  style={{ background: 'rgba(var(--ink-rgb),0.04)', border: '1px solid rgba(var(--ink-rgb),0.07)', color: 'rgba(var(--ink-rgb),0.4)' }}
                  onClick={onClose}
                >
                  Fermer
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
