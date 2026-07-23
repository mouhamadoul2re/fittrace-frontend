import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, Clock, Users, CheckCircle2, Clock3, XCircle } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import api from '../../lib/api';
import type { Client, ClassOccurrence, ClassBooking, BookingResult } from '../../types';

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

interface WaitlistEntry {
  classId: string;
  className: string;
  sessionDate: string;
  position: number;
  createdAt: string;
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

function toLocalDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function BookClassPage() {
  const { user } = useAuthStore();
  const tenantId = user?.tenantId ?? '';
  const qc = useQueryClient();
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const showToast = (msg: string, type: 'success' | 'error' = 'success') => setToast({ msg, type });

  const { data: clientProfile } = useQuery<Client>({
    queryKey: ['my-client-profile', user?.id, tenantId],
    queryFn: () =>
      api.get<Client>(`/clients/api/v1/clients/by-user?userId=${user?.id}&tenantId=${tenantId}`).then(r => r.data),
    enabled: !!user?.id && !!tenantId,
    retry: false,
  });
  const clientId = clientProfile?.id ?? '';

  const today = new Date();
  const from = toLocalDate(today);
  const to = toLocalDate(new Date(today.getTime() + 13 * 86_400_000));

  const { data: occurrences, isLoading } = useQuery({
    queryKey: ['class-occurrences', tenantId, from, to],
    queryFn: () =>
      api.get<ClassOccurrence[]>(`/schedule/api/v1/tenants/${tenantId}/classes/occurrences?from=${from}&to=${to}`)
        .then(r => r.data),
    enabled: !!tenantId,
  });

  const { data: myBookings = [] } = useQuery({
    queryKey: ['my-bookings', clientId],
    queryFn: () => api.get<ClassBooking[]>(`/schedule/api/v1/bookings/my?clientId=${clientId}`).then(r => r.data),
    enabled: !!clientId,
  });

  // Position en liste d'attente, disponible en continu (pas seulement au moment de la réservation
  // via le toast ci-dessous, qui reste comme confirmation immédiate) — affichée en badge persistant
  // sur la carte du cours.
  const { data: myWaitlist = [] } = useQuery({
    queryKey: ['my-waitlist', clientId],
    queryFn: () => api.get<WaitlistEntry[]>(`/schedule/api/v1/waitlist/my?clientId=${clientId}`).then(r => r.data),
    enabled: !!clientId,
  });

  function invalidate() {
    qc.invalidateQueries({ queryKey: ['class-occurrences'] });
    qc.invalidateQueries({ queryKey: ['my-bookings'] });
    qc.invalidateQueries({ queryKey: ['my-waitlist'] });
  }

  const bookMutation = useMutation({
    mutationFn: ({ classId, sessionDate }: { classId: string; sessionDate: string }) =>
      api.post<BookingResult>('/schedule/api/v1/bookings', { classId, clientId, sessionDate }).then(r => r.data),
    onSuccess: (result) => {
      invalidate();
      if (result.outcome === 'WAITLISTED') {
        showToast(`Cours complet — vous êtes en position ${result.waitlistPosition} sur liste d'attente.`);
      } else {
        showToast('Réservation confirmée !');
      }
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      showToast(msg ?? 'Erreur lors de la réservation.', 'error');
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) =>
      api.post(`/schedule/api/v1/bookings/${bookingId}/cancel?clientId=${clientId}`),
    onSuccess: () => { invalidate(); showToast('Réservation annulée.'); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      showToast(msg ?? "Erreur lors de l'annulation.", 'error');
    },
  });

  function myBookingFor(classId: string, sessionDate: string) {
    return myBookings.find(b => b.classId === classId && b.sessionDate === sessionDate && b.status === 'BOOKED');
  }

  function myWaitlistFor(classId: string, sessionDate: string) {
    return myWaitlist.find(w => w.classId === classId && w.sessionDate === sessionDate);
  }

  const grouped = (occurrences ?? []).reduce<Record<string, ClassOccurrence[]>>((acc, o) => {
    (acc[o.sessionDate] ??= []).push(o);
    return acc;
  }, {});
  const dates = Object.keys(grouped).sort();

  return (
    <div className="animate-in space-y-5">
      <PageHeader title="Cours collectifs" subtitle="Réservez votre prochaine séance — 14 prochains jours" />

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Spinner size="lg" className="text-[var(--accent)]" />
        </div>
      ) : dates.length === 0 ? (
        <EmptyState
          icon={<Calendar size={22} />}
          title="Aucun cours programmé"
          description="Votre salle n'a pas encore publié de cours collectifs."
        />
      ) : (
        <div className="space-y-6">
          {dates.map(date => {
            const d = new Date(date + 'T00:00:00');
            const isToday = date === from;
            return (
              <div key={date}>
                <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: 'var(--text-3)' }}>
                  {isToday ? "Aujourd'hui" : DAYS[d.getDay() === 0 ? 6 : d.getDay() - 1]} · {d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long' })}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {grouped[date].map(o => {
                    const booking = myBookingFor(o.classId, o.sessionDate);
                    const waitlistEntry = myWaitlistFor(o.classId, o.sessionDate);
                    const isPending = bookMutation.isPending || cancelMutation.isPending;
                    return (
                      <div key={`${o.classId}-${o.sessionDate}`} className="glass-card overflow-hidden p-4 flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-bold text-sm" style={{ color: 'var(--text)' }}>{o.name}</p>
                            {o.coachName && (
                              <p className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>Coach : {o.coachName}</p>
                            )}
                          </div>
                          {booking && (
                            <span className="flex-shrink-0 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full"
                              style={{ background: 'rgba(74,222,128,0.12)', color: '#4ade80', border: '1px solid rgba(74,222,128,0.25)' }}>
                              Réservé
                            </span>
                          )}
                          {waitlistEntry && (
                            <span className="flex-shrink-0 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full"
                              style={{ background: 'rgba(251,146,60,0.12)', color: '#fb923c', border: '1px solid rgba(251,146,60,0.25)' }}>
                              <Clock3 size={10} /> Toi : position {waitlistEntry.position}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <span className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full"
                            style={{ background: 'rgba(34,211,238,0.08)', color: '#22d3ee', border: '1px solid rgba(34,211,238,0.15)' }}>
                            <Clock size={10} /> {o.startTime.slice(0, 5)} – {o.endTime.slice(0, 5)}
                          </span>
                          <span className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full"
                            style={{
                              background: o.full ? 'rgba(248,113,113,0.08)' : 'rgba(var(--ink-rgb),0.05)',
                              color: o.full ? '#f87171' : 'var(--text-2)',
                              border: `1px solid ${o.full ? 'rgba(248,113,113,0.18)' : 'rgba(var(--ink-rgb),0.08)'}`,
                            }}>
                            <Users size={10} /> {o.bookedCount}/{o.capacity} places
                          </span>
                          {o.waitlistCount > 0 && (
                            <span className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full"
                              style={{ background: 'rgba(251,146,60,0.08)', color: '#fb923c', border: '1px solid rgba(251,146,60,0.18)' }}>
                              <Clock3 size={10} /> {o.waitlistCount} en attente
                            </span>
                          )}
                        </div>

                        {booking ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<XCircle size={13} />}
                            loading={isPending}
                            onClick={() => cancelMutation.mutate(booking.id)}
                          >
                            Annuler ma réservation
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            icon={<CheckCircle2 size={13} />}
                            loading={isPending}
                            onClick={() => bookMutation.mutate({ classId: o.classId, sessionDate: o.sessionDate })}
                          >
                            {o.full ? "Rejoindre la liste d'attente" : 'Réserver ma place'}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {toast && <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />}
    </div>
  );
}
