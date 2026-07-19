import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import jsQR from 'jsqr';
import { X, ScanLine, AlertTriangle } from 'lucide-react';

interface Props {
  onClose: () => void;
}

type Status = 'starting' | 'scanning' | 'denied' | 'unsupported' | 'error';

/** Le QR imprimé à l'accueil de la salle encode l'URL complète `${origin}/join/{qrCodeToken}`
    (cf. CheckinPage) — on n'accepte que ce format pour éviter de suivre un QR arbitraire scanné. */
function extractJoinPath(decoded: string): string | null {
  try {
    const url = new URL(decoded, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    if (!/^\/join\/[^/]+$/.test(url.pathname)) return null;
    return url.pathname;
  } catch {
    return null;
  }
}

export default function QrScannerModal({ onClose }: Props) {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const [status, setStatus] = useState<Status>('starting');
  const [flash, setFlash] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('unsupported');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStatus('scanning');
        tick();
      } catch {
        if (!cancelled) setStatus('denied');
      }
    }

    function tick() {
      const video = videoRef.current;
      if (!video || video.readyState !== video.HAVE_ENOUGH_DATA) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) { rafRef.current = requestAnimationFrame(tick); return; }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
      // 'attemptBoth' est nécessaire ici : le QR de la salle est généré en clair sur fond sombre
      // (couleurs de la marque), pas en noir sur blanc — 'dontInvert' seul ne le détectait jamais.
      const result = jsQR(frame.data, frame.width, frame.height, { inversionAttempts: 'attemptBoth' });

      if (result?.data) {
        const path = extractJoinPath(result.data);
        if (path) {
          stopCamera();
          onClose();
          navigate(path);
          return;
        }
        setFlash('QR code non reconnu — visez le QR de la salle');
        window.setTimeout(() => setFlash(''), 1800);
      }
      rafRef.current = requestAnimationFrame(tick);
    }

    function stopCamera() {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }

    start();
    return () => { cancelled = true; stopCamera(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col" style={{ background: '#000' }}>
      <video ref={videoRef} playsInline muted className="absolute inset-0 w-full h-full object-cover" />

      {/* Voile + viseur */}
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.35)' }} />
      {status === 'scanning' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div
            className="w-64 h-64 rounded-3xl scale-in"
            style={{ border: '3px solid rgba(34,211,238,0.8)', boxShadow: '0 0 0 2000px rgba(0,0,0,0.35)' }}
          />
        </div>
      )}

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-6">
        <div className="flex items-center gap-2 text-white font-bold">
          <ScanLine size={18} className="text-[#22d3ee]" /> Scanner le QR de la salle
        </div>
        <button
          onClick={() => { streamRef.current?.getTracks().forEach(t => t.stop()); onClose(); }}
          className="w-9 h-9 rounded-full flex items-center justify-center text-white bg-white/10 hover:bg-white/20 transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      {/* États */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-8 text-center gap-3">
        {status === 'starting' && (
          <p className="text-sm text-white/70">Activation de la caméra…</p>
        )}
        {status === 'scanning' && flash && (
          <p className="text-sm font-semibold text-[#fbbf24] bg-black/50 px-4 py-2 rounded-xl scale-in">{flash}</p>
        )}
        {status === 'denied' && (
          <>
            <AlertTriangle size={32} className="text-[#f87171]" />
            <p className="text-sm font-bold text-white">Accès à la caméra refusé</p>
            <p className="text-xs text-white/60">
              Autorisez la caméra dans les réglages de votre navigateur pour scanner un QR code,
              ou présentez plutôt le QR de la salle à l'accueil pour qu'on vous badge.
            </p>
          </>
        )}
        {status === 'unsupported' && (
          <>
            <AlertTriangle size={32} className="text-[#f87171]" />
            <p className="text-sm font-bold text-white">Scanner non disponible sur cet appareil</p>
            <p className="text-xs text-white/60">
              Utilisez l'appareil photo de votre téléphone pour scanner le QR affiché à la salle.
            </p>
          </>
        )}
      </div>

      <p className="relative z-10 pb-8 text-center text-xs text-white/40">
        Visez le QR code affiché à l'entrée de la salle
      </p>
    </div>,
    document.body
  );
}
