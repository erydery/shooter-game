import { Canvas } from "@react-three/fiber";
import { Environment, KeyboardControls } from "@react-three/drei";
import { Physics, RigidBody } from "@react-three/rapier";
import { Suspense, useState, useRef, useCallback, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Map } from "./components/Map";
import { CharacterSoldier } from "./components/CharacterSoldier";
import { usePlayerMovement } from "./hooks/usePlayerMovement";
import { Bullet } from "./components/Bullet";
import { BulletHit } from "./components/BulletHit";
import { Crosshair } from "./components/Crosshair";
import { WEAPON_OFFSET } from "./components/Bullet";

const keyboardMap = [
  { name: "forward",  keys: ["ArrowUp",    "KeyW", "KeyZ"] },
  { name: "backward", keys: ["ArrowDown",  "KeyS"] },
  { name: "left",     keys: ["ArrowLeft",  "KeyA", "KeyQ"] },
  { name: "right",    keys: ["ArrowRight", "KeyD"] },
  { name: "fire",     keys: ["Space"] },
];

const _camPos    = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _aimPoint  = new THREE.Vector3();
const _aimDir    = new THREE.Vector3();
const _aimOrigin = new THREE.Vector3();

function Player({ currentAnimation, currentWeapon, setCurrentAnimation, onFire, crosshairPosRef }) {
  const rbRef = useRef();

  const { cameraAngles } = usePlayerMovement(
    rbRef,
    currentAnimation,
    setCurrentAnimation,
    onFire
  );

  useFrame((state) => {
    if (!rbRef.current || !cameraAngles.current) return;

    const p = rbRef.current.translation();
    const { theta, phi } = cameraAngles.current;
    const dist = 8;

    // Position caméra
    _camPos.set(
      p.x + dist * Math.sin(theta) * Math.cos(phi),
      p.y + dist * Math.sin(phi) + 1.5,
      p.z + dist * Math.cos(theta) * Math.cos(phi)
    );
    state.camera.position.lerp(_camPos, 0.12);
    _camLookAt.set(p.x, p.y + 1.5, p.z);
    state.camera.lookAt(_camLookAt);

    // Crosshair : projeter le point visé exactement dans la direction du tir
    // fireAngle = theta + PI = direction devant le joueur
    const fireAngle = theta + Math.PI;
    const sinA = Math.sin(fireAngle);
    const cosA = Math.cos(fireAngle);

    // Origine = position du canon (joueur + WEAPON_OFFSET tourné)
    _aimOrigin.set(
      p.x + WEAPON_OFFSET.x * cosA - WEAPON_OFFSET.z * sinA,
      p.y + WEAPON_OFFSET.y,
      p.z + WEAPON_OFFSET.x * sinA + WEAPON_OFFSET.z * cosA
    );

    // Direction horizontale du tir
    _aimDir.set(sinA, 0, cosA);

    // Point 100u devant → projection écran
    _aimPoint.copy(_aimOrigin).addScaledVector(_aimDir, 100);
    _aimPoint.project(state.camera);

    crosshairPosRef.current = {
      x: ( _aimPoint.x + 1) / 2 * state.size.width,
      y: (-_aimPoint.y + 1) / 2 * state.size.height,
    };
  });

  return (
    <RigidBody ref={rbRef} position={[0, 4, 0]} colliders="cuboid" lockRotations>
      <CharacterSoldier
        animation={currentAnimation}
        weapon={currentWeapon}
        color="crimson"
      />
    </RigidBody>
  );
}

