import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button } from './Button';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
}

const widthMap = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-xl' };

export function Modal({ open, onClose, title, children, maxWidth = 'md' }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  // Rendu via portail dans document.body : certains conteneurs de page utilisent une animation
  // d'entrée (transform) qui reste "active" en fill-mode même une fois terminée, ce qui crée un
  // containing block pour les descendants `position: fixed` et piège l'overlay dans la page au
  // lieu du viewport. Le portail sort le modal de cet arbre DOM pour l'en immuniser.
  return createPortal(
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      {/* Wrapper de centrage : min-h-full (pas flex sur le conteneur scrollable) pour que le scroll parte
          naturellement du haut quand le contenu dépasse l'écran, au lieu d'être centré-et-coupé. */}
      <div className="min-h-full flex items-center justify-center p-4">
        <div
          onClick={e => e.stopPropagation()}
          className={[
            'relative w-full glass-card dropdown-panel scale-in p-0 overflow-hidden flex flex-col',
            widthMap[maxWidth],
          ].join(' ')}
          style={{
            boxShadow: '0 24px 80px rgba(0,0,0,0.7)',
            borderColor: 'rgba(var(--ink-rgb),0.14)',
            maxHeight: 'calc(100vh - 2rem)',
          }}
        >
          {title && (
            <div
              className="flex items-center justify-between px-6 py-4 flex-shrink-0"
              style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}
            >
              <h3 className="text-base font-bold text-white">{title}</h3>
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-xl transition-colors hover:bg-white/10 text-white/50 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
          )}
          <div className="p-6 overflow-y-auto min-h-0">{children}</div>
        </div>
      </div>
    </div>,
    document.body
  );
}

// Keep Button import used for potential future use
void Button;
