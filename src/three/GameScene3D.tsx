import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../lib/audio';
import {
  DEFAULT_BOARD_THEME_ID,
  getBoardTheme,
  getStandingSlotOffset,
  squareToWorld,
} from '../lib/boardConfig';
import { BoardThemeId, CameraPreset, LastMoveEvent, PlayerState } from '../types/game';
import { buildCharacter3D, CharacterRig } from './characterBuilder';
import { buildSnake3D, Snake3DInstance } from './snakeBuilder';
import { buildJungleBoardWorld, WorldRefs } from './worldBuilder';

export interface GameSceneHandle {
  playMoveSequence: (move: LastMoveEvent) => Promise<void>;
  animateDiceRoll: (value: number) => Promise<void>;
  setCameraPreset: (preset: CameraPreset) => void;
  focusPlayer: (uid: string) => void;
  syncPlayersImmediate: (players: PlayerState[]) => void;
}

interface GameSceneProps {
  players: PlayerState[];
  activePlayerUid: string | null;
  cameraPreset: CameraPreset;
  boardThemeId?: BoardThemeId;
  onStatusBanner?: (text: string | null, tone?: 'neutral' | 'danger' | 'success') => void;
}

interface ParticleBurst {
  points: THREE.Points;
  velocities: THREE.Vector3[];
  age: number;
  maxAge: number;
}

// Target Euler rotations so face value lands cleanly on +Y
const DICE_ROTATIONS: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  2: [-Math.PI / 2, 0, 0],
  3: [0, 0, Math.PI / 2],
  4: [0, 0, -Math.PI / 2],
  5: [Math.PI / 2, 0, 0],
  6: [Math.PI, 0, 0],
};

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  classic: { pos: [0, 15.5, 19.5], target: [0, 0, 0.5] },
  low: { pos: [-9.5, 7.2, 16.5], target: [0, 1.0, 0] },
  top: { pos: [0, 26.5, 4.8], target: [0, 0, 0] },
  dramatic: { pos: [14.5, 10.5, 15.0], target: [0, 0.5, -0.5] },
};

const _vecA = new THREE.Vector3();

/**
 * Computes camera position, target, FOV, max zoom distance, and fog multiplier
 * so the full 10x10 board (plus wooden frame & corner lanterns) never clips
 * horizontally on narrow portrait phones or square tablets.
 */
