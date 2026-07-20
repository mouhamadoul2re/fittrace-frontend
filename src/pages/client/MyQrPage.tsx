import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { QrCode, User, Dumbbell, Fingerprint, CheckCircle2, XCircle, History, UserCog, ScanLine } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Spinner } from '../../components/ui/Spinner';
import QrScannerModal from '../../components/QrScannerModal';
import api from '../../lib/api';
import type { Client, Tenant, CheckInResponse } from '../../types';

interface CheckinResult extends CheckInResponse {
  timestamp: Date;
}

export default function MyQrPage() {
  const { user } = useAuthStore();
  const tenantId = user?.tenantId ?? '';
  const qc = useQueryClient();
  const [checkinResult, setCheckinResult] = useState<CheckinResult | null>(null);
  const [checkinError, setCheckinError] = useState('');
  const [showScanner, setShowScanner] = useState(false);

  const { data: clientProfile, isLoading } = useQuery<Client>({
    queryKey: ['my-client-profile', user?.id, tenantId],
    queryFn: () =>
      api.get<Client>(`/clients/api/v1/clients/by-user?userId=${user?.id}&tenantId=${tenantId}`)
        .then(r => r.data),
    enabled: !!user?.id && !!tenantId,
    retry: false,
  });

  const { data: gym } = useQuery<Tenant>({
    queryKey: ['tenant', tenantId],
    queryFn: () => api.get<Tenant>(`/tenants/api/v1/tenants/${tenantId}`).then(r => r.data),
    enabled: !!tenantId,
  });

  /* Historique de mes visites (badges) dans cette salle. */
  const { data: visits, isLoading: loadingVisits } = useQuery<CheckInResponse[]>({
    queryKey: ['my-checkins', clientProfile?.id, tenantId],
    queryFn: () => api.get<CheckInResponse[]>('/checkins/api/v1/checkins/me').then(r => r.data),
    enabled: !!clientProfile?.id && !!tenantId,
  });

  const clientName = clientProfile
    ? `${clientProfile.firstName ?? ''} ${clientProfile.lastName ?? ''}`.trim()
    : user?.email ?? user?.phone ?? '';

  const qrUrl = clientProfile?.id
    ? `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(clientProfile.id)}&bgcolor=030407&color=22d3ee&format=png`
    : '';

  const checkinMutation = useMutation({
    mutationFn: () =>
      api.post<CheckInResponse>('/checkins/api/v1/checkins', {
        clientId: clientProfile!.id,
        tenantId,
      }).then(r => r.data),
    onSuccess: (data) => {
      setCheckinResult({ ...data, timestamp: new Date() });
      setCheckinError('');
      qc.invalidateQueries({ queryKey: ['today-checkins', tenantId] });
      qc.invalidateQueries({ queryKey: ['client-checkins', clientProfile!.id, tenantId] });
      qc.invalidateQueries({ queryKey: ['my-checkins', clientProfile!.id, tenantId] });
      qc.invalidateQueries({ queryKey: ['client-streak', clientProfile!.id, tenantId] });
      qc.invalidateQueries({ queryKey: ['week-activity', tenantId] });
      qc.invalidateQueries({ queryKey: ['peak-hours', tenantId] });
    },
    onError: (err: any) => {
      setCheckinResult(null);
      setCheckinError(err.response?.data?.message ?? 'Erreur lors du badge.');
    },
  });

  if (!tenantId) {
    return (
      <div className="animate-in max-w-lg">
        <PageHeader title="Mon badge" subtitle="Présentez ce code ou scannez celui de la salle pour entrer" />
        <Card className="p-8 text-center">
          <QrCode size={40} className="mx-auto mb-3" style={{ color: 'rgba(var(--ink-rgb),0.2)' }} />
          <p className="text-sm font-bold mb-1" style={{ color: 'var(--text)' }}>Aucune salle rattachée</p>
          <p className="text-xs" style={{ color: 'var(--text-2)' }}>
            Rejoignez une salle pour obtenir votre QR code d'accès.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="animate-in max-w-lg">
      {showScanner && <QrScannerModal onClose={() => setShowScanner(false)} />}

      <PageHeader title="Mon badge" subtitle="Présentez ce code ou scannez celui de la salle pour entrer" />

      {/* Bascule code / scanner — même logique que WeChat Pay ou les cartes de transport :
          un seul point d'entrée pour "montrer mon badge" ou "scanner celui de la salle". */}
      <div
        className="flex rounded-full p-1 mb-4"
        style={{ background: 'rgba(var(--ink-rgb),0.05)', border: '1px solid rgba(var(--ink-rgb),0.07)' }}
      >
        <button
          className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-full text-xs font-bold transition-all duration-150"
          style={{ background: 'rgba(34,211,238,0.15)', color: '#22d3ee', border: '1px solid rgba(34,211,238,0.25)' }}
        >
          <QrCode size={13} /> Mon code
        </button>
        <button
          onClick={() => setShowScanner(true)}
          className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-full text-xs font-bold transition-all duration-150"
          style={{ color: 'rgba(var(--ink-rgb),0.4)' }}
        >
          <ScanLine size={13} /> Scanner
        </button>
      </div>

      {/* Résultat du badge */}
      {checkinResult && (
        <div className={[
          'rounded-2xl border p-4 mb-3 flex items-center gap-4 scale-in',
          checkinResult.accessGranted
            ? 'border-[rgba(16,185,129,0.3)] bg-[rgba(16,185,129,0.06)]'
            : 'border-[rgba(239,68,68,0.3)] bg-[rgba(239,68,68,0.06)]',
        ].join(' ')}>
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${checkinResult.accessGranted ? 'bg-[rgba(16,185,129,0.15)]' : 'bg-[rgba(239,68,68,0.15)]'}`}>
            {checkinResult.accessGranted
              ? <CheckCircle2 size={24} className="text-[#10b981]" />
              : <XCircle size={24} className="text-[#ef4444]" />}
          </div>
          <div>
            <p className={`text-base font-bold ${checkinResult.accessGranted ? 'text-[#6ee7b7]' : 'text-[#fca5a5]'}`}>
              {checkinResult.accessGranted ? 'Entrée enregistrée !' : 'Accès refusé'}
            </p>
            {checkinResult.denialReason && (
              <p className="text-xs text-[#fca5a5] mt-0.5">{checkinResult.denialReason}</p>
            )}
            <p className="text-xs text-[var(--text-3)] mt-0.5">
              {checkinResult.timestamp.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </p>
          </div>
        </div>
      )}

      {checkinError && (
        <p className="text-xs text-[#f87171] bg-[rgba(239,68,68,0.08)] border border-[rgba(239,68,68,0.2)] rounded-lg px-4 py-3 mb-3">
          {checkinError}
        </p>
      )}

      <Card className="p-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Spinner size="lg" className="text-[#22d3ee]" />
          </div>
        ) : clientProfile ? (
          <div className="flex flex-col items-center">
            <div
              className="rounded-2xl p-4 mb-5"
              style={{
                background: 'rgba(34,211,238,0.05)',
                border: '1px solid rgba(34,211,238,0.15)',
              }}
            >
              <img
                src={qrUrl}
                alt="Mon QR Code"
                width={220}
                height={220}
                className="rounded-xl"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>

            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(34,211,238,0.12)', border: '1px solid rgba(34,211,238,0.2)' }}>
                <User size={14} style={{ color: '#22d3ee' }} />
              </div>
              <p className="text-white font-bold text-lg">{clientName || 'Mon compte'}</p>
            </div>

            {gym && (
              <div className="flex items-center gap-1.5 mb-5">
                <Dumbbell size={12} style={{ color: 'rgba(var(--ink-rgb),0.3)' }} />
                <p className="text-xs" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>{gym.name}</p>
              </div>
            )}

            <div
              className="w-full rounded-xl px-4 py-3"
              style={{ background: 'rgba(var(--ink-rgb),0.04)', border: '1px solid rgba(var(--ink-rgb),0.08)' }}
            >
              <p className="text-[9px] font-bold uppercase tracking-widest mb-1" style={{ color: 'rgba(var(--ink-rgb),0.3)' }}>
                Identifiant membre
              </p>
              <code className="text-xs font-mono break-all" style={{ color: '#22d3ee' }}>
                {clientProfile.id}
              </code>
            </div>

            <button
              onClick={() => checkinMutation.mutate()}
              disabled={checkinMutation.isPending}
              className="w-full mt-4 py-3 text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all duration-150"
              style={{ background: 'linear-gradient(135deg,#22d3ee,#0ea5e9)', color: '#030407' }}
            >
              {checkinMutation.isPending
                ? <Spinner size="sm" />
                : <><Fingerprint size={16} /> Badger mon entrée</>
              }
            </button>
          </div>
        ) : (
          <div className="text-center py-8">
            <QrCode size={40} className="mx-auto mb-3" style={{ color: 'rgba(var(--ink-rgb),0.15)' }} />
            <p className="text-sm font-bold mb-1" style={{ color: 'var(--text)' }}>Profil introuvable</p>
            <p className="text-xs" style={{ color: 'var(--text-2)' }}>
              Contactez votre salle pour créer votre profil membre.
            </p>
          </div>
        )}
      </Card>

      {clientProfile && (
        <Card className="p-0 mt-3 overflow-hidden">
          <div className="px-4 py-3.5 flex items-center justify-between" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
            <div className="flex items-center gap-2">
              <History size={14} style={{ color: 'var(--text-3)' }} />
              <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>Historique de mes visites</p>
            </div>
            {!!visits?.length && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(34,211,238,0.12)', color: '#22d3ee' }}>
                {visits.length}
              </span>
            )}
          </div>
          {loadingVisits ? (
            <div className="flex items-center justify-center py-8">
              <Spinner size="md" className="text-[#22d3ee]" />
            </div>
          ) : !visits || visits.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <History size={22} className="mx-auto mb-2" style={{ color: 'var(--text-3)' }} />
              <p className="text-xs" style={{ color: 'var(--text-2)' }}>Aucune visite pour l'instant. Badgez à votre prochaine entrée !</p>
            </div>
          ) : (
            <div className="divide-y max-h-[420px] overflow-y-auto" style={{ borderColor: 'rgba(var(--ink-rgb),0.05)' }}>
              {[...visits]
                .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt))
                .map(v => (
                  <div key={v.id} className="flex items-center gap-3 px-4 py-3">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{
                        background: v.accessGranted ? 'rgba(74,222,128,0.12)' : 'rgba(248,113,113,0.12)',
                        color: v.accessGranted ? '#4ade80' : '#f87171',
                      }}
                    >
                      {v.accessGranted ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                        {new Date(v.checkedInAt).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                      </p>
                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                        <span className="text-[11px]" style={{ color: 'var(--text-3)' }}>
                          {new Date(v.checkedInAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {v.processedByName ? (
                          <>
                            <span style={{ color: 'var(--text-3)' }}>·</span>
                            <span className="flex items-center gap-1 text-[11px]" style={{ color: 'var(--text-3)' }}>
                              <UserCog size={10} /> badgé par {v.processedByName}
                            </span>
                          </>
                        ) : (
                          <>
                            <span style={{ color: 'var(--text-3)' }}>·</span>
                            <span className="text-[11px]" style={{ color: 'var(--text-3)' }}>libre-service</span>
                          </>
                        )}
                      </div>
                      {!v.accessGranted && v.denialReason && (
                        <p className="text-[11px] mt-1 font-semibold" style={{ color: '#f87171' }}>{v.denialReason}</p>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </Card>
      )}

      {clientProfile && (
        <Card className="p-4 mt-3">
          <p className="label mb-2">Comment utiliser</p>
          <div className="space-y-2">
            {[
              { n: '1', t: 'Appuyez sur "Badger mon entrée" en arrivant à la salle' },
              { n: '2', t: "Si besoin, présentez ce QR code à l'accueil pour que le staff badge pour vous" },
              { n: '3', t: 'Accès accordé si votre abonnement est actif' },
            ].map(s => (
              <div key={s.n} className="flex items-start gap-3">
                <span
                  className="w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center text-[10px] font-black mt-0.5"
                  style={{ background: 'rgba(34,211,238,0.1)', color: '#22d3ee' }}
                >
                  {s.n}
                </span>
                <p className="text-xs" style={{ color: 'rgba(var(--ink-rgb),0.5)' }}>{s.t}</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
