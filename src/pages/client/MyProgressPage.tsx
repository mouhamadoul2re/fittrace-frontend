import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Scale, Percent, Trash2, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import api from '../../lib/api';
import type { Client, ClientMeasurement } from '../../types';

function WeightChart({ data }: { data: ClientMeasurement[] }) {
  const points = data.filter(d => d.weightKg !== undefined && d.weightKg !== null);
  if (points.length < 2) return null;

  const values = points.map(p => p.weightKg!);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const w = 100, h = 100, pad = 8;

  const coords = points.map((p, i) => {
    const x = pad + (i / (points.length - 1)) * (w - 2 * pad);
    const y = h - pad - ((p.weightKg! - min) / range) * (h - 2 * pad);
    return { x, y };
  });
  const path = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');

  return (
    <div className="relative" style={{ height: '160px' }}>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full h-full">
        <path d={path} fill="none" stroke="#22d3ee" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        {coords.map((c, i) => (
          <circle key={i} cx={c.x} cy={c.y} r="1.2" fill="#22d3ee" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div className="flex justify-between text-[10px] text-[var(--text-3)] mt-1">
        <span>{new Date(points[0].recordedAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}</span>
        <span>{new Date(points[points.length - 1].recordedAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}</span>
      </div>
    </div>
  );
}

export default function MyProgressPage() {
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const tenantId = user?.tenantId ?? '';
  const [modalOpen, setModalOpen] = useState(false);
  const [weightKg, setWeightKg] = useState('');
  const [bodyFatPercent, setBodyFatPercent] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const { data: clientProfile } = useQuery<Client>({
    queryKey: ['my-client-profile', user?.id, tenantId],
    queryFn: () => api.get<Client>(`/clients/api/v1/clients/by-user?userId=${user?.id}&tenantId=${tenantId}`).then(r => r.data),
    enabled: !!user?.id && !!tenantId,
    retry: false,
  });
  const clientId = clientProfile?.id ?? '';

  const { data: measurements, isLoading } = useQuery({
    queryKey: ['my-measurements', clientId],
    queryFn: () => api.get<ClientMeasurement[]>(`/clients/api/v1/clients/${clientId}/measurements`).then(r => r.data),
    enabled: !!clientId,
  });

  const recordMutation = useMutation({
    mutationFn: () => api.post(`/clients/api/v1/clients/${clientId}/measurements`, {
      weightKg: weightKg ? Number(weightKg) : undefined,
      bodyFatPercent: bodyFatPercent ? Number(bodyFatPercent) : undefined,
      notes: notes || undefined,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-measurements', clientId] });
      setModalOpen(false);
      setWeightKg(''); setBodyFatPercent(''); setNotes(''); setError('');
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? 'Erreur lors de l\'enregistrement.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/clients/api/v1/clients/${clientId}/measurements/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-measurements', clientId] }),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!weightKg && !bodyFatPercent) { setError('Indiquez au moins le poids ou la masse grasse.'); return; }
    recordMutation.mutate();
  }

  const sorted = [...(measurements ?? [])].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  const latest = sorted[0];
  const previous = sorted[1];
  const weightDelta = latest?.weightKg !== undefined && previous?.weightKg !== undefined
    ? latest.weightKg - previous.weightKg : null;

  return (
    <div className="animate-in space-y-5">
      <PageHeader
        title="Ma progression"
        subtitle="Suivez l'évolution de votre poids et de votre forme"
        action={<Button icon={<Plus size={15} />} onClick={() => setModalOpen(true)}>Ajouter un relevé</Button>}
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Spinner size="lg" className="text-[var(--accent)]" /></div>
      ) : !measurements || measurements.length === 0 ? (
        <EmptyState
          icon={<Scale size={22} />}
          title="Aucun relevé encore"
          description="Ajoutez votre premier relevé de poids pour commencer à suivre votre progression."
          ctaLabel="Ajouter un relevé"
          onCta={() => setModalOpen(true)}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <Card padding="md">
              <p className="text-xs text-[var(--text-3)] mb-1">Poids actuel</p>
              <div className="flex items-baseline gap-2">
                <p className="text-2xl font-bold text-[var(--text)]">
                  {latest?.weightKg !== undefined ? `${latest.weightKg} kg` : '—'}
                </p>
                {weightDelta !== null && (
                  <span className="flex items-center gap-0.5 text-xs font-semibold"
                    style={{ color: weightDelta < 0 ? '#4ade80' : weightDelta > 0 ? '#fb923c' : 'var(--text-3)' }}>
                    {weightDelta < 0 ? <TrendingDown size={12} /> : weightDelta > 0 ? <TrendingUp size={12} /> : <Minus size={12} />}
                    {Math.abs(weightDelta).toFixed(1)} kg
                  </span>
                )}
              </div>
            </Card>
            <Card padding="md">
              <p className="text-xs text-[var(--text-3)] mb-1">Masse grasse</p>
              <p className="text-2xl font-bold text-[var(--text)]">
                {latest?.bodyFatPercent !== undefined ? `${latest.bodyFatPercent}%` : '—'}
              </p>
            </Card>
          </div>

          <Card padding="md">
            <p className="text-sm font-semibold text-[var(--text)] mb-4">Évolution du poids</p>
            {sorted.length >= 2 ? (
              <WeightChart data={[...sorted].reverse()} />
            ) : (
              <p className="text-xs text-[var(--text-3)]">Au moins 2 relevés sont nécessaires pour afficher un graphique.</p>
            )}
          </Card>

          <Card padding="none">
            <div className="px-5 py-4 border-b border-[var(--border)]">
              <h3 className="text-sm font-semibold text-[var(--text)]">Historique</h3>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {sorted.map(m => (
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
                      onClick={() => deleteMutation.mutate(m.id)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--text-3)] hover:text-[#f87171] hover:bg-[rgba(248,113,113,0.08)] transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nouveau relevé">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Poids (kg)" type="number" step="0.1" placeholder="72.5" value={weightKg} onChange={e => setWeightKg(e.target.value)} leftIcon={<Scale size={15} />} />
          <Input label="Masse grasse (%)" type="number" step="0.1" placeholder="18.2" value={bodyFatPercent} onChange={e => setBodyFatPercent(e.target.value)} leftIcon={<Percent size={15} />} />
          <Input label="Notes (optionnel)" placeholder="Ressenti, contexte..." value={notes} onChange={e => setNotes(e.target.value)} />
          {error && (
            <p className="text-xs text-[#f87171] bg-[rgba(239,68,68,0.08)] border border-[rgba(239,68,68,0.2)] rounded-lg px-3 py-2">{error}</p>
          )}
          <div className="flex gap-3 pt-1">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setModalOpen(false)}>Annuler</Button>
            <Button type="submit" className="flex-1" loading={recordMutation.isPending}>Enregistrer</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
