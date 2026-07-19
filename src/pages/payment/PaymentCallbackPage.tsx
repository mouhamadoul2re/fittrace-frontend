import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import MeshBackground from '../../components/MeshBackground';

export default function PaymentCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const status = searchParams.get('status');
  const ref = searchParams.get('ref');
  const isSuccess = status === 'success';
  const [countdown, setCountdown] = useState(4);

  useEffect(() => {
    if (!isSuccess) return;
    const interval = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          navigate('/subscriptions/my');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isSuccess, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--bg)' }}>
      <MeshBackground />
      <div className="w-full max-w-sm glass-card p-10 scale-in text-center">
        {isSuccess ? (
          <>
            <div
              className="w-24 h-24 rounded-3xl flex items-center justify-center mx-auto mb-6"
              style={{
                background: 'rgba(74,222,128,0.1)',
                border: '1px solid rgba(74,222,128,0.25)',
                animation: 'pulse 2s ease-in-out infinite',
              }}
            >
              <CheckCircle2 size={48} className="text-[#4ade80]" />
            </div>
            <h1 className="text-2xl font-black text-white mb-2">Paiement confirmé !</h1>
            {ref && (
              <p className="text-xs text-white/30 mb-4 font-mono">Réf: {ref}</p>
            )}
            <p className="text-sm text-white/50 mb-6">
              Votre abonnement a été activé. Vous allez être redirigé dans {countdown}s…
            </p>
            <button
              className="btn-primary w-full py-3 text-sm font-bold"
              onClick={() => navigate('/subscriptions/my')}
            >
              Voir mon abonnement
            </button>
          </>
        ) : (
          <>
            <div
              className="w-24 h-24 rounded-3xl flex items-center justify-center mx-auto mb-6"
              style={{
                background: 'rgba(248,113,113,0.1)',
                border: '1px solid rgba(248,113,113,0.25)',
              }}
            >
              <XCircle size={48} className="text-[#f87171]" />
            </div>
            <h1 className="text-2xl font-black text-white mb-2">Paiement échoué</h1>
            <p className="text-sm text-white/50 mb-6">
              Une erreur est survenue lors du paiement. Veuillez réessayer.
            </p>
            <div className="flex flex-col gap-3">
              <button
                className="btn-primary w-full py-3 text-sm font-bold"
                onClick={() => navigate(-1)}
              >
                Réessayer
              </button>
              <button
                className="btn-secondary w-full py-3 text-sm font-bold"
                onClick={() => navigate('/subscriptions/my')}
              >
                Retour
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
