import * as THREE from 'three';
import { squareToWorld } from '../lib/boardConfig';
import { SnakeDef } from '../types/game';
import { createSnakeTextures, SnakeTextureSet } from './proceduralTextures';

const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _norm = new THREE.Vector3();
const _binorm = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookTarget = new THREE.Vector3();

export interface Snake3DInstance {
  def: SnakeDef;
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  bodyMesh: THREE.Mesh;
  headGroup: THREE.Group;
  lowerJaw: THREE.Group;
  tongueGroup: THREE.Group;
  rattleGroup: THREE.Group;
  headEntryPos: THREE.Vector3;
  tailExitPos: THREE.Vector3;
  /**
   * Updates animated slither, jaw opening, tongue flick, and moving swallow bulge.
   * bulgeT: -1 when empty, 0..1 while swallowed character travels head -> tail!
   */
  update: (time: number, state: {
    jawOpen: number;      // 0..1
    headStrike: number;   // 0..1
    bulgeT: number;       // -1 if none, 0..1 along spine
    bulgeSize: number;    // 0..1 amplitude
    excited: number;      // 0..1 extra breathing/flick
  }) => void;
  dispose: () => void;
}

const TUBULAR_SEGS = 68;
const RADIAL_SEGS = 14;

/**
 * Generates a realistic raised winding 3D curve from headSquare down to tailSquare.
 */
function buildSnakeCurve(def: SnakeDef): THREE.CatmullRomCurve3 {
  const head = squareToWorld(def.headSquare);
  const tail = squareToWorld(def.tailSquare);
  const dx = tail.x - head.x;
  const dz = tail.z - head.z;
  const dist = Math.hypot(dx, dz) || 1;
  const px = -dz / dist;
  const pz = dx / dist;
  const seed = def.archSeed;

  const pts: THREE.Vector3[] = [];
  // Raised striking neck right over the head square
  pts.push(new THREE.Vector3(head.x, 0.78, head.z));
  pts.push(new THREE.Vector3(head.x + dx * 0.08 + px * 0.45 * Math.sin(seed), 0.96, head.z + dz * 0.08 + pz * 0.45 * Math.sin(seed)));

  const midCount = 5;
  for (let i = 1; i <= midCount; i++) {
    const t = i / (midCount + 1);
    const waveAmp = 0.75 + 0.45 * Math.sin(seed + i * 1.1);
    const side = Math.sin(t * Math.PI * 2.5 + seed) * waveAmp;
    const x = head.x + dx * t + px * side;
    const z = head.z + dz * t + pz * side;
    // Alternating low slither and raised arch over board tiles
    const y = i % 2 === 1 ? 0.25 + def.thickness : 0.46 + def.thickness * 0.7;
    pts.push(new THREE.Vector3(x, y, z));
  }

  // Tail end resting neatly on the tail square
  pts.push(new THREE.Vector3(tail.x - dx * 0.06, 0.22, tail.z - dz * 0.06));
  pts.push(new THREE.Vector3(tail.x, 0.14, tail.z));

  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.55);
}

/**
 * Builds a realistic multi-part 3D snake with dynamic vertex-deformable body
 * so a swallowed character visibly travels as a pulsing bulge from jaw to tail!
 */
