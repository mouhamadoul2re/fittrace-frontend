import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Calendar, Clock, Users, ToggleLeft, ToggleRight, Edit } from 'lucide-react';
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
import type { FitnessClass } from '../../types';

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

interface ClassFormState {
  name: string;
  description: string;
  coachName: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  capacity: string;
}

const defaultForm: ClassFormState = {
  name: '', description: '', coachName: '', dayOfWeek: '1',
  startTime: '18:00', endTime: '19:00', capacity: '20',
};

export default function ClassListPage() {
  const { user } = useAuthStore();
  const tenantId = user?.tenantId ?? '';
  const qc = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editClass, setEditClass] = useState<FitnessClass | null>(null);
  const [form, setForm] = useState<ClassFormState>(defaultForm);
  const [formError, setFormError] = useState('');

  const { data: classes, isLoading } = useQuery({
    queryKey: ['fitness-classes', tenantId],
    queryFn: () => api.get<FitnessClass[]>(`/schedule/api/v1/tenants/${tenantId}/classes`).then(r => r.data),
    enabled: !!tenantId,
  });

  function buildPayload() {
    return {
      name: form.name,
      description: form.description || undefined,
      coachName: form.coachName || undefined,
      dayOfWeek: parseInt(form.dayOfWeek),
      startTime: `${form.startTime}:00`,
      endTime: `${form.endTime}:00`,
      capacity: parseInt(form.capacity) || 1,
    };
  }

  const createMutation = useMutation({
    mutationFn: () => api.post<FitnessClass>(`/schedule/api/v1/tenants/${tenantId}/classes`, buildPayload()).then(r => r.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['fitness-classes', tenantId] }); closeModal(); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setFormError(msg ?? 'Erreur lors de la création.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: (classId: string) =>
      api.put<FitnessClass>(`/schedule/api/v1/tenants/${tenantId}/classes/${classId}`, buildPayload()).then(r => r.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['fitness-classes', tenantId] }); closeModal(); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setFormError(msg ?? 'Erreur lors de la mise à jour.');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ classId, active }: { classId: string; active: boolean }) =>
      api.patch(`/schedule/api/v1/tenants/${tenantId}/classes/${classId}/toggle?active=${active}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['fitness-classes', tenantId] }),
  });

  function openCreate() {
    setEditClass(null);
    setForm(defaultForm);
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(fc: FitnessClass) {
    setEditClass(fc);
    setForm({
      name: fc.name,
      description: fc.description ?? '',
      coachName: fc.coachName ?? '',
      dayOfWeek: String(fc.dayOfWeek),
      startTime: fc.startTime.slice(0, 5),
      endTime: fc.endTime.slice(0, 5),
      capacity: String(fc.capacity),
    });
    setFormError('');
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditClass(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.capacity) { setFormError('Nom et capacité obligatoires.'); return; }
    if (form.startTime >= form.endTime) { setFormError("L'heure de fin doit être après l'heure de début."); return; }
    if (editClass) {
      updateMutation.mutate(editClass.id);
    } else {
      createMutation.mutate();
    }
  }

  function setField(k: keyof ClassFormState) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  }

  return (
    <div className="animate-in space-y-5">
      <PageHeader
        title="Cours collectifs"
        subtitle={`${classes?.length ?? 0} cours`}
        action={
          <Button icon={<Plus size={15} />} onClick={openCreate}>
            Nouveau cours
          </Button>
        }
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Spinner size="lg" className="text-[var(--accent)]" />
        </div>
      ) : !classes || classes.length === 0 ? (
        <EmptyState
          icon={<Calendar size={22} />}
          title="Aucun cours collectif"
          description="Créez votre premier cours pour permettre aux clients de réserver leur place."
          ctaLabel="Créer un cours"
          onCta={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {classes.map(fc => (
            <Card key={fc.id} padding="md" className="flex flex-col gap-4">
              <div className="flex items-start justify-between">
                <div className="w-10 h-10 rounded-xl bg-[rgba(99,102,241,0.1)] flex items-center justify-center">
                  <Calendar size={18} className="text-[var(--accent)]" />
                </div>
                <Badge variant={fc.active ? 'active' : 'cancelled'}>
                  {fc.active ? 'Actif' : 'Inactif'}
                </Badge>
              </div>

              <div>
                <h3 className="text-base font-bold text-[var(--text)]">{fc.name}</h3>
                {fc.coachName && (
                  <p className="text-xs text-[var(--text-2)] mt-0.5">Coach : {fc.coachName}</p>
                )}
                {fc.description && (
                  <p className="text-xs text-[var(--text-2)] mt-1 line-clamp-2">{fc.description}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-[var(--text-2)]">
                  <Calendar size={12} />
                  {DAYS[fc.dayOfWeek - 1]}
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--text-2)]">
                  <Clock size={12} />
                  {fc.startTime.slice(0, 5)} – {fc.endTime.slice(0, 5)}
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--text-2)]">
                  <Users size={12} />
                  {fc.capacity} places
                </div>
              </div>

              <div className="flex gap-2 mt-auto pt-2 border-t border-[var(--border)]">
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Edit size={13} />}
                  onClick={() => openEdit(fc)}
                  className="flex-1"
                >
                  Modifier
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={fc.active ? <ToggleRight size={14} className="text-[#10b981]" /> : <ToggleLeft size={14} />}
                  onClick={() => toggleMutation.mutate({ classId: fc.id, active: !fc.active })}
                >
                  {fc.active ? 'Désactiver' : 'Activer'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editClass ? 'Modifier le cours' : 'Nouveau cours'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Nom du cours *" placeholder="Yoga, CrossFit, Boxe..." value={form.name} onChange={setField('name')} />
          <Input label="Coach" placeholder="Nom du coach" value={form.coachName} onChange={setField('coachName')} />
          <Input label="Description" placeholder="Cours collectif d'1h, tous niveaux..." value={form.description} onChange={setField('description')} />

          <div>
            <label className="label block mb-1.5">Jour de la semaine</label>
            <select className="input-field" value={form.dayOfWeek} onChange={setField('dayOfWeek')} style={{ cursor: 'pointer' }}>
              {DAYS.map((d, i) => (
                <option key={d} value={i + 1}>{d}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input label="Heure de début" type="time" value={form.startTime} onChange={setField('startTime')} />
            <Input label="Heure de fin" type="time" value={form.endTime} onChange={setField('endTime')} />
          </div>
          <Input label="Capacité *" type="number" min={1} placeholder="20" value={form.capacity} onChange={setField('capacity')} />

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
              {editClass ? 'Enregistrer' : 'Créer'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
