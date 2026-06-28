import { useRef, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";

const FIRE_COOLDOWN   = 200;
const SPEED           = 5;
const SPEED_SMOOTHING = 0.18;
const ROT_SMOOTHING   = 0.20;

const _inputDir  = new THREE.Vector3();
const _targetVel = new THREE.Vector3();
const _upAxis    = new THREE.Vector3(0, 1, 0);
const _quat      = new THREE.Quaternion();

export function usePlayerMovement(rbRef, currentAnimation, setCurrentAnimation, onFire) {
  const [, getKeys] = useKeyboardControls();

  const currentVelocity  = useRef(new THREE.Vector3());
  const currentRotationY = useRef(0);
  const cameraAngles     = useRef({ theta: 0, phi: Math.PI / 4 });

  const lastFireTime   = useRef(0);
  const isMouseDown    = useRef(false);
  const wasFireKeyDown = useRef(false);
  const isLocked       = useRef(false);

  useEffect(() => {
    const canvas = document.querySelector("canvas");
    if (!canvas) return;

    // Clic sur le canvas → capture la souris
    const onCanvasClick = () => {
      if (!isLocked.current) {
        canvas.requestPointerLock();
      }
    };

    const onPointerLockChange = () => {
      isLocked.current = document.pointerLockElement === canvas;
    };

    const onMove = (e) => {
      if (!isLocked.current) return;
      cameraAngles.current.theta -= e.movementX * 0.005;
      cameraAngles.current.phi = Math.max(
        0.1,
        Math.min(Math.PI / 2.1, cameraAngles.current.phi + e.movementY * 0.005)
      );
    };

    // Clic gauche = tir (quand pointer lock actif)
    const onDown = (e) => {
      if (e.button === 0 && isLocked.current) isMouseDown.current = true;
    };
    const onUp = (e) => {
      if (e.button === 0) isMouseDown.current = false;
    };

    canvas.addEventListener("click",         onCanvasClick);
    document.addEventListener("pointerlockchange", onPointerLockChange);
    window.addEventListener("mousemove",     onMove);
    window.addEventListener("mousedown",     onDown);
    window.addEventListener("mouseup",       onUp);

    return () => {
      canvas.removeEventListener("click",         onCanvasClick);
      document.removeEventListener("pointerlockchange", onPointerLockChange);
      window.removeEventListener("mousemove",     onMove);
      window.removeEventListener("mousedown",     onDown);
      window.removeEventListener("mouseup",       onUp);
    };
  }, []);

  const readGamepad = () => {
    const gp = navigator.getGamepads?.()[0];
    if (!gp) return { moveX: 0, moveZ: 0, camX: 0, camY: 0, fire: false };
    const dz = 0.15;
    const d  = (v) => (Math.abs(v) < dz ? 0 : v);
    return {
      moveX: d(gp.axes[0]),
      moveZ: d(gp.axes[1]),
      camX:  d(gp.axes[2]),
      camY:  d(gp.axes[3]),
      fire:  gp.buttons[7]?.pressed ?? false,
    };
  };

  const tryFire = (playerPos) => {
    const now = Date.now();
    if (now - lastFireTime.current < FIRE_COOLDOWN) return;
    lastFireTime.current = now;

    const fireAngle = cameraAngles.current.theta + Math.PI;

    onFire({
      id:       now,
      angle:    fireAngle,
      position: { x: playerPos.x, y: playerPos.y, z: playerPos.z },
      player:   "localPlayer",
    });
  };

  useFrame(() => {
    if (!rbRef.current) return;

    const p  = rbRef.current.translation();
    const gp = readGamepad();

    // 1. Rotation caméra stick droit manette
    if (gp.camX !== 0 || gp.camY !== 0) {
      cameraAngles.current.theta -= gp.camX * 0.04;
      cameraAngles.current.phi = Math.max(
        0.1,
        Math.min(Math.PI / 2.1, cameraAngles.current.phi + gp.camY * 0.03)
      );
    }

    // 2. Tir
    const keys = getKeys();
    if (keys.fire && !wasFireKeyDown.current) tryFire(p);
    wasFireKeyDown.current = keys.fire;
    if (isMouseDown.current || gp.fire) tryFire(p);

    // 3. Déplacement
    _inputDir.set(0, 0, 0);
    if (keys.forward)  _inputDir.z -= 1;
    if (keys.backward) _inputDir.z += 1;
    if (keys.left)     _inputDir.x -= 1;
    if (keys.right)    _inputDir.x += 1;
    if (gp.moveX !== 0 || gp.moveZ !== 0) _inputDir.set(gp.moveX, 0, gp.moveZ);

    _targetVel.set(0, 0, 0);

    if (_inputDir.lengthSq() > 0) {
      _inputDir.normalize();
      _inputDir.applyAxisAngle(_upAxis, cameraAngles.current.theta);

      _targetVel.x = _inputDir.x * SPEED;
      _targetVel.z = _inputDir.z * SPEED;

      const shooting = lastFireTime.current > Date.now() - 300;
      if (shooting) {
        if (currentAnimation !== "Run_Shoot" && currentAnimation !== "Walk_Shoot")
          setCurrentAnimation("Run_Shoot");
      } else if (currentAnimation !== "Walk") {
        setCurrentAnimation("Walk");
      }

      const targetAngle = Math.atan2(_inputDir.x, _inputDir.z);
      let diff = targetAngle - currentRotationY.current;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      currentRotationY.current += diff * ROT_SMOOTHING;

      _quat.setFromAxisAngle(_upAxis, currentRotationY.current);
      rbRef.current.setRotation(_quat, true);

    } else {
      const shooting = lastFireTime.current > Date.now() - 300;
      if (shooting) {
        if (currentAnimation !== "Idle_Shoot") setCurrentAnimation("Idle_Shoot");
      } else if (
        currentAnimation === "Walk"      ||
        currentAnimation === "Run_Shoot" ||
        currentAnimation === "Idle_Shoot"
      ) {
        setCurrentAnimation("Idle");
      }
    }

    // 4. Physique
    const physVel = rbRef.current.linvel();
    currentVelocity.current.x = THREE.MathUtils.lerp(
      currentVelocity.current.x, _targetVel.x, SPEED_SMOOTHING
    );
    currentVelocity.current.z = THREE.MathUtils.lerp(
      currentVelocity.current.z, _targetVel.z, SPEED_SMOOTHING
    );

    rbRef.current.setLinvel(
      { x: currentVelocity.current.x, y: physVel.y, z: currentVelocity.current.z },
      true
    );
  });

  return { cameraAngles };
}