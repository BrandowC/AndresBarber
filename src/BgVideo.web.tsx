import React, { useEffect, useRef, useState } from 'react';

const fill: React.CSSProperties = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' };

/**
 * Video de fondo de la bienvenida en la web, con su calidad original.
 * - La foto se ve de inmediato; el video solo se muestra cuando ya está corriendo (nunca se ve el botón ▶).
 * - Si el iPhone bloquea el video (ahorro de batería), Safari reproduce el mismo archivo dentro de una
 *   imagen: se mueve solo, igual de nítido. Si el navegador no lo admite, queda la foto.
 */
export default function BgVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true; // requisito para que arranque solo
    const play = () => {
      v.play().catch((e: { name?: string }) => {
        if (e?.name === 'NotAllowedError') setBlocked(true);
      });
    };
    play();
    document.addEventListener('touchstart', play, { passive: true });
    document.addEventListener('visibilitychange', play);
    return () => {
      document.removeEventListener('touchstart', play);
      document.removeEventListener('visibilitychange', play);
    };
  }, []);

  return (
    <>
      <img src="/media/welcome-hd.jpg" alt="" style={fill} />
      {blocked && !playing && <img src="/media/welcome-hd.mp4" alt="" onError={() => setBlocked(false)} style={fill} />}
      <video
        ref={ref}
        src="/media/welcome-hd.mp4"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        onPlaying={() => setPlaying(true)}
        style={{ ...fill, opacity: playing ? 1 : 0 }}
      />
    </>
  );
}
