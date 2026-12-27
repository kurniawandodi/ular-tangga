import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CharacterAvatar } from '../types/game';
import { buildCharacter3D, CharacterRig } from '../three/characterBuilder';

interface AvatarPreview3DProps {
  avatar: CharacterAvatar;
  badgeColor?: string;
}

export function AvatarPreview3D({ avatar, badgeColor = '#ea580c' }: AvatarPreview3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<{ scene: THREE.Scene; rig: CharacterRig | null } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 280;
    const height = container.clientHeight || 300;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b271e);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
    camera.position.set(0, 1.35, 3.15);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xd9f0e2, 0x3b2c1a, 1.0);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffeed4, 2.0);
    key.position.set(3, 5, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x7cc4b0, 0.85);
    rim.position.set(-3, 2.5, -3);
    scene.add(rim);

    // Carved pedestal turntable base
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.78, 0.18, 28),
      new THREE.MeshStandardMaterial({ color: 0x3d382e, roughness: 0.72, metalness: 0.12 })
    );
    ped.position.y = -0.09;
    scene.add(ped);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.target.set(0, 0.72, 0);
    controls.autoRotate = true;
    controls.autoRotateSpeed = 2.0;
    controls.update();

    rigRef.current = { scene, rig: null };

    let rafId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const curRig = rigRef.current?.rig;
      if (curRig) {
        curRig.bodyGroup.position.y = Math.sin(t * 2.4) * 0.02;
        curRig.leftArm.rotation.x = Math.sin(t * 1.8) * 0.08;
        curRig.rightArm.rotation.x = -Math.sin(t * 1.8) * 0.08;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth || 280;
      const h = container.clientHeight || 300;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      if (rigRef.current?.rig) rigRef.current.rig.dispose();
      env.dispose();
      renderer.dispose();
      rigRef.current = null;
    };
  }, []);

  useEffect(() => {
    const holder = rigRef.current;
    if (!holder) return;
    if (holder.rig) {
      holder.scene.remove(holder.rig.root);
      holder.rig.dispose();
    }
    const nextRig = buildCharacter3D(avatar, badgeColor);
    holder.scene.add(nextRig.root);
    holder.rig = nextRig;
  }, [avatar, badgeColor]);

  return (
    <div
      ref={mountRef}
      className="w-full h-full rounded-xl overflow-hidden cursor-grab active:cursor-grabbing"
      aria-label="Pratinjau karakter 3D"
    />
  );
}