function App() {
  const [currentAnimation, setCurrentAnimation] = useState("Idle");
  const [currentWeapon,    setCurrentWeapon]    = useState("AK");
  const [bullets, setBullets] = useState([]);
  const [hits,    setHits]    = useState([]);
  const [isShooting, setIsShooting] = useState(false);
  const [isLocked,   setIsLocked]   = useState(false);
  const shootTimer = useRef(null);

  const crosshairPosRef = useRef({
    x: window.innerWidth  / 2,
    y: window.innerHeight / 2,
  });

  // Écoute du pointer lock pour afficher/cacher l'overlay
  useEffect(() => {
    const onChange = () => {
      setIsLocked(!!document.pointerLockElement);
    };
    document.addEventListener("pointerlockchange", onChange);
    return () => document.removeEventListener("pointerlockchange", onChange);
  }, []);

  const onFire = useCallback((bullet) => {
    setBullets((prev) => [...prev, bullet]);
    setIsShooting(true);
    clearTimeout(shootTimer.current);
    shootTimer.current = setTimeout(() => setIsShooting(false), 150);
  }, []);

  const onHit = useCallback((bulletId, position) => {
    setBullets((prev) => prev.filter((b) => b.id !== bulletId));
    if (position !== null) {
      setHits((prev) => [...prev, { id: bulletId, position }]);
    }
  }, []);

  const onHitEnded = useCallback((hitId) => {
    setHits((prev) => prev.filter((h) => h.id !== hitId));
  }, []);

  const animationsList = [
    "Idle","Idle_Shoot","Walk","Walk_Shoot","Run",
    "Run_Gun","Run_Shoot","Duck","Jump","Jump_Idle",
    "Jump_Land","Punch","Wave","HitReact","No","Yes","Death",
  ];
  const weaponsList = [
    "AK","GrenadeLauncher","Knife_1","Knife_2","Pistol",
    "Revolver","Revolver_Small","RocketLauncher","ShortCannon",
    "SMG","Shotgun","Shovel","Sniper","Sniper_2",
  ];

  return (
    <KeyboardControls map={keyboardMap}>
      <div style={{ width:"100vw", height:"100vh", overflow:"hidden", margin:0, padding:0, position:"relative" }}>

        {/* Overlay "Cliquez pour jouer" — visible quand pointer lock inactif */}
        {!isLocked && (
          <div style={{
            position: "absolute", inset: 0, zIndex: 30,
            display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center",
            background: "rgba(0,0,0,0.55)",
            color: "white", fontFamily: "sans-serif",
            pointerEvents: "none",
          }}>
            <div style={{ fontSize: "28px", fontWeight: "bold", marginBottom: "12px" }}>
              🎮 Cliquez pour jouer
            </div>
            <div style={{ fontSize: "14px", color: "#ccc", textAlign: "center", lineHeight: "1.8" }}>
              Souris : viser · Clic gauche / Espace : tirer<br />
              ZQSD / Flèches : se déplacer · Échap : pause
            </div>
          </div>
        )}

        {/* UI contrôles (visible hors jeu) */}
        {!isLocked && (
          <div style={{ position:"absolute", top:20, left:20, zIndex:10, display:"flex", flexDirection:"column", gap:"12px", background:"rgba(36,36,43,0.85)", padding:"15px", borderRadius:"8px", color:"white", fontFamily:"sans-serif", boxShadow:"0 4px 6px rgba(0,0,0,0.3)" }}>
            <div>
              <label style={{ marginRight:"10px", display:"inline-block", width:"80px" }}>Animation:</label>
              <select value={currentAnimation} onChange={(e) => setCurrentAnimation(e.target.value)} style={{ padding:"6px", borderRadius:"4px", background:"#32323c", color:"white", border:"1px solid #555" }}>
                {animationsList.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label style={{ marginRight:"10px", display:"inline-block", width:"80px" }}>Arme:</label>
              <select value={currentWeapon} onChange={(e) => setCurrentWeapon(e.target.value)} style={{ padding:"6px", borderRadius:"4px", background:"#32323c", color:"white", border:"1px solid #555" }}>
                {weaponsList.map((w) => <option key={w} value={w}>{w}</option>)}
              </select>
            </div>
          </div>
        )}

        {/* Crosshair — visible seulement en jeu */}
        {isLocked && (
          <Crosshair positionRef={crosshairPosRef} isShooting={isShooting} />
        )}

        <Canvas shadows camera={{ position:[0,12,16], fov:40, near:0.1 }} dpr={[1,1.5]}>
          <color attach="background" args={["#24242b"]} />
          <ambientLight intensity={0.4} />
          <directionalLight position={[15,25,15]} intensity={1.5} castShadow />
          <Environment preset="sunset" />

          <Suspense fallback={null}>
            <Physics>
              <Player
                currentAnimation={currentAnimation}
                currentWeapon={currentWeapon}
                setCurrentAnimation={setCurrentAnimation}
                onFire={onFire}
                crosshairPosRef={crosshairPosRef}
              />
              <Map />

              {bullets.map((bullet) => (
                <Bullet
                  key={bullet.id}
                  {...bullet}
                  onHit={(pos) => onHit(bullet.id, pos)}
                />
              ))}
            </Physics>

            {hits.map((hit) => (
              <BulletHit
                key={hit.id}
                position={hit.position}
                onEnded={() => onHitEnded(hit.id)}
              />
            ))}
          </Suspense>
        </Canvas>
      </div>
    </KeyboardControls>
  );
}

export default App;