import { useState } from 'react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';

interface ReasonPromptModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  title: string;
  description?: string;
  confirmLabel: string;
  variant?: 'primary' | 'danger';
  loading?: boolean;
}

/**
 * Motif obligatoire avant toute validation/refus (paiement, demande d'abonnement, adhésion,
 * départ) — le backend rejette désormais ces actions sans motif (visible du client ensuite).
 */
export function ReasonPromptModal({
  open, onClose, onConfirm, title, description, confirmLabel, variant = 'primary', loading,
}: ReasonPromptModalProps) {
  // Le composant est monté/démonté par le parent (`{prompt && <ReasonPromptModal .../>}`) à chaque
  // ouverture/fermeture : useState('') repart donc déjà à vide à chaque montage, sans effet nécessaire.
  const [reason, setReason] = useState('');
  const trimmed = reason.trim();

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="sm">
      <div className="space-y-4">
        {description && (
          <p className="text-sm" style={{ color: 'var(--text-2)' }}>{description}</p>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reason-prompt-input" className="label">Motif (visible du client)</label>
          <textarea
            id="reason-prompt-input"
            className="input-field"
            rows={3}
            autoFocus
            placeholder="Ex : Reçu Wave vérifié en caisse"
            value={reason}
            onChange={e => setReason(e.target.value)}
          />
        </div>
        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>
            Annuler
          </Button>
          <Button
            variant={variant}
            size="sm"
            disabled={!trimmed || loading}
            loading={loading}
            onClick={() => onConfirm(trimmed)}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