function getAdaptiveCameraConfig(preset: CameraPreset, aspect: number) {
  const safeAspect = Math.max(0.32, aspect);
  const base = CAMERA_PRESETS[preset];
  const target = new THREE.Vector3(...base.target);
  const basePos = new THREE.Vector3(...base.pos);
  const dir = basePos.clone().sub(target);
  const baseDist = dir.length();
  dir.normalize();

  // Gently widen vertical FOV on narrow portrait viewports to avoid overly distant look
  const fov = safeAspect < 1 ? THREE.MathUtils.clamp(42 + (1 - safeAspect) * 14, 42, 52) : 42;
  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const tanHalfH = tanHalfV * safeAspect;

  // Board is 16x16 units; wooden frame & corner lanterns extend to ~9.4 half-width
  const boardHalfWidth = preset === 'dramatic' || preset === 'low' ? 10.6 : 10.1;

  // On portrait phones, gently elevate classic/dramatic presets so front row foreshortening shrinks
  if (safeAspect < 0.85 && preset !== 'top') {
    dir.y = THREE.MathUtils.lerp(dir.y, Math.max(dir.y, 0.82), THREE.MathUtils.clamp((0.85 - safeAspect) / 0.4, 0, 1));
    dir.normalize();
  }

  // Distance needed horizontally so the closest front edge fits cleanly inside the viewport
  const frontDepthMargin = preset === 'top' ? 1.5 : 4.2 * (1 - dir.y * 0.45);
  const requiredHorizDist = boardHalfWidth / tanHalfH + frontDepthMargin;

  // Distance needed vertically so the board clears top/bottom UI bars nicely
  const verticalSpan = preset === 'top' ? 10.2 : 7.8;
  const requiredVertDist = verticalSpan / tanHalfV + 2.0;

  const finalDist = Math.max(baseDist, requiredHorizDist, requiredVertDist);
  const pos = target.clone().addScaledVector(dir, finalDist);

  // Allow users to zoom out further on narrow screens and keep fog crisp at longer camera distances
  const maxDist = Math.max(42, finalDist * 1.38);
  const fogScale = Math.min(1, Math.max(0.42, 26 / finalDist));

  return { pos, target, fov, maxDist, fogScale };
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function waitMs(ms: number): Promise<void> {
  return new Promise((res) => window.setTimeout(res, ms));
}

export const GameScene3D = forwardRef<GameSceneHandle, GameSceneProps>(
  ({ players, activePlayerUid, cameraPreset, boardThemeId = DEFAULT_BOARD_THEME_ID, onStatusBanner }, ref) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const playersRef = useRef<PlayerState[]>(players);
    const activeUidRef = useRef<string | null>(activePlayerUid);
    const onBannerRef = useRef(onStatusBanner);
    const themeIdRef = useRef<BoardThemeId>(boardThemeId);
    const cameraPresetRef = useRef<CameraPreset>(cameraPreset);

    playersRef.current = players;
    activeUidRef.current = activePlayerUid;
    onBannerRef.current = onStatusBanner;
    themeIdRef.current = boardThemeId;
    cameraPresetRef.current = cameraPreset;

    // Imperative scene internals stored in ref so React state updates never rebuild WebGL
    const sceneApiRef = useRef<{
      syncPlayers: (list: PlayerState[], snapPositions?: boolean) => void;
      applyTheme: (themeId: BoardThemeId) => void;
      playMove: (move: LastMoveEvent) => Promise<void>;
      rollDice: (value: number) => Promise<void>;
      setCamGoal: (pos: THREE.Vector3, target: THREE.Vector3, instant?: boolean) => void;
      applyPreset: (preset: CameraPreset, instant?: boolean) => void;
      focusPlayer: (uid: string) => void;
    } | null>(null);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const initialTheme = getBoardTheme(themeIdRef.current);
      const isSoftwareGl = detectSoftwareWebGL();
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(initialTheme.skyColor);
      scene.fog = new THREE.FogExp2(initialTheme.fogColor, initialTheme.fogDensity);

      const width = Math.max(container.clientWidth, 320);
      const height = Math.max(container.clientHeight, 320);
      const initAspect = width / height;
      const initCamCfg = getAdaptiveCameraConfig(cameraPresetRef.current, initAspect);

      const camera = new THREE.PerspectiveCamera(initCamCfg.fov, initAspect, 0.1, 180);
      camera.position.copy(initCamCfg.pos);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.density = initialTheme.fogDensity * initCamCfg.fogScale;
      }

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

      // Studio environment reflections for gold, brass, glossy snake scales, and eyes
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();

      // Balanced warm/cool three-point lighting rig
      const hemiLight = new THREE.HemisphereLight(initialTheme.hemiSky, initialTheme.hemiGround, 0.95);
      hemiLight.position.set(0, 30, 0);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(initialTheme.keyColor, initialTheme.keyIntensity);
      keyLight.position.set(14, 24, 14);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 65;
      keyLight.shadow.camera.left = -15;
      keyLight.shadow.camera.right = 15;
      keyLight.shadow.camera.top = 15;
      keyLight.shadow.camera.bottom = -15;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(initialTheme.rimColor, 0.85);
      rimLight.position.set(-14, 11, -14);
      scene.add(rimLight);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.maxPolarAngle = Math.PI * 0.46;
      controls.minDistance = 5.5;
      controls.maxDistance = initCamCfg.maxDist;
      controls.target.copy(initCamCfg.target);
      controls.update();

      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      // Active world & snakes holders (rebuilt cleanly when board theme switches!)
      let currentWorld: WorldRefs = buildJungleBoardWorld(maxAniso, initialTheme);
      scene.add(currentWorld.group);

      const snakes = new Map<string, Snake3DInstance>();
      const snakeAnimStates = new Map<
        string,
        { jawOpen: number; headStrike: number; bulgeT: number; bulgeSize: number; excited: number }
      >();

      const buildThemeSnakes = (themeId: BoardThemeId) => {
        snakes.forEach((s) => {
          scene.remove(s.group);
          s.dispose();
        });
        snakes.clear();
        snakeAnimStates.clear();

        const theme = getBoardTheme(themeId);
        theme.snakes.forEach((def) => {
          const s = buildSnake3D(def, maxAniso);
          snakes.set(def.id, s);
          snakeAnimStates.set(def.id, {
            jawOpen: 0,
            headStrike: 0,
            bulgeT: -1,
            bulgeSize: 0,
            excited: 0,
          });
          scene.add(s.group);
        });
      };

      buildThemeSnakes(initialTheme.id);

      // Dice roll animation state
      let diceAnim: {
        active: boolean;
        elapsed: number;
        duration: number;
        targetRot: THREE.Euler;
        resolve?: () => void;
      } = {
        active: false,
        elapsed: 0,
        duration: 0.95,
        targetRot: new THREE.Euler(0, 0, 0),
      };

      const applyTheme = (nextThemeId: BoardThemeId) => {
        const theme = getBoardTheme(nextThemeId);
        // Update atmosphere & lighting
        scene.background = new THREE.Color(theme.skyColor);
        const camCfg = getAdaptiveCameraConfig(cameraPresetRef.current, camera.aspect);
        scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity * camCfg.fogScale);
        hemiLight.color.setHex(theme.hemiSky);
        hemiLight.groundColor.setHex(theme.hemiGround);
        keyLight.color.setHex(theme.keyColor);
        keyLight.intensity = theme.keyIntensity;
        rimLight.color.setHex(theme.rimColor);

        // Dispose & swap 3D board world
        scene.remove(currentWorld.group);
        currentWorld.dispose();
        currentWorld = buildJungleBoardWorld(maxAniso, theme);
        scene.add(currentWorld.group);

        // Dispose & swap 3D snakes layout
        buildThemeSnakes(theme.id);
      };

      // Player character rigs
      const rigs = new Map<
        string,
        {
          rig: CharacterRig;
          avatarSig: string;
          square: number;
          walking: boolean;
          panic: boolean;
          celebrating: boolean;
          dizzyUntil: number;
        }
      >();

      // Active particle bursts
      const bursts: ParticleBurst[] = [];
      const spawnBurst = (origin: THREE.Vector3, colorHex: number, count = 28, spread = 3.2) => {
        const pos = new Float32Array(count * 3);
        const velocities: THREE.Vector3[] = [];
        for (let i = 0; i < count; i++) {
          pos[i * 3] = origin.x;
          pos[i * 3 + 1] = origin.y;
          pos[i * 3 + 2] = origin.z;
          velocities.push(
            new THREE.Vector3(
              (Math.random() - 0.5) * spread,
              1.6 + Math.random() * spread * 1.15,
              (Math.random() - 0.5) * spread
            )
          );
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const mat = new THREE.PointsMaterial({
          color: colorHex,
          size: 0.24,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        });
        const points = new THREE.Points(geo, mat);
        scene.add(points);
        bursts.push({ points, velocities, age: 0, maxAge: 1.05 });
      };

      let camGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
      const setCamGoal = (pos: THREE.Vector3, target: THREE.Vector3, instant = false) => {
        if (instant) {
          camera.position.copy(pos);
          controls.target.copy(target);
          controls.update();
          camGoal = null;
          return;
        }
        camGoal = { pos: pos.clone(), target: target.clone() };
      };
      const cancelCamGoal = () => {
        camGoal = null;
      };
      controls.addEventListener('start', cancelCamGoal);

      const layoutStandingPositions = (snap: boolean) => {
        const grouped = new Map<number, string[]>();
        rigs.forEach((entry, uid) => {
          const list = grouped.get(entry.square) || [];
          list.push(uid);
          grouped.set(entry.square, list);
        });

        grouped.forEach((uids, sq) => {
          const base = squareToWorld(sq);
          uids.forEach((uid, idx) => {
            const entry = rigs.get(uid);
            if (!entry || entry.walking) return;
            const { dx, dz } = getStandingSlotOffset(idx, uids.length);
            if (snap) {
              entry.rig.root.position.set(base.x + dx, base.y, base.z + dz);
            }
          });
        });
      };

      const syncPlayers = (list: PlayerState[], snapPositions = false) => {
        const alive = new Set(list.map((p) => p.uid));
        rigs.forEach((entry, uid) => {
          if (!alive.has(uid)) {
            scene.remove(entry.rig.root);
            entry.rig.dispose();
            rigs.delete(uid);
          }
        });

        list.forEach((p, idx) => {
          const sig = `${JSON.stringify(p.avatar)}|${p.badgeColor}`;
          const existing = rigs.get(p.uid);
          if (!existing || existing.avatarSig !== sig) {
            if (existing) {
              scene.remove(existing.rig.root);
              existing.rig.dispose();
            }
            const rig = buildCharacter3D(p.avatar, p.badgeColor);
            const base = squareToWorld(p.position);
            const { dx, dz } = getStandingSlotOffset(idx, Math.min(list.length, 4));
            rig.root.position.set(base.x + dx, base.y, base.z + dz);
            rig.root.rotation.y = Math.PI * 0.5;
            scene.add(rig.root);
            rigs.set(p.uid, {
              rig,
              avatarSig: sig,
              square: p.position,
              walking: false,
              panic: false,
              celebrating: false,
              dizzyUntil: 0,
            });
          } else if (snapPositions || (!existing.walking && existing.square !== p.position)) {
            existing.square = p.position;
            if (snapPositions) {
              existing.celebrating = false;
              existing.panic = false;
              existing.dizzyUntil = 0;
              existing.rig.setExpression('happy');
            }
          }
        });

        if (snapPositions) {
          layoutStandingPositions(true);
        }
      };

      const focusPlayer = (uid: string) => {
        const entry = rigs.get(uid);
        if (!entry) return;
        const p = entry.rig.root.position;
        setCamGoal(
          new THREE.Vector3(p.x + 3.2, 5.2, p.z + 6.5),
          new THREE.Vector3(p.x, p.y + 0.8, p.z)
        );
      };

      const rollDice = (value: number): Promise<void> => {
        soundEngine.playDiceRoll();
        return new Promise((resolve) => {
          const rot = DICE_ROTATIONS[value] || [0, 0, 0];
          diceAnim = {
            active: true,
            elapsed: 0,
            duration: 0.92,
            targetRot: new THREE.Euler(rot[0], rot[1], rot[2]),
            resolve,
          };
        });
      };

      const animateStep = (
        entry: { rig: CharacterRig; square: number },
        fromSq: number,
        toSq: number,
        durationMs: number
      ): Promise<void> => {
        return new Promise((resolve) => {
          const a = squareToWorld(fromSq);
          const b = squareToWorld(toSq);
          const start = performance.now();
          const dirAngle = Math.atan2(b.x - a.x, b.z - a.z);
          entry.rig.root.rotation.y = dirAngle;

          const stepLoop = (now: number) => {
            const t = Math.min(1, (now - start) / durationMs);
            const hop = Math.sin(t * Math.PI) * 0.42;
            entry.rig.root.position.set(
              THREE.MathUtils.lerp(a.x, b.x, t),
              a.y + hop,
              THREE.MathUtils.lerp(a.z, b.z, t)
            );
            const swing = Math.sin(t * Math.PI * 2) * 0.72;
            entry.rig.leftLeg.rotation.x = swing;
            entry.rig.rightLeg.rotation.x = -swing;
            entry.rig.leftArm.rotation.x = -swing * 0.85;
            entry.rig.rightArm.rotation.x = swing * 0.85;
            if (t < 1) {
              requestAnimationFrame(stepLoop);
            } else {
              entry.rig.leftLeg.rotation.x = 0;
              entry.rig.rightLeg.rotation.x = 0;
              entry.rig.leftArm.rotation.x = 0;
              entry.rig.rightArm.rotation.x = 0;
              entry.square = toSq;
              resolve();
            }
          };
          requestAnimationFrame(stepLoop);
        });
      };

      const animateSnakeSwallow = async (
        entry: {
          rig: CharacterRig;
          square: number;
          panic: boolean;
          dizzyUntil: number;
        },
        snakeId: string,
        finalSq: number
      ) => {
        const snake = snakes.get(snakeId);
        const sState = snakeAnimStates.get(snakeId);
        if (!snake || !sState) return;

        const headPos = snake.headEntryPos.clone();
        const tailPos = snake.tailExitPos.clone();

        onBannerRef.current?.(`Awas! Ditelan ${snake.def.name}!`, 'danger');
        entry.panic = true;
        entry.rig.setExpression('panic');
        sState.excited = 1.0;

        const camDir = new THREE.Vector3().subVectors(headPos, tailPos).normalize();
        const sideVec = new THREE.Vector3(-camDir.z, 0, camDir.x).normalize();
        setCamGoal(
          headPos.clone().addScaledVector(sideVec, 4.6).add(new THREE.Vector3(0, 3.2, 2.4)),
          headPos.clone().add(new THREE.Vector3(0, 0.7, 0))
        );

        soundEngine.playSnakeHiss();

        await new Promise<void>((resolve) => {
          const start = performance.now();
          const tickPhase = (now: number) => {
            const t = Math.min(1, (now - start) / 650);
            sState.jawOpen = THREE.MathUtils.smoothstep(t, 0, 1);
            sState.headStrike = Math.sin(t * Math.PI * 0.5) * 0.65;
            entry.rig.bodyGroup.rotation.y += 0.04;
            entry.rig.leftArm.rotation.z = -2.3 - Math.sin(t * 28) * 0.35;
            entry.rig.rightArm.rotation.z = 2.3 + Math.sin(t * 28) * 0.35;
            entry.rig.root.position.y = Math.sin(t * Math.PI * 4) * 0.12;
            if (t < 1) requestAnimationFrame(tickPhase);
            else resolve();
          };
          requestAnimationFrame(tickPhase);
        });

        soundEngine.playSwallowGulp();
        const charStartPos = entry.rig.root.position.clone();
        const mouthTarget = snake.headGroup.position.clone();
        spawnBurst(mouthTarget, 0x84cc16, 22, 2.4);

        await new Promise<void>((resolve) => {
          const start = performance.now();
          const tickPhase = (now: number) => {
            const t = Math.min(1, (now - start) / 520);
            const ease = t * t;
            entry.rig.root.position.lerpVectors(charStartPos, mouthTarget, ease);
            entry.rig.bodyGroup.scale.setScalar(Math.max(0.08, 1 - ease * 0.88));
            entry.rig.bodyGroup.rotation.x = ease * 1.4;
            sState.headStrike = 0.65 + Math.sin(t * Math.PI) * 0.35;
            if (t > 0.7) {
              sState.jawOpen = Math.max(0, 1 - (t - 0.7) / 0.3);
            }
            if (t < 1) requestAnimationFrame(tickPhase);
            else {
              entry.rig.root.visible = false;
              sState.jawOpen = 0;
              sState.headStrike = 0;
              resolve();
            }
          };
          requestAnimationFrame(tickPhase);
        });

        const travelMs = 1750;
        soundEngine.playBellySlide(travelMs / 1000);
        await new Promise<void>((resolve) => {
          const start = performance.now();
          const tickPhase = (now: number) => {
            const t = Math.min(1, (now - start) / travelMs);
            const eased = t + Math.sin(t * Math.PI * 6) * 0.014;
            sState.bulgeT = Math.max(0, Math.min(1.02, eased));
            sState.bulgeSize = 0.95 + Math.sin(t * Math.PI * 10) * 0.16;

            const bp = snake.curve.getPointAt(Math.max(0, Math.min(1, sState.bulgeT)));
            setCamGoal(
              bp.clone().addScaledVector(sideVec, 5.4).add(new THREE.Vector3(0, 4.4, 3.2)),
              bp.clone()
            );

            if (t < 1) requestAnimationFrame(tickPhase);
            else resolve();
          };
          requestAnimationFrame(tickPhase);
        });

        soundEngine.playTailPop();
        sState.bulgeT = -1;
        sState.bulgeSize = 0;
        sState.excited = 0.15;
        onBannerRef.current?.(`Keluar di petak ${finalSq}!`, 'neutral');

        const destWorld = squareToWorld(finalSq);
        entry.rig.root.visible = true;
        entry.rig.bodyGroup.rotation.set(0, 0, 0);
        entry.rig.leftArm.rotation.z = 0;
        entry.rig.rightArm.rotation.z = 0;
        entry.rig.setExpression('dizzy');
        entry.panic = false;
        entry.dizzyUntil = performance.now() + 2600;
        spawnBurst(tailPos, 0xfbbf24, 24, 2.8);

        await new Promise<void>((resolve) => {
          const start = performance.now();
          const tickPhase = (now: number) => {
            const t = Math.min(1, (now - start) / 680);
            const arcY = Math.sin(t * Math.PI) * 1.65;
            entry.rig.root.position.set(
              THREE.MathUtils.lerp(tailPos.x, destWorld.x, t),
              destWorld.y + arcY,
              THREE.MathUtils.lerp(tailPos.z, destWorld.z, t)
            );
            entry.rig.bodyGroup.scale.setScalar(0.2 + THREE.MathUtils.smoothstep(t, 0, 0.55) * 0.8);
            entry.rig.bodyGroup.rotation.y = (1 - t) * Math.PI * 3.5;
            if (t < 1) requestAnimationFrame(tickPhase);
            else {
              entry.rig.bodyGroup.scale.setScalar(1);
              entry.rig.bodyGroup.rotation.set(0, 0, 0);
              entry.square = finalSq;
              resolve();
            }
          };
          requestAnimationFrame(tickPhase);
        });

        await waitMs(400);
        sState.excited = 0;
        const returnCfg = getAdaptiveCameraConfig(cameraPresetRef.current, camera.aspect);
        setCamGoal(returnCfg.pos, returnCfg.target);
      };

      const animateLadderClimb = async (
        entry: { rig: CharacterRig; square: number },
        fromSq: number,
        toSq: number
      ) => {
        onBannerRef.current?.(`Naik tangga ke petak ${toSq}!`, 'success');
        soundEngine.playLadderClimb();
        const a = squareToWorld(fromSq);
        const b = squareToWorld(toSq);
        spawnBurst(new THREE.Vector3(a.x, 0.4, a.z), 0xf59e0b, 20, 2.2);

        const dirAngle = Math.atan2(b.x - a.x, b.z - a.z);
        entry.rig.root.rotation.y = dirAngle;

        await new Promise<void>((resolve) => {
          const start = performance.now();
          const tickPhase = (now: number) => {
            const t = Math.min(1, (now - start) / 1100);
            entry.rig.root.position.set(
              THREE.MathUtils.lerp(a.x, b.x, t),
              0.24 + Math.sin(t * Math.PI) * 0.25,
              THREE.MathUtils.lerp(a.z, b.z, t)
            );
            const climb = Math.sin(t * Math.PI * 8);
            entry.rig.leftArm.rotation.x = -1.6 + climb * 0.6;
            entry.rig.rightArm.rotation.x = -1.6 - climb * 0.6;
            entry.rig.leftLeg.rotation.x = -climb * 0.55;
            entry.rig.rightLeg.rotation.x = climb * 0.55;
            if (t < 1) requestAnimationFrame(tickPhase);
            else {
              entry.rig.leftArm.rotation.x = 0;
              entry.rig.rightArm.rotation.x = 0;
              entry.rig.leftLeg.rotation.x = 0;
              entry.rig.rightLeg.rotation.x = 0;
              entry.rig.root.position.y = 0;
              entry.square = toSq;
              resolve();
            }
          };
          requestAnimationFrame(tickPhase);
        });

        spawnBurst(new THREE.Vector3(b.x, 0.9, b.z), 0x34d399, 24, 2.8);
      };

      const playMove = async (move: LastMoveEvent) => {
        const entry = rigs.get(move.uid);
        if (!entry) return;
        entry.walking = true;

        await rollDice(move.dice);

        if (move.eventType === 'bounce') {
          const stepsUp = 100 - move.from;
          let cur = move.from;
          for (let i = 0; i < stepsUp; i++) {
            soundEngine.playStep(i);
            await animateStep(entry, cur, cur + 1, 210);
            cur++;
          }
          const stepsBack = 100 - move.landed;
          onBannerRef.current?.('Kelebihan langkah, mundur kembali!', 'neutral');
          for (let i = 0; i < stepsBack; i++) {
            soundEngine.playStep(i);
            await animateStep(entry, cur, cur - 1, 210);
            cur--;
          }
        } else {
          let cur = move.from;
          for (let i = 0; i < move.dice; i++) {
            if (cur >= 100) break;
            soundEngine.playStep(i);
            await animateStep(entry, cur, cur + 1, 215);
            cur++;
          }
        }

        if (move.eventType === 'snake' && move.snakeId) {
          await animateSnakeSwallow(entry, move.snakeId, move.finalPos);
        } else if (move.eventType === 'ladder' && move.ladderId) {
          await animateLadderClimb(entry, move.landed, move.finalPos);
        } else if (move.eventType === 'win') {
          entry.celebrating = true;
          soundEngine.playVictory();
          const wp = squareToWorld(100);
          spawnBurst(new THREE.Vector3(wp.x, 1.2, wp.z), 0xfbbf24, 55, 4.5);
          spawnBurst(new THREE.Vector3(wp.x, 1.0, wp.z), 0x10b981, 45, 4.2);
          onBannerRef.current?.('Mencapai Petak 100 — Juara!', 'success');
        }

        entry.square = move.finalPos;
        entry.walking = false;
        layoutStandingPositions(false);
        await waitMs(220);
        onBannerRef.current?.(null);
      };

      const applyPreset = (preset: CameraPreset, instant = false) => {
        const cfg = getAdaptiveCameraConfig(preset, camera.aspect);
        camera.fov = cfg.fov;
        camera.updateProjectionMatrix();
        controls.maxDistance = cfg.maxDist;
        const activeThemeNow = getBoardTheme(themeIdRef.current);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.density = activeThemeNow.fogDensity * cfg.fogScale;
        }
        setCamGoal(cfg.pos, cfg.target, instant);
      };

      sceneApiRef.current = {
        syncPlayers,
        applyTheme,
        playMove,
        rollDice,
        setCamGoal,
        applyPreset,
        focusPlayer,
      };

      syncPlayers(playersRef.current, true);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const clock = new THREE.Clock();
      let frameId = 0;
      let disposed = false;

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const tick = () => {
        if (disposed) return;
        const delta = Math.min(0.05, clock.getDelta());
        const elapsed = clock.getElapsedTime();
        const nowMs = performance.now();

        if (camGoal) {
          camera.position.lerp(camGoal.pos, 1 - Math.exp(-3.8 * delta));
          controls.target.lerp(camGoal.target, 1 - Math.exp(-4.5 * delta));
          if (
            camera.position.distanceTo(camGoal.pos) < 0.08 &&
            controls.target.distanceTo(camGoal.target) < 0.08
          ) {
            camGoal = null;
          }
        }
        controls.update();

        currentWorld.lanternLights.forEach((l, i) => {
          l.intensity = 4.2 + Math.sin(elapsed * 4.2 + i * 2.1) * 0.65;
        });

        if (diceAnim.active) {
          diceAnim.elapsed += delta;
          const t = Math.min(1, diceAnim.elapsed / diceAnim.duration);
          const bounceY = Math.abs(Math.sin(t * Math.PI * 2.5)) * (1 - t) * 3.1;
          currentWorld.diceMesh.position.y = 0.15 + bounceY;
          if (t < 0.85) {
            currentWorld.diceMesh.rotation.x += delta * 18;
            currentWorld.diceMesh.rotation.y += delta * 14;
            currentWorld.diceMesh.rotation.z += delta * 11;
          } else {
            currentWorld.diceMesh.rotation.x = THREE.MathUtils.damp(currentWorld.diceMesh.rotation.x, diceAnim.targetRot.x, 14, delta);
            currentWorld.diceMesh.rotation.y = THREE.MathUtils.damp(currentWorld.diceMesh.rotation.y, diceAnim.targetRot.y, 14, delta);
            currentWorld.diceMesh.rotation.z = THREE.MathUtils.damp(currentWorld.diceMesh.rotation.z, diceAnim.targetRot.z, 14, delta);
          }
          if (t >= 1) {
            currentWorld.diceMesh.position.y = 0.15;
            currentWorld.diceMesh.rotation.copy(diceAnim.targetRot);
            diceAnim.active = false;
            diceAnim.resolve?.();
            diceAnim.resolve = undefined;
          }
        }

        snakes.forEach((snake, id) => {
          const st = snakeAnimStates.get(id)!;
          snake.update(elapsed, st);
        });

        const grouped = new Map<number, string[]>();
        rigs.forEach((entry, uid) => {
          const list = grouped.get(entry.square) || [];
          list.push(uid);
          grouped.set(entry.square, list);
        });

        rigs.forEach((entry, uid) => {
          const isActive = uid === activeUidRef.current;
          entry.rig.ringMesh.visible = true;
          const ringScale = isActive ? 1.15 + Math.sin(elapsed * 5.0) * 0.08 : 0.92;
          entry.rig.ringMesh.scale.setScalar(ringScale);

          if (!entry.walking && !entry.panic) {
            const uids = grouped.get(entry.square) || [uid];
            const idx = Math.max(0, uids.indexOf(uid));
            const base = squareToWorld(entry.square);
            const { dx, dz } = getStandingSlotOffset(idx, uids.length);
            _vecA.set(base.x + dx, base.y, base.z + dz);
            entry.rig.root.position.lerp(_vecA, 1 - Math.exp(-7 * delta));

            entry.rig.bodyGroup.position.y = Math.sin(elapsed * 2.6 + idx * 1.4) * 0.025;
            entry.rig.headGroup.rotation.y = Math.sin(elapsed * 1.1 + idx) * 0.14;

            if (entry.dizzyUntil > nowMs) {
              entry.rig.headGroup.rotation.z = Math.sin(elapsed * 14) * 0.16;
            } else {
              entry.rig.headGroup.rotation.z = 0;
              if (!entry.celebrating) entry.rig.setExpression('happy');
            }

            if (entry.celebrating) {
              entry.rig.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 6.5)) * 0.48;
              entry.rig.leftArm.rotation.z = -2.4;
              entry.rig.rightArm.rotation.z = 2.4;
            } else {
              entry.rig.leftArm.rotation.z = 0;
              entry.rig.rightArm.rotation.z = 0;
            }
          }
        });

        for (let i = bursts.length - 1; i >= 0; i--) {
          const b = bursts[i];
          b.age += delta;
          const posAttr = b.points.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          for (let j = 0; j < b.velocities.length; j++) {
            const v = b.velocities[j];
            v.y -= 6.5 * delta;
            arr[j * 3] += v.x * delta;
            arr[j * 3 + 1] = Math.max(0.05, arr[j * 3 + 1] + v.y * delta);
            arr[j * 3 + 2] += v.z * delta;
          }
          posAttr.needsUpdate = true;
          const mat = b.points.material as THREE.PointsMaterial;
          mat.opacity = Math.max(0, 1 - b.age / b.maxAge);
          if (b.age >= b.maxAge) {
            scene.remove(b.points);
            b.points.geometry.dispose();
            mat.dispose();
            bursts.splice(i, 1);
          }
        }

        renderer.render(scene, camera);
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      tick();

      const handleResize = () => {
        if (!container || disposed) return;
        const w = Math.max(container.clientWidth, 320);
        const h = Math.max(container.clientHeight, 320);
        const nextAspect = w / h;
        const camCfg = getAdaptiveCameraConfig(cameraPresetRef.current, nextAspect);
        const prevAspect = camera.aspect;
        camera.aspect = nextAspect;
        camera.fov = camCfg.fov;
        camera.updateProjectionMatrix();
        controls.maxDistance = camCfg.maxDist;
        const activeThemeNow = getBoardTheme(themeIdRef.current);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.density = activeThemeNow.fogDensity * camCfg.fogScale;
        }
        renderer.setSize(w, h);
        // Re-frame camera cleanly when aspect ratio shifts noticeably (e.g. phone rotation or mobile resize)
        if (Math.abs(nextAspect - prevAspect) > 0.08) {
          setCamGoal(camCfg.pos, camCfg.target, true);
        }
      };
      const ro = new ResizeObserver(handleResize);
      ro.observe(container);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        ro.disconnect();
        controls.removeEventListener('start', cancelCamGoal);
        controls.dispose();
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        rigs.forEach((entry) => entry.rig.dispose());
        snakes.forEach((s) => s.dispose());
        currentWorld.dispose();
        bursts.forEach((b) => {
          b.points.geometry.dispose();
          (b.points.material as THREE.PointsMaterial).dispose();
        });
        envTex.dispose();
        renderer.dispose();
        sceneApiRef.current = null;
      };
    }, []);

    // Live swap 3D board theme & snake/ladder layout without rebuilding WebGLRenderer
    const firstMountThemeRef = useRef(true);
    useEffect(() => {
      if (firstMountThemeRef.current) {
        firstMountThemeRef.current = false;
        return;
      }
      sceneApiRef.current?.applyTheme(boardThemeId);
    }, [boardThemeId]);

    useEffect(() => {
      sceneApiRef.current?.syncPlayers(players, false);
    }, [players]);

    useEffect(() => {
      sceneApiRef.current?.applyPreset(cameraPreset, false);
    }, [cameraPreset]);

    useImperativeHandle(ref, () => ({
      playMoveSequence: async (move) => {
        await sceneApiRef.current?.playMove(move);
      },
      animateDiceRoll: async (value) => {
        await sceneApiRef.current?.rollDice(value);
      },
      setCameraPreset: (preset) => {
        sceneApiRef.current?.applyPreset(preset, false);
      },
      focusPlayer: (uid) => {
        sceneApiRef.current?.focusPlayer(uid);
      },
      syncPlayersImmediate: (list) => {
        sceneApiRef.current?.syncPlayers(list, true);
      },
    }));

    return (
      <div
        ref={mountRef}
        className="w-full h-full select-none cursor-grab active:cursor-grabbing"
        aria-label="Arena permainan Ular Tangga 3D"
      />
    );
  }
);

GameScene3D.displayName = 'GameScene3D';
