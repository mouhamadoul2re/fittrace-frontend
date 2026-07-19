import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, CreditCard, Clock, Users, Check, ToggleLeft, ToggleRight, Edit, Trash2 } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { EmptyState } from '../../components/ui/EmptyState';
import { Spinner } from '../../components/ui/Spinner';
import api from '../../lib/api';
import type { SubscriptionPlan } from '../../types';

interface PlanFormState {
  name: string;
  description: string;
  durationDays: string;
  priceFcfa: string;
  maxSessions: string;
  accessHours: string;
  benefits: string;
}

const defaultForm: PlanFormState = {
  name: '', description: '', durationDays: '30', priceFcfa: '',
  maxSessions: '', accessHours: '', benefits: '',
};

export default function PlanListPage() {
  const { user } = useAuthStore();
  const tenantId = user?.tenantId ?? '';
  const isOwner = user?.role === 'GYM_OWNER';
  const qc = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editPlan, setEditPlan] = useState<SubscriptionPlan | null>(null);
  const [form, setForm] = useState<PlanFormState>(defaultForm);
  const [formError, setFormError] = useState('');
  const [deleteError, setDeleteError] = useState<{ planId: string; message: string } | null>(null);

  const { data: plans, isLoading } = useQuery({
    queryKey: ['plans', tenantId],
    queryFn: () => api.get<SubscriptionPlan[]>(`/subscriptions/api/v1/tenants/${tenantId}/plans`).then(r => r.data),
    enabled: !!tenantId,
  });

  const createMutation = useMutation({
    mutationFn: (data: Partial<SubscriptionPlan>) =>
      api.post<SubscriptionPlan>(`/subscriptions/api/v1/tenants/${tenantId}/plans`, data).then(r => r.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['plans', tenantId] }); closeModal(); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setFormError(msg ?? 'Erreur lors de la création.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ planId, data }: { planId: string; data: Partial<SubscriptionPlan> }) =>
      api.put<SubscriptionPlan>(`/subscriptions/api/v1/tenants/${tenantId}/plans/${planId}`, data).then(r => r.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['plans', tenantId] }); closeModal(); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setFormError(msg ?? 'Erreur lors de la mise à jour.');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ planId, active }: { planId: string; active: boolean }) =>
      api.patch(`/subscriptions/api/v1/tenants/${tenantId}/plans/${planId}/toggle?active=${active}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plans', tenantId] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (planId: string) => api.delete(`/subscriptions/api/v1/tenants/${tenantId}/plans/${planId}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['plans', tenantId] }); setDeleteError(null); },
    onError: (err: unknown, planId) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setDeleteError({ planId, message: msg ?? 'Erreur lors de la suppression.' });
    },
  });

  function openCreate() {
    setEditPlan(null);
    setForm(defaultForm);
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(plan: SubscriptionPlan) {
    setEditPlan(plan);
    setForm({
      name: plan.name,
      description: plan.description ?? '',
      durationDays: String(plan.durationDays),
      priceFcfa: String(plan.priceFcfa),
      maxSessions: plan.maxSessions ? String(plan.maxSessions) : '',
      accessHours: plan.accessHours ?? '',
      benefits: plan.benefits?.join(', ') ?? '',
    });
    setFormError('');
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditPlan(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.priceFcfa) { setFormError('Nom et prix obligatoires.'); return; }
    const data: Partial<SubscriptionPlan> = {
      name: form.name,
      description: form.description || undefined,
      durationDays: parseInt(form.durationDays) || 30,
      priceFcfa: parseInt(form.priceFcfa) || 0,
      maxSessions: form.maxSessions ? parseInt(form.maxSessions) : undefined,
      accessHours: form.accessHours || undefined,
      benefits: form.benefits ? form.benefits.split(',').map(b => b.trim()).filter(Boolean) : undefined,
      active: true,
    };
    if (editPlan) {
      updateMutation.mutate({ planId: editPlan.id, data });
    } else {
      createMutation.mutate(data);
    }
  }

  function setField(k: keyof PlanFormState) {
    return (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  }

  return (
    <div className="animate-in space-y-5">
      <PageHeader
        title="Plans d'abonnement"
        subtitle={`${plans?.length ?? 0} plan${(plans?.length ?? 0) !== 1 ? 's' : ''}`}
        action={
          isOwner && (
            <Button icon={<Plus size={15} />} onClick={openCreate}>
              Nouveau plan
            </Button>
          )
        }
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Spinner size="lg" className="text-[var(--accent)]" />
        </div>
      ) : !plans || plans.length === 0 ? (
        <EmptyState
          icon={<CreditCard size={22} />}
          title="Aucun plan d'abonnement"
          description={isOwner ? "Créez votre premier plan pour permettre aux clients de s'abonner." : "Le propriétaire n'a pas encore publié de plan tarifaire."}
          {...(isOwner ? { ctaLabel: 'Créer un plan', onCta: openCreate } : {})}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {plans.map(plan => (
            <Card key={plan.id} padding="md" className="flex flex-col gap-4">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div className="w-10 h-10 rounded-xl bg-[rgba(99,102,241,0.1)] flex items-center justify-center">
                  <CreditCard size={18} className="text-[var(--accent)]" />
                </div>
                <Badge variant={plan.active ? 'active' : 'cancelled'}>
                  {plan.active ? 'Actif' : 'Inactif'}
                </Badge>
              </div>

              {/* Name + price */}
              <div>
                <h3 className="text-base font-bold text-[var(--text)]">{plan.name}</h3>
                {plan.description && (
                  <p className="text-xs text-[var(--text-2)] mt-0.5 line-clamp-2">{plan.description}</p>
                )}
                <p className="text-2xl font-bold text-[var(--text)] mt-2">
                  {plan.priceFcfa.toLocaleString('fr-FR')}
                  <span className="text-sm font-normal text-[var(--text-2)] ml-1">FCFA</span>
                </p>
              </div>

              {/* Details */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-[var(--text-2)]">
                  <Clock size={12} />
                  {plan.durationDays === 0 ? 'Illimité' : `${plan.durationDays} jours`}
                </div>
                {plan.maxSessions && (
                  <div className="flex items-center gap-2 text-xs text-[var(--text-2)]">
                    <Users size={12} />
                    {plan.maxSessions} sessions max
                  </div>
                )}
                {plan.accessHours && (
                  <div className="flex items-center gap-2 text-xs text-[var(--text-2)]">
                    <Clock size={12} />
                    {plan.accessHours}
                  </div>
                )}
              </div>

              {/* Benefits */}
              {plan.benefits && plan.benefits.length > 0 && (
                <ul className="space-y-1">
                  {plan.benefits.slice(0, 3).map((b, i) => (
                    <li key={i} className="flex items-center gap-1.5 text-xs text-[var(--text-2)]">
                      <Check size={11} className="text-[#10b981] flex-shrink-0" />
                      {b}
                    </li>
                  ))}
                </ul>
              )}

              {/* Actions — réservées au propriétaire, le staff ne fait que consulter les plans */}
              {isOwner && (
                <div className="mt-auto pt-2 border-t border-[var(--border)]">
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Edit size={13} />}
                      onClick={() => openEdit(plan)}
                      className="flex-1"
                    >
                      Modifier
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={plan.active ? <ToggleRight size={14} className="text-[#10b981]" /> : <ToggleLeft size={14} />}
                      onClick={() => toggleMutation.mutate({ planId: plan.id, active: !plan.active })}
                    >
                      {plan.active ? 'Désactiver' : 'Activer'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={13} className="text-[#f87171]" />}
                      loading={deleteMutation.isPending && deleteMutation.variables === plan.id}
                      onClick={() => {
                        if (confirm(`Supprimer définitivement le plan "${plan.name}" ?`)) deleteMutation.mutate(plan.id);
                      }}
                    />
                  </div>
                  {deleteError?.planId === plan.id && (
                    <p className="text-xs text-[#f87171] mt-2">{deleteError.message}</p>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editPlan ? 'Modifier le plan' : 'Nouveau plan'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Nom du plan *" placeholder="Abonnement mensuel" value={form.name} onChange={setField('name')} />
          <Input label="Description" placeholder="Accès illimité à la salle..." value={form.description} onChange={setField('description')} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Prix (FCFA) *" type="number" placeholder="15000" value={form.priceFcfa} onChange={setField('priceFcfa')} />
            <Input label="Durée (jours)" type="number" placeholder="30" value={form.durationDays} onChange={setField('durationDays')} hint="0 = illimité" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Sessions max" type="number" placeholder="Illimité" value={form.maxSessions} onChange={setField('maxSessions')} />
            <Input label="Heures d'accès" placeholder="06h-22h" value={form.accessHours} onChange={setField('accessHours')} />
          </div>
          <Input label="Avantages (séparés par virgule)" placeholder="Vestiaires, Douches, WiFi" value={form.benefits} onChange={setField('benefits')} />

          {formError && (
            <p className="text-xs text-[#f87171] bg-[rgba(239,68,68,0.08)] border border-[rgba(239,68,68,0.2)] rounded-lg px-3 py-2">
              {formError}
            </p>
          )}

          <div className="flex gap-3 pt-1">
            <Button type="button" variant="secondary" className="flex-1" onClick={closeModal}>Annuler</Button>
            <Button
              type="submit"
              className="flex-1"
              loading={createMutation.isPending || updateMutation.isPending}
            >
              {editPlan ? 'Enregistrer' : 'Créer'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
