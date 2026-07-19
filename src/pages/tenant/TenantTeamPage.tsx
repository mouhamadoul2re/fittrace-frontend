import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Users, Mail, Phone, Send, UserX, UserCheck } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import api from '../../lib/api';
import { sanitizePhoneInput } from '../../lib/phone';

interface TeamMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: 'GYM_OWNER' | 'STAFF';
  active: boolean;
  lastLoginAt?: string;
}

// ── Add Staff Modal ────────────────────────────────────────────────────────
function AddStaffModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () => api.post('/auth/api/v1/auth/staff', { firstName, lastName, phone, email }),
    onSuccess: () => { onSuccess(); onClose(); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? "Erreur lors de la création du compte.");
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    mutation.mutate();
  }

  return (
    <Modal open onClose={onClose} title="Ajouter un membre du staff">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Prénom" value={firstName} onChange={e => setFirstName(e.target.value)} required />
          <Input label="Nom" value={lastName} onChange={e => setLastName(e.target.value)} required />
        </div>
        <Input
          label="Téléphone"
          type="tel"
          placeholder="+221771234567"
          value={phone}
          onChange={e => setPhone(sanitizePhoneInput(e.target.value))}
          leftIcon={<Phone size={15} />}
          required
        />
        <Input
          label="Email"
          type="email"
          placeholder="staff@gmail.com"
          value={email}
          onChange={e => setEmail(e.target.value)}
          leftIcon={<Mail size={15} />}
          hint="Un code de vérification sera envoyé à cet email pour que la personne choisisse son mot de passe."
          required
        />
        {error && <p className="text-xs font-semibold" style={{ color: '#f87171' }}>{error}</p>}
        <div className="flex gap-2 pt-2">
          <button type="button" className="btn-secondary flex-1 py-2.5 text-sm" onClick={onClose}>
            Annuler
          </button>
          <Button type="submit" variant="primary" className="flex-1" loading={mutation.isPending}>
            Créer le compte
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ── Team Page ────────────────────────────────────────────────────────────────
export default function TenantTeamPage() {
  const qc = useQueryClient();
  const [showAddModal, setShowAddModal] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  function showToast(msg: string, type: 'success' | 'error' = 'success') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }

  const { data: team, isLoading } = useQuery<TeamMember[]>({
    queryKey: ['team'],
    queryFn: () => api.get<TeamMember[]>('/auth/api/v1/auth/staff').then(r => r.data),
  });

  const resendMutation = useMutation({
    mutationFn: (userId: string) => api.post(`/auth/api/v1/auth/users/${userId}/resend-credentials`, {}),
    onSuccess: () => showToast('Code envoyé par email — la personne doit aller sur "Mot de passe oublié" pour choisir son mot de passe'),
    onError: () => showToast("Erreur lors de l'envoi", 'error'),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ userId, activate }: { userId: string; activate: boolean }) =>
      api.patch(`/auth/api/v1/auth/users/${userId}/${activate ? 'activate' : 'deactivate'}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team'] });
      showToast('Statut mis à jour');
    },
    onError: () => showToast('Erreur lors de la mise à jour', 'error'),
  });

  const staffOnly = team?.filter(m => m.role === 'STAFF') ?? [];
  const owners = team?.filter(m => m.role === 'GYM_OWNER') ?? [];

  return (
    <div className="animate-in">
      {toast && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-3 rounded-2xl text-sm font-semibold shadow-xl"
          style={{
            background: toast.type === 'success' ? 'rgba(74,222,128,0.15)' : 'rgba(248,113,113,0.15)',
            border: `1px solid ${toast.type === 'success' ? 'rgba(74,222,128,0.3)' : 'rgba(248,113,113,0.3)'}`,
            color: toast.type === 'success' ? '#4ade80' : '#f87171',
          }}
        >
          {toast.msg}
        </div>
      )}

      <PageHeader
        title="Mon équipe"
        subtitle="Gérez les comptes du staff de votre salle"
        action={
          <Button variant="primary" onClick={() => setShowAddModal(true)}>
            <UserPlus size={15} /> Ajouter un membre
          </Button>
        }
      />

      {showAddModal && (
        <AddStaffModal
          onClose={() => setShowAddModal(false)}
          onSuccess={() => {
            qc.invalidateQueries({ queryKey: ['team'] });
            showToast('Compte staff créé, email de vérification envoyé');
          }}
        />
      )}

      <Card padding="none">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Spinner size="lg" className="text-[#22d3ee]" />
          </div>
        ) : !team || team.length === 0 ? (
          <EmptyState
            icon={<Users size={24} style={{ color: '#22d3ee' }} />}
            title="Aucun membre pour l'instant"
            description="Ajoutez les comptes de votre équipe pour qu'ils puissent gérer les entrées, clients et paiements."
            ctaLabel="Ajouter un membre"
            onCta={() => setShowAddModal(true)}
          />
        ) : (
          <div className="divide-y" style={{ borderColor: 'rgba(var(--ink-rgb),0.05)' }}>
            {[...owners, ...staffOnly].map(member => (
              <div key={member.id} className="px-5 py-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={`${member.firstName} ${member.lastName}`} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-white truncate">
                        {member.firstName} {member.lastName}
                      </p>
                      <Badge variant={member.role === 'GYM_OWNER' ? 'default' : 'success'}>
                        {member.role === 'GYM_OWNER' ? 'Propriétaire' : 'Staff'}
                      </Badge>
                      <Badge variant={member.active ? 'active' : 'suspended'}>
                        {member.active ? 'Actif' : 'Désactivé'}
                      </Badge>
                    </div>
                    <p className="text-xs text-white/40 truncate mt-0.5">{member.email} · {member.phone}</p>
                  </div>
                </div>
                {member.role === 'STAFF' && (
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      title="Envoyer un code pour choisir un mot de passe (par email)"
                      onClick={() => resendMutation.mutate(member.id)}
                      className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-white/10 text-white/40 hover:text-[#22d3ee] transition-colors"
                    >
                      <Send size={14} />
                    </button>
                    <button
                      title={member.active ? 'Désactiver' : 'Réactiver'}
                      onClick={() => toggleActiveMutation.mutate({ userId: member.id, activate: !member.active })}
                      className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-white/10 text-white/40 transition-colors"
                      style={{ color: member.active ? undefined : '#4ade80' }}
                    >
                      {member.active ? <UserX size={14} /> : <UserCheck size={14} />}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
