import { RigidBody, vec3 } from "@react-three/rapier";
import { useEffect, useRef } from "react";
import { MeshBasicMaterial } from "three";

const BULLET_SPEED = 20;
const BULLET_TTL   = 2000; // ms — suppression auto si rien touché

// Offset du canon — le groupe parent a déjà rotation-y={angle}
// donc cet offset suit automatiquement la direction du tir
export const WEAPON_OFFSET = {
  x: 0,    // centré → balle alignée avec le crosshair
  y: 1.5,  // hauteur poitrine
  z: 0.8,  // légèrement devant le joueur
};

const bulletMaterial = new MeshBasicMaterial({
  color: "hotpink",
  toneMapped: false,
});
bulletMaterial.color.multiplyScalar(42);

export const Bullet = ({ id, player, angle, position, onHit }) => {
  const rigidbody = useRef();
  const hasHit    = useRef(false);

  useEffect(() => {
    if (!rigidbody.current) return;

    rigidbody.current.setLinvel(
      {
        x: Math.sin(angle) * BULLET_SPEED,
        y: 0,
        z: Math.cos(angle) * BULLET_SPEED,
      },
      true
    );

    // TTL : si la balle ne touche rien, on la supprime proprement
    const ttl = setTimeout(() => {
      if (!hasHit.current) {
        hasHit.current = true;
        onHit(null); // null = pas d'effet d'impact
      }
    }, BULLET_TTL);

    return () => clearTimeout(ttl);
  }, []);

  const handleHit = (hitPosition) => {
    if (hasHit.current) return; // garde-fou double déclenchement
    hasHit.current = true;
    rigidbody.current?.setEnabled(false);
    onHit(hitPosition);
  };

  return (
    <group position={[position.x, position.y, position.z]} rotation-y={angle}>
      <group
        position-x={WEAPON_OFFSET.x}
        position-y={WEAPON_OFFSET.y}
        position-z={WEAPON_OFFSET.z}
      >
        <RigidBody
          ref={rigidbody}
          gravityScale={0}
          sensor
          onIntersectionEnter={(e) => {
            if (e.other.rigidBody?.userData?.type !== "bullet") {
              handleHit(vec3(rigidbody.current.translation()));
            }
          }}
          userData={{ type: "bullet", player, damage: 10 }}
        >
          <mesh position-z={0.25} material={bulletMaterial} castShadow>
            <boxGeometry args={[0.05, 0.05, 0.5]} />
          </mesh>
        </RigidBody>
      </group>
    </group>
  );
};