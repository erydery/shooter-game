import { useEffect, useRef } from "react";

// Le crosshair reçoit une ref vers un objet {x, y} mis à jour à chaque frame
// On utilise une ref (pas un state) pour éviter 60 re-renders par seconde
export function Crosshair({ positionRef, isShooting = false }) {
  const containerRef = useRef();

  useEffect(() => {
    let animFrameId;

    const update = () => {
      if (containerRef.current && positionRef?.current) {
        const { x, y } = positionRef.current;
        containerRef.current.style.left = `${x}px`;
        containerRef.current.style.top  = `${y}px`;
      }
      animFrameId = requestAnimationFrame(update);
    };

    animFrameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animFrameId);
  }, [positionRef]);

  const SIZE  = 18;
  const WIDTH = 2;
  const COLOR = "rgba(255, 255, 255, 0.92)";
  const SHADOW = "0 0 4px rgba(0,0,0,0.9)";
  // Les branches s'écartent au tir
  const GAP = isShooting ? 11 : 6;

  const branch = {
    position: "absolute",
    background: COLOR,
    boxShadow: SHADOW,
    borderRadius: "1px",
    transition: "all 0.07s ease-out",
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: "absolute",
        // Position initiale au centre — sera mise à jour par rAF
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        pointerEvents: "none",
        zIndex: 20,
      }}
    >
      {/* Haut */}
      <div style={{ ...branch, width: WIDTH, height: SIZE,
        top: -(SIZE + GAP), left: -WIDTH / 2 }} />
      {/* Bas */}
      <div style={{ ...branch, width: WIDTH, height: SIZE,
        top: GAP, left: -WIDTH / 2 }} />
      {/* Gauche */}
      <div style={{ ...branch, width: SIZE, height: WIDTH,
        top: -WIDTH / 2, left: -(SIZE + GAP) }} />
      {/* Droite */}
      <div style={{ ...branch, width: SIZE, height: WIDTH,
        top: -WIDTH / 2, left: GAP }} />
      {/* Point central */}
      <div style={{
        position: "absolute",
        width: WIDTH, height: WIDTH,
        background: COLOR,
        borderRadius: "50%",
        top: -WIDTH / 2, left: -WIDTH / 2,
        boxShadow: SHADOW,
      }} />
    </div>
  );
}