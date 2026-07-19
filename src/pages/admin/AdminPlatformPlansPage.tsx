import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, CreditCard, Check, ToggleLeft, ToggleRight, Edit } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { EmptyState } from '../../components/ui/EmptyState';
import { Spinner } from '../../components/ui/Spinner';
import api from '../../lib/api';
import type { PlatformPlan } from '../../types';

interface PlanFormState {
  name: string;
  description: string;
  monthlyPriceFcfa: string;
  features: string;
}

const defaultForm: PlanFormState = { name: '', description: '', monthlyPriceFcfa: '', features: '' };

export default function AdminPlatformPlansPage() {
  const qc = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editPlan, setEditPlan] = useState<PlatformPlan | null>(null);
  const [form, setForm] = useState<PlanFormState>(defaultForm);
  const [formError, setFormError] = useState('');

  const { data: plans, isLoading } = useQuery({
    queryKey: ['platform-plans'],
    queryFn: () => api.get<PlatformPlan[]>('/tenants/api/v1/platform-plans').then(r => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      api.post('/tenants/api/v1/platform-plans', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['platform-plans'] }); closeModal(); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setFormError(msg ?? 'Erreur lors de la création.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ planId, data }: { planId: string; data: Record<string, unknown> }) =>
      api.put(`/tenants/api/v1/platform-plans/${planId}`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['platform-plans'] }); closeModal(); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setFormError(msg ?? 'Erreur lors de la mise à jour.');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (plan: PlatformPlan) =>
      api.put(`/tenants/api/v1/platform-plans/${plan.id}`, {
        name: plan.name,
        description: plan.description,
        monthlyPriceFcfa: plan.monthlyPriceFcfa,
        features: plan.features,
        active: !plan.active,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform-plans'] }),
  });

  function openCreate() {
    setEditPlan(null);
    setForm(defaultForm);
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(plan: PlatformPlan) {
    setEditPlan(plan);
    setForm({
      name: plan.name,
      description: plan.description ?? '',
      monthlyPriceFcfa: String(plan.monthlyPriceFcfa),
      features: plan.features?.join(', ') ?? '',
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
    if (!form.name || !form.monthlyPriceFcfa) { setFormError('Nom et prix obligatoires.'); return; }
    const data = {
      name: form.name,
      description: form.description || undefined,
      monthlyPriceFcfa: parseInt(form.monthlyPriceFcfa) || 0,
      features: form.features ? form.features.split(',').map(f => f.trim()).filter(Boolean) : undefined,
      active: editPlan ? editPlan.active : true,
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
        title="Plans plateforme"
        subtitle={`${plans?.length ?? 0} plan${(plans?.length ?? 0) !== 1 ? 's' : ''} proposé${(plans?.length ?? 0) !== 1 ? 's' : ''} aux propriétaires`}
        action={
          <Button icon={<Plus size={15} />} onClick={openCreate}>
            Nouveau plan
          </Button>
        }
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Spinner size="lg" className="text-[var(--accent)]" />
        </div>
      ) : !plans || plans.length === 0 ? (
        <EmptyState
          icon={<CreditCard size={22} />}
          title="Aucun plan plateforme"
          description="Créez les plans que les propriétaires de salle pourront choisir."
          ctaLabel="Créer un plan"
          onCta={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {plans.map(plan => (
            <Card key={plan.id} padding="md" className="flex flex-col gap-4">
              <div className="flex items-start justify-between">
                <div className="w-10 h-10 rounded-xl bg-[rgba(99,102,241,0.1)] flex items-center justify-center">
                  <CreditCard size={18} className="text-[var(--accent)]" />
                </div>
                <Badge variant={plan.active ? 'active' : 'cancelled'}>
                  {plan.active ? 'Actif' : 'Inactif'}
                </Badge>
              </div>

              <div>
                <h3 className="text-base font-bold text-[var(--text)]">{plan.name}</h3>
                {plan.description && (
                  <p className="text-xs text-[var(--text-2)] mt-0.5 line-clamp-2">{plan.description}</p>
                )}
                <p className="text-2xl font-bold text-[var(--text)] mt-2">
                  {plan.monthlyPriceFcfa.toLocaleString('fr-FR')}
                  <span className="text-sm font-normal text-[var(--text-2)] ml-1">FCFA / mois</span>
                </p>
              </div>

              {plan.features && plan.features.length > 0 && (
                <ul className="space-y-1">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-center gap-1.5 text-xs text-[var(--text-2)]">
                      <Check size={11} className="text-[#10b981] flex-shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex gap-2 mt-auto pt-2 border-t border-[var(--border)]">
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
                  onClick={() => toggleMutation.mutate(plan)}
                >
                  {plan.active ? 'Désactiver' : 'Activer'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editPlan ? 'Modifier le plan' : 'Nouveau plan plateforme'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Nom du plan *" placeholder="Pro" value={form.name} onChange={setField('name')} />
          <Input label="Description" placeholder="Pour les salles en croissance..." value={form.description} onChange={setField('description')} />
          <Input label="Prix mensuel (FCFA) *" type="number" placeholder="25000" value={form.monthlyPriceFcfa} onChange={setField('monthlyPriceFcfa')} />
          <Input label="Points forts (séparés par virgule)" placeholder="Jusqu'à 200 clients, Support prioritaire" value={form.features} onChange={setField('features')} />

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
