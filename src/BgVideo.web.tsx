import React, { useEffect, useRef } from 'react';

const fill: React.CSSProperties = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' };

/**
 * Video de fondo en la web: etiqueta <video> directa (arranca en iPhone y Android).
 * La foto (poster) se ve de inmediato mientras el video carga.
 * El ancho y alto al 100% evitan que el video desborde y el navegador encoja la página.
 */
export default function BgVideo() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true; // requisito para que arranque solo
    const play = () => {
      v.play().catch(() => {});
    };
    play();
    // Con ahorro de batería el celular bloquea el arranque: se intenta al primer toque o al volver.
    document.addEventListener('touchstart', play, { passive: true });
    document.addEventListener('visibilitychange', play);
    return () => {
      document.removeEventListener('touchstart', play);
      document.removeEventListener('visibilitychange', play);
    };
  }, []);

  return <video ref={ref} src="/media/welcome.mp4" poster="/media/welcome.jpg" autoPlay muted loop playsInline preload="auto" style={fill} />;
}
