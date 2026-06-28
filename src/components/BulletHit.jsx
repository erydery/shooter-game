import { Instance, Instances } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, MathUtils, Vector3 } from "three";

const bulletHitColor = new Color("red");
bulletHitColor.multiplyScalar(12);

// Vecteur réutilisable hors du useFrame → zéro allocation par frame
const _lerpTarget = new Vector3();

const AnimatedBox = ({ target, speed }) => {
  const ref = useRef();

  useFrame((_, delta) => {
    if (!ref.current) return;

    // Rétrécissement progressif jusqu'à 0
    if (ref.current.scale.x > 0) {
      const next = Math.max(0, ref.current.scale.x - speed * delta);
      ref.current.scale.setScalar(next);
    }

    // Déplacement vers la cible aléatoire
    _lerpTarget.copy(target);
    ref.current.position.lerp(_lerpTarget, speed * 0.1);
  });

  // scale initial = 0.1, position = centre du groupe (position de l'impact)
  return <Instance ref={ref} scale={0.1} position={[0, 0, 0]} />;
};

export const BulletHit = ({ nb = 30, position, onEnded }) => {
  // ── FIX : on stocke onEnded dans une ref pour éviter la closure stale ──
  // Sans ça, le setTimeout capture l'ancienne version de onEnded au montage
  // et l'appel ne nettoie pas le bon hit dans hits[].
  const onEndedRef = useRef(onEnded);
  useEffect(() => { onEndedRef.current = onEnded; }, [onEnded]);

  const boxes = useMemo(
    () =>
      Array.from({ length: nb }, () => ({
        target: new Vector3(
          MathUtils.randFloat(-0.8, 0.8),
          MathUtils.randFloat(-0.8, 0.8),
          MathUtils.randFloat(-0.8, 0.8)
        ),
        speed: MathUtils.randFloat(0.3, 0.8),
      })),
    [] // nb ne change pas, pas besoin de le mettre en dep
  );

  useEffect(() => {
    const timeout = setTimeout(() => {
      // Appel via ref → toujours la version fraîche de onEnded
      onEndedRef.current?.();
    }, 600);

    return () => clearTimeout(timeout);
  }, []); // [] correct ici car on passe par la ref

  return (
    <group position={[position.x, position.y, position.z]}>
      <Instances limit={nb}>
        <boxGeometry args={[0.08, 0.08, 0.08]} />
        <meshStandardMaterial toneMapped={false} color={bulletHitColor} />
        {boxes.map((box, i) => (
          <AnimatedBox key={i} target={box.target} speed={box.speed} />
        ))}
      </Instances>
    </group>
  );
};