export function buildSnake3D(def: SnakeDef, maxAnisotropy: number): Snake3DInstance {
  const group = new THREE.Group();
  const curve = buildSnakeCurve(def);
  const textures: SnakeTextureSet = createSnakeTextures(def.palette, maxAnisotropy);

  // Precompute Frenet-like frames (stable up-referenced frames to prevent twisting)
  const samplePoints: THREE.Vector3[] = [];
  const sampleTangents: THREE.Vector3[] = [];
  const sampleNormals: THREE.Vector3[] = [];
  const sampleBinormals: THREE.Vector3[] = [];

  for (let i = 0; i <= TUBULAR_SEGS; i++) {
    const t = i / TUBULAR_SEGS;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const side = new THREE.Vector3().crossVectors(_up, tan);
    if (side.lengthSq() < 0.0001) {
      side.set(1, 0, 0);
    } else {
      side.normalize();
    }
    const binorm = new THREE.Vector3().crossVectors(tan, side).normalize();
    samplePoints.push(pt);
    sampleTangents.push(tan);
    sampleNormals.push(side);
    sampleBinormals.push(binorm);
  }

  // Build custom indexed BufferGeometry so we can deform radii for the moving bulge in-place!
  const vertCount = (TUBULAR_SEGS + 1) * (RADIAL_SEGS + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i <= TUBULAR_SEGS; i++) {
    const t = i / TUBULAR_SEGS;
    for (let j = 0; j <= RADIAL_SEGS; j++) {
      const vIdx = i * (RADIAL_SEGS + 1) + j;
      uvs[vIdx * 2] = t;
      uvs[vIdx * 2 + 1] = j / RADIAL_SEGS;
    }
  }

  for (let i = 0; i < TUBULAR_SEGS; i++) {
    for (let j = 0; j < RADIAL_SEGS; j++) {
      const a = i * (RADIAL_SEGS + 1) + j;
      const b = (i + 1) * (RADIAL_SEGS + 1) + j;
      const c = (i + 1) * (RADIAL_SEGS + 1) + (j + 1);
      const d = i * (RADIAL_SEGS + 1) + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const bodyGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  bodyGeo.setAttribute('position', posAttr);
  bodyGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  bodyGeo.setIndex(indices);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: textures.map,
    bumpMap: textures.bumpMap,
    bumpScale: 0.055,
    roughnessMap: textures.roughnessMap,
    roughness: 0.65,
    metalness: 0.08,
    clearcoat: 0.35,
    clearcoatRoughness: 0.38,
  });

  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Subtle color matches for head/jaw
  const headColor =
    def.palette === 'emerald'
      ? 0x166534
      : def.palette === 'coral'
      ? 0xb91c1c
      : def.palette === 'cobra'
      ? 0x3b3123
      : def.palette === 'gold'
      ? 0x9a4a12
      : def.palette === 'jade'
      ? 0x0f766e
      : 0x574226;

  const headMat = new THREE.MeshPhysicalMaterial({
    color: headColor,
    bumpMap: textures.bumpMap,
    bumpScale: 0.035,
    roughness: 0.42,
    metalness: 0.08,
    clearcoat: 0.4,
    clearcoatRoughness: 0.3,
  });

  const throatMat = new THREE.MeshStandardMaterial({
    color: 0x450a0a,
    roughness: 0.85,
    metalness: 0.02,
  });

  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    roughness: 0.18,
    metalness: 0.1,
  });

  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    emissive: 0x78350f,
    emissiveIntensity: 0.35,
    roughness: 0.08,
    clearcoat: 1.0,
  });

  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });

  // Sculpted 3D Snake Head Group (+Z = forward snout pointing outward)
  const headGroup = new THREE.Group();
  const hs = def.thickness * 1.45;
  group.add(headGroup);

  // Upper skull & snout
  const upperHead = new THREE.Mesh(new THREE.SphereGeometry(hs, 18, 14), headMat);
  upperHead.scale.set(1.08, 0.72, 1.55);
  upperHead.position.set(0, hs * 0.16, hs * 0.35);
  upperHead.castShadow = true;
  headGroup.add(upperHead);

  // Brow ridges for menacing look
  const browGeo = new THREE.BoxGeometry(hs * 0.48, hs * 0.16, hs * 0.55);
  const leftBrow = new THREE.Mesh(browGeo, headMat);
  leftBrow.position.set(-hs * 0.52, hs * 0.46, hs * 0.55);
  leftBrow.rotation.set(0.18, -0.25, 0.25);
  const rightBrow = new THREE.Mesh(browGeo, headMat);
  rightBrow.position.set(hs * 0.52, hs * 0.46, hs * 0.55);
  rightBrow.rotation.set(0.18, 0.25, -0.25);
  headGroup.add(leftBrow, rightBrow);

  // Slit-pupil golden eyes
  const eyeGeo = new THREE.SphereGeometry(hs * 0.25, 12, 12);
  const slitGeo = new THREE.CapsuleGeometry(hs * 0.045, hs * 0.22, 4, 6);
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * hs * 0.62, hs * 0.34, hs * 0.62);
    headGroup.add(eye);
    const slit = new THREE.Mesh(slitGeo, pupilMat);
    slit.position.set(side * hs * 0.72, hs * 0.34, hs * 0.8);
    slit.scale.set(0.4, 1, 0.6);
    headGroup.add(slit);
  });

  // Fangs inside upper jaw
  const fangGeo = new THREE.ConeGeometry(hs * 0.085, hs * 0.42, 8);
  [-1, 1].forEach((side) => {
    const fang = new THREE.Mesh(fangGeo, fangMat);
    fang.position.set(side * hs * 0.4, -hs * 0.12, hs * 1.15);
    fang.rotation.x = Math.PI * 0.92;
    headGroup.add(fang);
  });

  // Dark mouth cavity visible when jaw opens wide
  const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(hs * 0.72, 12, 10), throatMat);
  mouthCavity.scale.set(0.95, 0.68, 1.18);
  mouthCavity.position.set(0, -hs * 0.08, hs * 0.25);
  headGroup.add(mouthCavity);

  // Articulated Lower Jaw pivot
  const lowerJaw = new THREE.Group();
  lowerJaw.position.set(0, -hs * 0.12, hs * 0.05);
  const jawMesh = new THREE.Mesh(new THREE.SphereGeometry(hs * 0.82, 14, 10), headMat);
  jawMesh.scale.set(1.02, 0.38, 1.55);
  jawMesh.position.set(0, -hs * 0.12, hs * 0.5);
  jawMesh.castShadow = true;
  lowerJaw.add(jawMesh);

  // Pink tongue bed inside lower jaw
  const innerJaw = new THREE.Mesh(new THREE.SphereGeometry(hs * 0.65, 10, 8), throatMat);
  innerJaw.scale.set(0.95, 0.25, 1.3);
  innerJaw.position.set(0, 0.01, hs * 0.45);
  lowerJaw.add(innerJaw);
  headGroup.add(lowerJaw);

  // Forked tongue
  const tongueGroup = new THREE.Group();
  tongueGroup.position.set(0, -hs * 0.04, hs * 1.25);
  const tStem = new THREE.Mesh(new THREE.CylinderGeometry(hs * 0.035, hs * 0.045, hs * 1.05, 6), tongueMat);
  tStem.rotation.x = Math.PI / 2;
  tStem.position.z = hs * 0.5;
  tongueGroup.add(tStem);
  [-1, 1].forEach((side) => {
    const fork = new THREE.Mesh(new THREE.ConeGeometry(hs * 0.03, hs * 0.38, 6), tongueMat);
    fork.rotation.x = Math.PI / 2;
    fork.rotation.z = side * -0.35;
    fork.position.set(side * hs * 0.12, 0, hs * 1.15);
    tongueGroup.add(fork);
  });
  headGroup.add(tongueGroup);

  // King Cobra flared hood!
  if (def.palette === 'cobra') {
    const hoodMat = new THREE.MeshPhysicalMaterial({
      map: textures.map,
      bumpMap: textures.bumpMap,
      bumpScale: 0.04,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const hood = new THREE.Mesh(new THREE.SphereGeometry(hs * 1.65, 16, 12), hoodMat);
    hood.scale.set(1.22, 0.18, 1.0);
    hood.position.set(0, -hs * 0.05, -hs * 0.85);
    hood.rotation.x = Math.PI * 0.35;
    hood.castShadow = true;
    headGroup.add(hood);
  }

  // Tail Rattle / Taper tip group
  const rattleGroup = new THREE.Group();
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xd6c7a1, roughness: 0.65, metalness: 0.05 });
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(
      new THREE.SphereGeometry(def.thickness * (0.28 - i * 0.045), 8, 8),
      tailMat
    );
    seg.scale.set(1, 0.9, 1.4);
    seg.position.z = i * def.thickness * 0.35;
    rattleGroup.add(seg);
  }
  const tailPt = samplePoints[TUBULAR_SEGS];
  const tailTan = sampleTangents[TUBULAR_SEGS];
  rattleGroup.position.copy(tailPt);
  _lookTarget.copy(tailPt).add(tailTan);
  rattleGroup.lookAt(_lookTarget);
  group.add(rattleGroup);

  const headBasePt = samplePoints[0].clone();
  const headBaseTan = sampleTangents[0].clone();
  const headEntryPos = headBasePt.clone().addScaledVector(headBaseTan, -0.55);
  const tailExitPos = tailPt.clone();

  // Core vertex updater for slither + swallow bulge animation
  let lastBulgeT = -99;
  const updateBodyVertices = (time: number, bulgeT: number, bulgeSize: number, excited: number) => {
    const posArr = posAttr.array as Float32Array;
    const baseR = def.thickness;
    const amp = 0.045 + excited * 0.045;

    for (let i = 0; i <= TUBULAR_SEGS; i++) {
      const t = i / TUBULAR_SEGS;
      // Taper: wider near neck/body, gracefully thin at tail
      const taper =
        t < 0.08
          ? 0.85 + (t / 0.08) * 0.25
          : Math.max(0.22, 1.1 - Math.pow(t, 1.35) * 0.88);

      // Dramatic swallow bulge traveling from head (t=0) down to tail (t=1)!
      let bulgeExtra = 0;
      if (bulgeT >= -0.1 && bulgeT <= 1.15 && bulgeSize > 0.01) {
        const dist = t - bulgeT;
        const width = 0.085;
        const gauss = Math.exp(-(dist * dist) / (2 * width * width));
        bulgeExtra = gauss * 0.34 * bulgeSize;
      }

      const radius = baseR * taper + bulgeExtra;
      const slitherOffset =
        Math.sin(t * 10 - time * (2.6 + excited * 3.5) + def.archSeed) *
        amp *
        Math.sin(t * Math.PI);

      const cp = samplePoints[i];
      const n = sampleNormals[i];
      const b = sampleBinormals[i];

      _pos.copy(cp).addScaledVector(n, slitherOffset);
      // Slight radial stretch if bulge is passing through
      const horizScale = 1.0 + bulgeExtra * 0.65;
      const vertScale = 0.92 + bulgeExtra * 0.35;

      for (let j = 0; j <= RADIAL_SEGS; j++) {
        const angle = (j / RADIAL_SEGS) * Math.PI * 2;
        const cos = Math.cos(angle) * radius * horizScale;
        const sin = Math.sin(angle) * radius * vertScale;
        const vIdx = (i * (RADIAL_SEGS + 1) + j) * 3;
        posArr[vIdx] = _pos.x + n.x * cos + b.x * sin;
        posArr[vIdx + 1] = Math.max(0.03, _pos.y + n.y * cos + b.y * sin);
        posArr[vIdx + 2] = _pos.z + n.z * cos + b.z * sin;
      }
    }

    posAttr.needsUpdate = true;
    bodyGeo.computeVertexNormals();
    lastBulgeT = bulgeT;
  };

  // Initial geometry population
  updateBodyVertices(0, -1, 0, 0);

  let frameSkip = 0;
  const update: Snake3DInstance['update'] = (time, state) => {
    frameSkip++;
    // Always update smoothly during swallow bulge, every 2nd frame while idle
    if (state.bulgeT >= -0.1 || Math.abs(lastBulgeT - state.bulgeT) > 0.001 || frameSkip % 2 === 0) {
      updateBodyVertices(time, state.bulgeT, state.bulgeSize, state.excited);
    }

    // Position head with idle sway + strike lunge forward
    const sway = Math.sin(time * 2.1 + def.archSeed) * 0.08;
    _tan.copy(headBaseTan).multiplyScalar(-1); // pointing outward from body start
    _norm.copy(sampleNormals[0]);
    _binorm.copy(sampleBinormals[0]);

    headGroup.position
      .copy(headBasePt)
      .addScaledVector(_norm, sway)
      .addScaledVector(_tan, state.headStrike * 0.38)
      .addScaledVector(_up, Math.sin(time * 3.0 + def.archSeed) * 0.03 + state.headStrike * 0.1);

    _lookTarget.copy(headGroup.position).add(_tan);
    headGroup.lookAt(_lookTarget);
    headGroup.rotation.x += state.jawOpen * 0.18;

    // Articulated jaw hinge opens wide when swallowing character!
    lowerJaw.rotation.x = 0.06 + state.jawOpen * 1.15;

    // Tongue flick cycle
    const flickCycle = (Math.sin(time * (2.2 + state.excited * 5.0) + def.archSeed * 3) + 1) * 0.5;
    const flickShow = state.jawOpen > 0.25 ? 0.15 : flickCycle > 0.82 ? (flickCycle - 0.82) / 0.18 : 0.0;
    tongueGroup.scale.set(1, 1, 0.1 + flickShow * 1.15);
    tongueGroup.rotation.x = Math.sin(time * 28) * 0.12 * flickShow;

    // Tail rattle shake when excited or when bulge nears tail!
    const tailShake = state.bulgeT > 0.72 || state.excited > 0.2 ? 0.28 : 0.05;
    rattleGroup.position.copy(tailPt);
    _lookTarget.copy(tailPt).add(tailTan);
    rattleGroup.lookAt(_lookTarget);
    rattleGroup.rotation.z = Math.sin(time * 38) * tailShake;
  };

  return {
    def,
    group,
    curve,
    bodyMesh,
    headGroup,
    lowerJaw,
    tongueGroup,
    rattleGroup,
    headEntryPos,
    tailExitPos,
    update,
    dispose: () => {
      textures.map.dispose();
      textures.bumpMap.dispose();
      textures.roughnessMap.dispose();
      bodyGeo.dispose();
      bodyMat.dispose();
      headMat.dispose();
      throatMat.dispose();
      fangMat.dispose();
      eyeMat.dispose();
      pupilMat.dispose();
      tongueMat.dispose();
      tailMat.dispose();
    },
  };
}
