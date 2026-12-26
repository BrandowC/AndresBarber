import React, { useEffect, useRef, useState } from 'react';

const fill: React.CSSProperties = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' };

/**
 * Fondo animado de la bienvenida en la web.
 * - La foto se ve de inmediato; el video solo se muestra cuando ya está corriendo (nunca se ve el botón ▶).
 * - Si el celular bloquea el video (ahorro de batería del iPhone), se usa la versión animada en imagen,
 *   que sí se mueve sola.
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
      <img src={blocked ? '/media/welcome-anim.webp' : '/media/welcome.jpg'} alt="" style={fill} />
      <video
        ref={ref}
        src="/media/welcome.mp4"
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
