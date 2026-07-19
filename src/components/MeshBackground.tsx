export default function MeshBackground() {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Orbe 1 — cyan top-right */}
      <div
        className="animate-drift-a"
        style={{
          position: 'absolute',
          top: '-20%',
          right: '-10%',
          width: 'clamp(500px, 45vw, 950px)',
          height: 'clamp(500px, 45vw, 950px)',
          background: 'radial-gradient(circle, rgba(34,211,238,0.32) 0%, rgba(34,211,238,0.16) 40%, transparent 72%)',
          filter: 'blur(90px)',
        }}
      />
      {/* Orbe 2 — violet bottom-left */}
      <div
        className="animate-drift-b"
        style={{
          position: 'absolute',
          bottom: '-20%',
          left: '-10%',
          width: 'clamp(450px, 40vw, 850px)',
          height: 'clamp(450px, 40vw, 850px)',
          background: 'radial-gradient(circle, rgba(167,139,250,0.28) 0%, rgba(167,139,250,0.14) 40%, transparent 72%)',
          filter: 'blur(90px)',
        }}
      />
      {/* Orbe 3 — rose center */}
      <div
        className="animate-drift-pulse"
        style={{
          position: 'absolute',
          top: '40%',
          left: '40%',
          width: 'clamp(300px, 30vw, 600px)',
          height: 'clamp(300px, 30vw, 600px)',
          background: 'radial-gradient(circle, rgba(244,114,182,0.16) 0%, transparent 72%)',
          filter: 'blur(70px)',
        }}
      />
    </div>
  );
}
