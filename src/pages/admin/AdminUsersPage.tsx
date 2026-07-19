import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, Search, ShieldCheck, Building2, User, UserX, UserCheck, AlertTriangle, Pencil, X, KeyRound, Archive, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import api from '../../lib/api';
import type { User as UserType, UserRole, Tenant } from '../../types';

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  GYM_OWNER:   'Propriétaire',
  STAFF:       'Staff',
  CLIENT:      'Client',
};

const ROLE_ICON: Record<string, React.ReactNode> = {
  SUPER_ADMIN: <ShieldCheck size={12} />,
  GYM_OWNER:   <Building2  size={12} />,
  STAFF:       <User       size={12} />,
  CLIENT:      <User       size={12} />,
};

// ── ConfirmModal ──────────────────────────────────────────────────────────────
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
            style={{ background: danger ? 'rgba(248,113,113,0.1)' : 'rgba(34,211,238,0.1)' }}>
            <AlertTriangle size={18} style={{ color: danger ? '#f87171' : '#22d3ee' }} />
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
            className="flex-1 py-2.5 text-sm font-bold rounded-xl flex items-center justify-center gap-2"
            style={{
              background: danger ? 'rgba(248,113,113,0.12)' : 'rgba(74,222,128,0.12)',
              border: `1px solid ${danger ? 'rgba(248,113,113,0.25)' : 'rgba(74,222,128,0.25)'}`,
              color: danger ? '#f87171' : '#4ade80',
            }}
          >
            {loading ? <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── EditUserModal ────────────────────────────────────────────────────────────
function EditUserModal({
  user, loading, error, onSubmit, onCancel,
}: {
  user: UserType;
  loading?: boolean;
  error?: string | null;
  onSubmit: (data: { email: string; phone: string; firstName: string; lastName: string; role: UserRole }) => void;
  onCancel: () => void;
}) {
  const [email, setEmail] = useState(user.email ?? '');
  const [phone, setPhone] = useState(user.phone);
  const [firstName, setFirstName] = useState(user.firstName ?? '');
  const [lastName, setLastName] = useState(user.lastName ?? '');
  const [role, setRole] = useState<UserRole>(user.role);

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-[200] p-4"
      style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(12px)' }}
    >
      <div className="glass-card w-full max-w-md p-6 scale-in">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-bold text-white">Modifier l'utilisateur</h2>
            <p className="text-xs mt-0.5 text-white/40">{user.email ?? user.phone}</p>
          </div>
          <button onClick={onCancel} className="w-8 h-8 rounded-xl flex items-center justify-center text-white/40 hover:text-white hover:bg-white/5 transition-all flex-shrink-0">
            <X size={15} />
          </button>
        </div>

        <form onSubmit={e => { e.preventDefault(); onSubmit({ email, phone, firstName, lastName, role }); }} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label block mb-1.5">Prénom</label>
              <input className="input-field" placeholder="Prénom" value={firstName} onChange={e => setFirstName(e.target.value)} />
            </div>
            <div>
              <label className="label block mb-1.5">Nom</label>
              <input className="input-field" placeholder="Nom" value={lastName} onChange={e => setLastName(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="label block mb-1.5">Email</label>
            <input className="input-field" type="email" placeholder="email@exemple.com" value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label block mb-1.5">Téléphone</label>
            <input className="input-field" placeholder="+221771234567" value={phone} onChange={e => setPhone(e.target.value)} required />
          </div>
          <div>
            <label className="label block mb-1.5">Rôle</label>
            <select className="input-field" value={role} onChange={e => setRole(e.target.value as UserRole)} style={{ cursor: 'pointer' }}>
              {Object.entries(ROLE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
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

export default function AdminUsersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [confirmUser, setConfirmUser] = useState<UserType | null>(null);
  const [confirm, setConfirm] = useState<{ user: UserType; action: 'archive' | 'hardDelete' } | null>(null);
  const [editUser, setEditUser] = useState<UserType | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [resetUser, setResetUser] = useState<UserType | null>(null);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => setToast({ msg, type });

  const { data: users, isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => api.get<UserType[]>('/auth/api/v1/auth/users').then(r => r.data),
  });

  const { data: tenants } = useQuery({
    queryKey: ['admin-tenants'],
    queryFn: () => api.get<Tenant[]>('/tenants/api/v1/tenants').then(r => r.data),
  });

  const tenantNameById = new Map((tenants ?? []).map(t => [t.id, t.name]));

  const deactivateMutation = useMutation({
    mutationFn: (userId: string) =>
      api.patch(`/auth/api/v1/auth/users/${userId}/deactivate`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      showToast('Utilisateur désactivé');
    },
    onError: () => showToast('Erreur lors de la désactivation', 'error'),
  });

  const activateMutation = useMutation({
    mutationFn: (userId: string) =>
      api.patch(`/auth/api/v1/auth/users/${userId}/activate`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      showToast('Utilisateur activé');
    },
    onError: () => showToast("Erreur lors de l'activation", 'error'),
  });

  const archiveMutation = useMutation({
    mutationFn: (userId: string) =>
      api.delete(`/auth/api/v1/auth/users/${userId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      showToast('Utilisateur archivé');
      setConfirm(null);
    },
    onError: () => showToast('Erreur lors de l\'archivage', 'error'),
  });

  const hardDeleteMutation = useMutation({
    mutationFn: (userId: string) =>
      api.delete(`/auth/api/v1/auth/users/${userId}/permanent`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      showToast('Utilisateur supprimé définitivement');
      setConfirm(null);
    },
    onError: () => showToast('Erreur lors de la suppression', 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ userId, data }: { userId: string; data: { email: string; phone: string; firstName: string; lastName: string; role: UserRole } }) =>
      api.patch(`/auth/api/v1/auth/users/${userId}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      showToast('Utilisateur mis à jour');
      setEditUser(null);
      setEditError(null);
    },
    onError: (err: any) => setEditError(err.response?.data?.message ?? 'Erreur lors de la mise à jour.'),
  });

  const resetPasswordMutation = useMutation({
    mutationFn: (userId: string) =>
      api.post<{ message: string }>(`/auth/api/v1/auth/users/${userId}/reset-password`),
    onSuccess: (res) => {
      showToast(res.data.message);
      setResetUser(null);
    },
    onError: (err: any) => {
      showToast(err.response?.data?.message ?? 'Erreur lors de la réinitialisation.', 'error');
      setResetUser(null);
    },
  });

  const filtered = (users ?? []).filter(u => {
    const matchRole   = roleFilter === 'ALL' || u.role === roleFilter;
    const matchSearch = (u.email ?? '').toLowerCase().includes(search.toLowerCase())
                     || u.phone.includes(search);
    return matchRole && matchSearch;
  });

  const roles = ['ALL', 'SUPER_ADMIN', 'GYM_OWNER', 'STAFF', 'CLIENT'];

  const handleToggleConfirm = (u: UserType) => {
    if (u.active) {
      deactivateMutation.mutate(u.id);
    } else {
      activateMutation.mutate(u.id);
    }
    setConfirmUser(null);
  };

  return (
    <div className="animate-in space-y-5">
      {toast && <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />}
      {confirmUser && (
        <ConfirmModal
          title={confirmUser.active ? 'Désactiver cet utilisateur ?' : 'Activer cet utilisateur ?'}
          description={confirmUser.active
            ? `${confirmUser.email ?? confirmUser.phone} ne pourra plus se connecter.`
            : `${confirmUser.email ?? confirmUser.phone} pourra de nouveau se connecter.`}
          confirmLabel={confirmUser.active ? 'Désactiver' : 'Activer'}
          danger={confirmUser.active}
          loading={deactivateMutation.isPending || activateMutation.isPending}
          onConfirm={() => handleToggleConfirm(confirmUser)}
          onCancel={() => setConfirmUser(null)}
        />
      )}
      {confirm && (
        <ConfirmModal
          title={confirm.action === 'archive' ? 'Archiver cet utilisateur ?' : 'Supprimer définitivement ?'}
          description={confirm.action === 'archive'
            ? `${confirm.user.email ?? confirm.user.phone} ne pourra plus se connecter mais restera en base. Peut être réactivé.`
            : `Suppression définitive et irréversible de ${confirm.user.email ?? confirm.user.phone} et de toutes ses données.`}
          confirmLabel={confirm.action === 'archive' ? 'Archiver' : 'Supprimer définitivement'}
          danger
          loading={archiveMutation.isPending || hardDeleteMutation.isPending}
          onConfirm={() => {
            if (confirm.action === 'archive') archiveMutation.mutate(confirm.user.id);
            else hardDeleteMutation.mutate(confirm.user.id);
          }}
          onCancel={() => setConfirm(null)}
        />
      )}
      {editUser && (
        <EditUserModal
          user={editUser}
          loading={updateMutation.isPending}
          error={editError}
          onSubmit={data => updateMutation.mutate({ userId: editUser.id, data })}
          onCancel={() => { setEditUser(null); setEditError(null); }}
        />
      )}
      {resetUser && (
        <ConfirmModal
          title="Réinitialiser le mot de passe ?"
          description={`Un nouveau mot de passe sera généré et envoyé par email à ${resetUser.email}.`}
          confirmLabel="Réinitialiser"
          loading={resetPasswordMutation.isPending}
          onConfirm={() => resetPasswordMutation.mutate(resetUser.id)}
          onCancel={() => setResetUser(null)}
        />
      )}

      <PageHeader
        title="Utilisateurs"
        subtitle={`${users?.length ?? 0} comptes enregistrés`}
      />

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            className="input-field pl-10 h-9 text-sm w-56"
            placeholder="Email ou téléphone…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1.5">
          {roles.map(r => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150"
              style={{
                background: roleFilter === r ? 'rgba(34,211,238,0.12)' : 'rgba(var(--ink-rgb),0.05)',
                color:      roleFilter === r ? '#22d3ee'                : 'rgba(var(--ink-rgb),0.45)',
                border:     roleFilter === r ? '1px solid rgba(34,211,238,0.3)' : '1px solid rgba(var(--ink-rgb),0.07)',
              }}
            >
              {r === 'ALL' ? 'Tous' : ROLE_LABEL[r]}
            </button>
          ))}
        </div>
      </div>

      <Card padding="none">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="lg" className="text-[#22d3ee]" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Users size={22} />} title="Aucun utilisateur trouvé" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
                  {['Utilisateur', 'Rôle', 'Salle', 'Statut', 'Dernière connexion', 'Inscrit le', 'Actions'].map(h => (
                    <th key={h} className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-white/25">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(u => {
                  const isPending = (u.active ? deactivateMutation : activateMutation).isPending;
                  return (
                    <tr key={u.id} className="transition-colors hover:bg-white/2" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.04)' }}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={(u.firstName ? `${u.firstName} ${u.lastName ?? ''}` : u.email) ?? u.phone} size="sm" />
                          <div>
                            <p className="text-sm font-semibold text-white">
                              {u.firstName ? `${u.firstName} ${u.lastName ?? ''}`.trim() : (u.email ?? '—')}
                            </p>
                            <p className="text-[11px] text-white/30">{u.email && u.firstName ? u.email : u.phone}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold"
                          style={{ background: 'rgba(var(--ink-rgb),0.06)', color: 'var(--text-2)' }}
                        >
                          {ROLE_ICON[u.role]}
                          {ROLE_LABEL[u.role] ?? u.role}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-sm text-white/60">
                        {u.tenantId ? (tenantNameById.get(u.tenantId) ?? '—') : '—'}
                      </td>
                      <td className="px-5 py-3">
                        <Badge variant={u.active ? 'active' : 'danger'}>
                          {u.active ? 'Actif' : 'Inactif'}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-xs text-white/50">
                        {u.lastLoginAt
                          ? new Date(u.lastLoginAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
                          : <span className="text-white/25">Jamais</span>}
                      </td>
                      <td className="px-5 py-3 text-xs text-white/30">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString('fr-FR') : '—'}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            title="Modifier"
                            onClick={() => { setEditUser(u); setEditError(null); }}
                            className="w-8 h-8 flex items-center justify-center rounded-xl transition-colors"
                            style={{ background: 'rgba(34,211,238,0.1)', color: '#22d3ee' }}
                          >
                            <Pencil size={14} />
                          </button>
                          {u.email && (
                            <button
                              title="Réinitialiser le mot de passe"
                              onClick={() => setResetUser(u)}
                              className="w-8 h-8 flex items-center justify-center rounded-xl transition-colors"
                              style={{ background: 'rgba(251,191,36,0.1)', color: '#fbbf24' }}
                            >
                              <KeyRound size={14} />
                            </button>
                          )}
                          <button
                            title={u.active ? 'Désactiver' : 'Activer'}
                            onClick={() => setConfirmUser(u)}
                            disabled={isPending}
                            className="w-8 h-8 flex items-center justify-center rounded-xl transition-colors disabled:opacity-50"
                            style={{
                              background: u.active ? 'rgba(248,113,113,0.1)' : 'rgba(74,222,128,0.1)',
                              color: u.active ? '#f87171' : '#4ade80',
                            }}
                          >
                            {isPending
                              ? <Spinner size="sm" />
                              : u.active
                                ? <UserX size={14} />
                                : <UserCheck size={14} />}
                          </button>
                          <button
                            title="Archiver"
                            onClick={() => setConfirm({ user: u, action: 'archive' })}
                            className="w-8 h-8 flex items-center justify-center rounded-xl transition-colors"
                            style={{ background: 'rgba(var(--ink-rgb),0.04)', color: 'rgba(var(--ink-rgb),0.4)' }}
                          >
                            <Archive size={14} />
                          </button>
                          <button
                            title="Supprimer"
                            onClick={() => setConfirm({ user: u, action: 'hardDelete' })}
                            className="w-8 h-8 flex items-center justify-center rounded-xl transition-colors"
                            style={{ background: 'rgba(248,113,113,0.08)', color: '#f87171' }}
                          >
                            <Trash2 size={14} />
                          </button>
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
    </div>
  );
}
