import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Users, User, ShieldCheck, Search, ToggleLeft, ToggleRight, Trash2, AlertTriangle, UserPlus, Pencil } from 'lucide-react';
import { useState, useMemo, useEffect } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { TreeNode } from '../../components/ui/TreeNode';
import { Spinner } from '../../components/ui/Spinner';
import { PhoneInput } from '../../components/ui/PhoneInput';
import api from '../../lib/api';
import { useAuthStore } from '../../store/auth.store';
import type { User as UserType, Tenant } from '../../types';

function Toast({ msg, type, onDone }: { msg: string; type: 'success' | 'error'; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 3000); return () => clearTimeout(t); }, [onDone]);
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-3 rounded-2xl text-sm font-semibold shadow-xl"
      style={{
        background: type === 'success' ? 'rgba(74,222,128,0.15)' : 'rgba(248,113,113,0.15)',
        border: `1px solid ${type === 'success' ? 'rgba(74,222,128,0.3)' : 'rgba(248,113,113,0.3)'}`,
        color: type === 'success' ? '#4ade80' : '#f87171',
      }}>
      {msg}
    </div>
  );
}

function ConfirmDeleteModal({
  user, loading, onConfirm, onCancel,
}: {
  user: UserType; loading?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)' }}
    >
      <div className="glass-card dropdown-panel w-full max-w-sm p-6 scale-in">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(248,113,113,0.1)' }}>
            <AlertTriangle size={18} style={{ color: '#f87171' }} />
          </div>
          <div>
            <h3 className="font-bold text-white text-sm">Archiver définitivement ?</h3>
            <p className="text-xs mt-1" style={{ color: 'rgba(var(--ink-rgb),0.45)' }}>
              {user.email ?? user.phone} sera désactivé et archivé : il ne pourra plus se connecter et
              n'apparaîtra plus dans les listes normales, mais son historique (facturation, audit) reste conservé
              {user.role === 'CLIENT' ? ' (ses abonnements actifs seront résiliés et son profil client archivé).' : '.'}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={onCancel} className="btn-secondary flex-1 py-2.5 text-sm">Annuler</button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 py-2.5 text-sm font-bold rounded-xl flex items-center justify-center gap-2"
            style={{ background: 'rgba(248,113,113,0.12)', border: '1px solid rgba(248,113,113,0.25)', color: '#f87171' }}
          >
            {loading ? <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> : 'Archiver définitivement'}
          </button>
        </div>
      </div>
    </div>
  );
}

function EditUserModal({
  user, loading, onSave, onCancel,
}: {
  user: UserType; loading?: boolean; onSave: (fields: { email: string; phone: string; firstName: string; lastName: string }) => void; onCancel: () => void;
}) {
  const [email, setEmail] = useState(user.email ?? '');
  const [phone, setPhone] = useState(user.phone ?? '');
  const [firstName, setFirstName] = useState(user.firstName ?? '');
  const [lastName, setLastName] = useState(user.lastName ?? '');

  const field = (label: string, value: string, onChange: (v: string) => void, type = 'text') => (
    <div>
      <label className="text-xs font-semibold text-white/50 mb-1 block">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input-field w-full text-sm"
      />
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)' }}
    >
      <div className="glass-card dropdown-panel w-full max-w-sm p-6 scale-in space-y-3">
        <div className="flex items-start gap-3 mb-1">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(34,211,238,0.1)' }}>
            <Pencil size={16} style={{ color: '#22d3ee' }} />
          </div>
          <div>
            <h3 className="font-bold text-white text-sm">Modifier l'utilisateur</h3>
            <p className="text-xs mt-0.5" style={{ color: 'rgba(var(--ink-rgb),0.45)' }}>
              {ROLE_LABELS[user.role] ?? user.role} · corrige un champ saisi par erreur
            </p>
          </div>
        </div>
        {field('Prénom', firstName, setFirstName)}
        {field('Nom', lastName, setLastName)}
        {field('Email', email, setEmail, 'email')}
        <PhoneInput label="Téléphone" value={phone} onChange={setPhone} />
        <div className="flex gap-2 pt-1">
          <button onClick={onCancel} className="btn-secondary flex-1 py-2.5 text-sm">Annuler</button>
          <button
            onClick={() => onSave({ email, phone, firstName, lastName })}
            disabled={loading}
            className="flex-1 py-2.5 text-sm font-bold rounded-xl flex items-center justify-center gap-2"
            style={{ background: 'rgba(34,211,238,0.12)', border: '1px solid rgba(34,211,238,0.3)', color: '#22d3ee' }}
          >
            {loading ? <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}

function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      title="Modifier"
      onClick={onClick}
      className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-white/10 flex-shrink-0"
      style={{ color: '#22d3ee' }}
    >
      <Pencil size={13} />
    </button>
  );
}

function DeleteButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      title="Supprimer définitivement"
      onClick={onClick}
      className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-white/10 flex-shrink-0"
      style={{ color: '#f87171' }}
    >
      <Trash2 size={13} />
    </button>
  );
}

interface UserWithRole extends UserType {
  tenantName?: string;
  roleLabel: string;
}

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: '👑 Super Admin',
  GYM_OWNER: '🏢 Propriétaire',
  STAFF: '👤 Staff',
  CLIENT: '👥 Client',
};

export default function AdminUsersTreePage() {
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<UserWithRole | null>(null);
  const [editUser, setEditUser] = useState<UserWithRole | null>(null);
  const currentUserId = useAuthStore(s => s.user?.id);
  const qc = useQueryClient();

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => setToast({ msg, type });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      api.patch(`/auth/api/v1/auth/users/${id}/${active ? 'deactivate' : 'activate'}`),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['admin-users-all'] });
      showToast(vars.active ? 'Utilisateur désactivé' : 'Utilisateur activé');
    },
    onError: () => showToast('Erreur lors de la modification', 'error'),
  });

  const assignTenantMutation = useMutation({
    mutationFn: async ({ user, tenantId }: { user: UserWithRole; tenantId: string }) => {
      await api.patch(`/auth/api/v1/auth/users/${user.id}/tenant`, { tenantId });
      if (user.role === 'CLIENT') {
        await api.post('/clients/api/v1/clients', {
          userId: user.id,
          tenantId,
          firstName: user.firstName ?? '',
          lastName: user.lastName ?? '',
          phone: user.phone,
          email: user.email,
        }).catch(() => {}); // tolère un profil client déjà existant pour cette salle
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users-all'] });
      showToast('Utilisateur rattaché à la salle');
    },
    onError: (err: any) => showToast(err.response?.data?.message ?? 'Erreur lors du rattachement', 'error'),
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, fields }: { id: string; fields: { email: string; phone: string; firstName: string; lastName: string } }) =>
      api.patch(`/auth/api/v1/auth/users/${id}`, fields),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users-all'] });
      showToast('Utilisateur mis à jour');
      setEditUser(null);
    },
    onError: (err: any) => showToast(err.response?.data?.message ?? 'Erreur lors de la modification', 'error'),
  });

  const hardDeleteMutation = useMutation({
    mutationFn: (userId: string) => api.delete(`/auth/api/v1/auth/users/${userId}/permanent`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users-all'] });
      showToast('Utilisateur archivé définitivement');
      setConfirmDelete(null);
    },
    onError: (err: any) => {
      showToast(err.response?.data?.message ?? 'Erreur lors de la suppression', 'error');
    },
  });

  const { data: tenants = [] } = useQuery({
    queryKey: ['admin-tenants'],
    queryFn: () => api.get<Tenant[]>('/tenants/api/v1/tenants').then(r => r.data).catch(() => []),
  });

  const { data: allUsers = [], isLoading } = useQuery({
    queryKey: ['admin-users-all'],
    queryFn: () => api.get<UserType[]>('/auth/api/v1/auth/users').then(r => r.data).catch(() => []),
  });

  const archivedCount = allUsers.filter(u => u.archived).length;
  const users = useMemo(
    () => allUsers.filter(u => (showArchived ? !!u.archived : !u.archived)),
    [allUsers, showArchived]
  );

  // Grouper users par salle
  const usersByTenant = useMemo(() => {
    const grouped: Record<string, UserWithRole[]> = {};

    // Super Admins (no tenant)
    grouped['_super_admin'] = users
      .filter(u => u.role === 'SUPER_ADMIN')
      .map(u => ({ ...u, roleLabel: ROLE_LABELS[u.role] }));

    // Par salle existante
    const knownTenantIds = new Set(tenants.map(t => t.id));
    tenants.forEach(tenant => {
      grouped[tenant.id] = users
        .filter(u => u.tenantId === tenant.id)
        .map(u => ({ ...u, tenantName: tenant.name, roleLabel: ROLE_LABELS[u.role] }));
    });

    // Users orphelins (tenantId pointe vers une salle supprimée)
    const orphans = users.filter(u =>
      u.role !== 'SUPER_ADMIN' && u.tenantId && !knownTenantIds.has(u.tenantId)
    ).map(u => ({ ...u, tenantName: '(salle supprimée)', roleLabel: ROLE_LABELS[u.role] }));
    if (orphans.length > 0) grouped['_orphans'] = orphans;

    // Comptes créés (OTP vérifié) mais pas encore rattachés à une salle — ex: client inscrit
    // sur l'app qui n'a pas encore scanné de QR ni rejoint de salle via la recherche.
    const unassigned = users.filter(u => u.role !== 'SUPER_ADMIN' && !u.tenantId)
      .map(u => ({ ...u, roleLabel: ROLE_LABELS[u.role] }));
    if (unassigned.length > 0) grouped['_unassigned'] = unassigned;

    return grouped;
  }, [users, tenants]);

  // Filtrer par search
  const filtered = useMemo(() => {
    if (!search) return usersByTenant;

    const result: Record<string, UserWithRole[]> = {};
    Object.entries(usersByTenant).forEach(([tenantId, tenantUsers]) => {
      const matching = tenantUsers.filter(u =>
        [u.email, u.phone, u.firstName, u.lastName]
          .some(f => f?.toLowerCase().includes(search.toLowerCase()))
      );
      if (matching.length > 0) {
        result[tenantId] = matching;
      }
    });
    return result;
  }, [usersByTenant, search]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="animate-in space-y-6 pb-20">
      {toast && <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />}
      {confirmDelete && (
        <ConfirmDeleteModal
          user={confirmDelete}
          loading={hardDeleteMutation.isPending}
          onConfirm={() => hardDeleteMutation.mutate(confirmDelete.id)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
      {editUser && (
        <EditUserModal
          user={editUser}
          loading={updateUserMutation.isPending}
          onSave={(fields) => updateUserMutation.mutate({ id: editUser.id, fields })}
          onCancel={() => setEditUser(null)}
        />
      )}
      <PageHeader
        title="Utilisateurs"
        subtitle={`${users.length} utilisateur${users.length > 1 ? 's' : ''} · ${tenants.length} salles`}
      />

      {/* Search + filtre archivés */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            type="text"
            placeholder="Rechercher par nom, email, téléphone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-11"
          />
        </div>
        <div className="flex flex-shrink-0 rounded-xl overflow-hidden" style={{ border: '1px solid rgba(var(--ink-rgb),0.08)' }}>
          <button
            onClick={() => setShowArchived(false)}
            className="px-3 py-2 text-xs font-semibold transition-colors"
            style={{
              background: !showArchived ? 'rgba(34,211,238,0.12)' : 'transparent',
              color: !showArchived ? '#22d3ee' : 'rgba(255,255,255,0.5)',
            }}
          >
            Actifs
          </button>
          <button
            onClick={() => setShowArchived(true)}
            className="px-3 py-2 text-xs font-semibold transition-colors flex items-center gap-1.5"
            style={{
              background: showArchived ? 'rgba(167,139,250,0.12)' : 'transparent',
              color: showArchived ? '#a78bfa' : 'rgba(255,255,255,0.5)',
            }}
          >
            Archivés {archivedCount > 0 && `(${archivedCount})`}
          </button>
        </div>
      </div>

      {showArchived && (
        <p className="text-xs text-white/40 -mt-3">
          Comptes supprimés définitivement (propriétaires, staff, clients) — archivés, plus aucun accès, mais conservés pour l'historique de facturation et d'audit.
        </p>
      )}

      {/* Arborescence */}
      <Card padding="md">
        <div className="space-y-1">
          {/* Super Admins */}
          {filtered._super_admin && filtered._super_admin.length > 0 && (
            <TreeNode
              label={`Super Admins (${filtered._super_admin.length})`}
              icon={<ShieldCheck size={16} className="text-[#fcd34d]" />}
              defaultOpen={true}
              level={0}
            >
              {filtered._super_admin.map(user => (
                <div
                  key={user.id}
                  className="px-3 py-2 ml-4 text-sm rounded-lg hover:bg-white/5 transition-colors flex items-center justify-between"
                  style={{ marginLeft: '16px' }}
                >
                  <div>
                    <p className="text-white font-medium">{user.email}</p>
                    <p className="text-xs text-white/60">{user.phone}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2 py-1 rounded bg-[#fcd34d]/20 text-[#fcd34d]">
                      {user.role}
                    </span>
                    <EditButton onClick={() => setEditUser(user)} />
                    {user.id !== currentUserId && <DeleteButton onClick={() => setConfirmDelete(user)} />}
                  </div>
                </div>
              ))}
            </TreeNode>
          )}

          {/* Users orphelins (salle supprimée) */}
          {filtered['_orphans'] && filtered['_orphans'].length > 0 && (
            <TreeNode
              label={`Salle supprimée (${filtered['_orphans'].length})`}
              icon={<Building2 size={16} className="text-red-400" />}
              defaultOpen={true}
              level={0}
            >
              {filtered['_orphans'].map(user => (
                <div
                  key={user.id}
                  className="px-3 py-2 ml-4 text-sm rounded-lg hover:bg-white/5 transition-colors flex items-center justify-between border-l-2 border-red-500/40"
                >
                  <div>
                    <p className="text-white/80 font-medium">{user.email}</p>
                    <p className="text-xs text-red-400/80">Salle supprimée · {user.role}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleMutation.mutate({ id: user.id, active: user.active })}
                      className="flex items-center gap-1.5 text-xs px-2 py-1 rounded transition-colors hover:bg-white/10"
                      style={{ color: user.active ? '#4ade80' : '#94a3b8' }}
                    >
                      {user.active ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                      {user.active ? 'Actif' : 'Inactif'}
                    </button>
                    <EditButton onClick={() => setEditUser(user)} />
                    {user.id !== currentUserId && <DeleteButton onClick={() => setConfirmDelete(user)} />}
                  </div>
                </div>
              ))}
            </TreeNode>
          )}

          {/* Comptes sans salle (inscrits mais pas encore rattachés) */}
          {filtered['_unassigned'] && filtered['_unassigned'].length > 0 && (
            <TreeNode
              label={`Sans salle (${filtered['_unassigned'].length})`}
              icon={<UserPlus size={16} className="text-[#a78bfa]" />}
              defaultOpen={true}
              level={0}
            >
              {filtered['_unassigned'].map(user => (
                <div
                  key={user.id}
                  className="px-3 py-2 ml-4 text-sm rounded-lg hover:bg-white/5 transition-colors flex items-center justify-between gap-2 flex-wrap border-l-2 border-[#a78bfa]/40"
                >
                  <div>
                    <p className="text-white/80 font-medium">{user.email || user.phone}</p>
                    <p className="text-xs text-[#a78bfa]/80">En attente de salle · {user.roleLabel}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      className="text-xs px-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70"
                      defaultValue=""
                      disabled={assignTenantMutation.isPending}
                      onChange={(e) => {
                        if (e.target.value) assignTenantMutation.mutate({ user, tenantId: e.target.value });
                      }}
                    >
                      <option value="" disabled>Assigner à…</option>
                      {tenants.map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                    <EditButton onClick={() => setEditUser(user)} />
                    {user.id !== currentUserId && <DeleteButton onClick={() => setConfirmDelete(user)} />}
                  </div>
                </div>
              ))}
            </TreeNode>
          )}

          {/* Par salle */}
          {tenants.map(tenant => {
            const tenantUsers = filtered[tenant.id] || [];
            if (tenantUsers.length === 0) return null;

            return (
              <TreeNode
                key={tenant.id}
                label={`${tenant.name} (${tenantUsers.length})`}
                icon={<Building2 size={16} />}
                defaultOpen={false}
                level={0}
              >
                {/* Propriétaires */}
                {tenantUsers
                  .filter(u => u.role === 'GYM_OWNER')
                  .map(user => (
                    <div
                      key={user.id}
                      className="px-3 py-2 text-sm rounded-lg hover:bg-white/5 transition-colors flex items-center justify-between border-l-2 border-white/20"
                      style={{ marginLeft: '32px' }}
                    >
                      <div>
                        <p className="text-white font-medium">{user.email}</p>
                        <p className="text-xs text-white/60">{user.phone}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs px-2 py-1 rounded bg-blue-500/20 text-blue-400">
                          Propriétaire
                        </span>
                        <EditButton onClick={() => setEditUser(user)} />
                    {user.id !== currentUserId && <DeleteButton onClick={() => setConfirmDelete(user)} />}
                      </div>
                    </div>
                  ))}

                {/* Staff */}
                {tenantUsers.filter(u => u.role === 'STAFF').length > 0 && (
                  <TreeNode
                    label={`Staff (${tenantUsers.filter(u => u.role === 'STAFF').length})`}
                    icon={<User size={14} />}
                    level={1}
                  >
                    {tenantUsers
                      .filter(u => u.role === 'STAFF')
                      .map(user => (
                        <div
                          key={user.id}
                          className="px-3 py-2 text-sm rounded-lg hover:bg-white/5 transition-colors flex items-center justify-between"
                          style={{ marginLeft: '48px' }}
                        >
                          <div>
                            <p className="text-white">{user.email}</p>
                            <p className="text-xs text-white/60">{user.phone}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs px-2 py-1 rounded bg-orange-500/20 text-orange-400">
                              Staff
                            </span>
                            <EditButton onClick={() => setEditUser(user)} />
                    {user.id !== currentUserId && <DeleteButton onClick={() => setConfirmDelete(user)} />}
                          </div>
                        </div>
                      ))}
                  </TreeNode>
                )}

                {/* Clients */}
                {tenantUsers.filter(u => u.role === 'CLIENT').length > 0 && (
                  <TreeNode
                    label={`Clients (${tenantUsers.filter(u => u.role === 'CLIENT').length})`}
                    icon={<Users size={14} />}
                    level={1}
                  >
                    {tenantUsers
                      .filter(u => u.role === 'CLIENT')
                      .map(user => (
                        <div
                          key={user.id}
                          className="px-3 py-2 text-sm rounded-lg hover:bg-white/5 transition-colors flex items-center justify-between"
                          style={{ marginLeft: '48px' }}
                        >
                          <div>
                            <p className="text-white">{user.email || user.phone}</p>
                            <p className="text-xs text-white/60">
                              {!user.phoneVerified ? '⏳ Inscription non finalisée (OTP jamais confirmé)'
                                : user.active ? '✅ Actif' : '❌ Désactivé par un admin'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs px-2 py-1 rounded bg-green-500/20 text-green-400">
                              Client
                            </span>
                            {!user.phoneVerified ? (
                              <button
                                onClick={() => toggleMutation.mutate({ id: user.id, active: false })}
                                disabled={toggleMutation.isPending}
                                title="Force la vérification du téléphone et active le compte, sans attendre que le client entre son code OTP"
                                className="flex items-center gap-1.5 text-xs px-2 py-1 rounded transition-colors hover:bg-white/10"
                                style={{ color: '#a78bfa' }}
                              >
                                <ToggleLeft size={14} /> Vérifier maintenant
                              </button>
                            ) : (
                              <button
                                onClick={() => toggleMutation.mutate({ id: user.id, active: user.active })}
                                disabled={toggleMutation.isPending}
                                className="flex items-center gap-1.5 text-xs px-2 py-1 rounded transition-colors hover:bg-white/10"
                                style={{ color: user.active ? '#4ade80' : '#94a3b8' }}
                              >
                                {user.active ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                                {user.active ? 'Actif' : 'Inactif'}
                              </button>
                            )}
                            <EditButton onClick={() => setEditUser(user)} />
                            {user.id !== currentUserId && <DeleteButton onClick={() => setConfirmDelete(user)} />}
                          </div>
                        </div>
                      ))}
                  </TreeNode>
                )}
              </TreeNode>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
