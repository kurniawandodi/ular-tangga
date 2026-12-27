import * as THREE from 'three';
import { BOARD_HALF, BOARD_SIZE, getBoardTheme, squareToWorld, TILE_SIZE } from '../lib/boardConfig';
import { BoardThemeDef, LadderDef } from '../types/game';
import {
  createBoardTexture,
  createDiceFaceTexture,
  createJungleGroundTexture,
  createWoodTexture,
} from './proceduralTextures';

export interface WorldRefs {
  group: THREE.Group;
  diceMesh: THREE.Mesh;
  lanternLights: THREE.PointLight[];
  dispose: () => void;
}

function buildLadder3D(
  def: LadderDef,
  woodTex: THREE.CanvasTexture,
  bambooTex: THREE.CanvasTexture,
  disposables: { dispose: () => void }[]
): THREE.Group {
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const g = new THREE.Group();
  const from = squareToWorld(def.fromSquare);
  const to = squareToWorld(def.toSquare);
  const p0 = new THREE.Vector3(from.x, 0.12, from.z);
  const p1 = new THREE.Vector3(to.x, 0.12, to.z);
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const length = dir.length();
  const unit = dir.clone().normalize();
  const side = new THREE.Vector3(-unit.z, 0, unit.x).normalize();

  const railHalf = 0.28;
  const railRadius = def.style === 'bronze' ? 0.055 : 0.062;

  let railMat: THREE.MeshStandardMaterial;
  let rungMat: THREE.MeshStandardMaterial;
  if (def.style === 'bronze') {
    railMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xb47b32,
        metalness: 0.78,
        roughness: 0.28,
      })
    );
    rungMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd9a74a,
        metalness: 0.72,
        roughness: 0.34,
      })
    );
  } else if (def.style === 'bamboo') {
    railMat = track(
      new THREE.MeshStandardMaterial({
        map: bambooTex,
        color: 0xdfd18d,
        roughness: 0.52,
        metalness: 0.04,
      })
    );
    rungMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xb59c57,
        roughness: 0.65,
        metalness: 0.02,
      })
    );
  } else {
    railMat = track(
      new THREE.MeshStandardMaterial({
        map: woodTex,
        color: 0x8a5430,
        roughness: 0.62,
        metalness: 0.04,
      })
    );
    rungMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x6b3f22,
        roughness: 0.72,
        metalness: 0.02,
      })
    );
  }

  const lashMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x452b18,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const railGeo = track(new THREE.CylinderGeometry(railRadius, railRadius, length + 0.3, 12));
  railGeo.rotateX(Math.PI / 2);

  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  [-1, 1].forEach((s) => {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.copy(mid).addScaledVector(side, s * railHalf);
    rail.lookAt(p1.clone().addScaledVector(side, s * railHalf));
    rail.castShadow = true;
    rail.receiveShadow = true;
    g.add(rail);
  });

  const rungCount = Math.max(4, Math.floor(length / 0.72));
  const rungGeo = track(new THREE.CylinderGeometry(0.042, 0.042, railHalf * 2 + 0.08, 10));
  rungGeo.rotateZ(Math.PI / 2);
  const lashGeo = track(new THREE.TorusGeometry(railRadius + 0.012, 0.018, 6, 10));

  for (let i = 1; i <= rungCount; i++) {
    const t = i / (rungCount + 1);
    const pos = new THREE.Vector3().lerpVectors(p0, p1, t);
    const rung = new THREE.Mesh(rungGeo, rungMat);
    rung.position.copy(pos);
    rung.lookAt(pos.clone().add(unit));
    rung.castShadow = true;
    g.add(rung);

    [-1, 1].forEach((s) => {
      const lash = new THREE.Mesh(lashGeo, lashMat);
      lash.position.copy(pos).addScaledVector(side, s * railHalf);
      lash.lookAt(pos.clone().addScaledVector(side, s * railHalf).add(unit));
      g.add(lash);
    });
  }

  return g;
}

/**
 * Builds the 3D Nusantara jungle temple courtyard, carved stone board,
 * wooden frame, ladders, swaying-free foliage, stone lanterns, and dice.
 */
export function buildJungleBoardWorld(
  maxAnisotropy: number,
  theme: BoardThemeDef = getBoardTheme()
): WorldRefs {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const boardSpan = BOARD_SIZE * TILE_SIZE; // 16.0

  // Extended themed floor reaching far into horizon fog
  const groundTex = track(
    createJungleGroundTexture(maxAnisotropy, theme.groundBase, theme.groundAccent)
  );
  const groundMat = track(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: theme.id === 'samudra_karst' ? 0.35 : 0.94,
      metalness: theme.id === 'samudra_karst' ? 0.18 : 0.02,
    })
  );
  const ground = new THREE.Mesh(track(new THREE.CircleGeometry(62, 48)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.68;
  ground.receiveShadow = true;
  group.add(ground);

  // Carved plinth directly beneath board frame
  const stoneMat = track(
    new THREE.MeshStandardMaterial({
      color: theme.plinthColor,
      roughness: 0.88,
      metalness: theme.id === 'kawah_vulkanik' ? 0.18 : 0.04,
    })
  );
  const plinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(boardSpan + 3.2, 0.56, boardSpan + 3.2)),
    stoneMat
  );
  plinth.position.y = -0.44;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Outer carved board frame
  const teakTex = track(createWoodTexture(theme.frameBase, theme.frameGrain, maxAnisotropy));
  const bambooTex = track(createWoodTexture('#cbb96d', '#877535', maxAnisotropy));
  const frameMat = track(
    new THREE.MeshStandardMaterial({
      map: teakTex,
      roughness: theme.id === 'kawah_vulkanik' ? 0.42 : 0.56,
      metalness: theme.id === 'kawah_vulkanik' ? 0.45 : 0.06,
    })
  );

  const frameBorder = 0.72;
  const frameH = 0.42;
  const nsGeo = track(new THREE.BoxGeometry(boardSpan + frameBorder * 2, frameH, frameBorder));
  const ewGeo = track(new THREE.BoxGeometry(frameBorder, frameH, boardSpan));

  const north = new THREE.Mesh(nsGeo, frameMat);
  north.position.set(0, -0.02, -(BOARD_HALF + frameBorder / 2));
  north.castShadow = true;
  north.receiveShadow = true;

  const south = new THREE.Mesh(nsGeo, frameMat);
  south.position.set(0, -0.02, BOARD_HALF + frameBorder / 2);
  south.castShadow = true;
  south.receiveShadow = true;

  const west = new THREE.Mesh(ewGeo, frameMat);
  west.position.set(-(BOARD_HALF + frameBorder / 2), -0.02, 0);
  west.castShadow = true;
  west.receiveShadow = true;

  const east = new THREE.Mesh(ewGeo, frameMat);
  east.position.set(BOARD_HALF + frameBorder / 2, -0.02, 0);
  east.castShadow = true;
  east.receiveShadow = true;
  group.add(north, south, west, east);

  // Metallic corner finials on the frame
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: theme.brassColor,
      metalness: 0.88,
      roughness: 0.24,
    })
  );
  const cornerGeo = track(new THREE.BoxGeometry(0.95, 0.5, 0.95));
  const cornerOffsets: [number, number][] = [
    [-BOARD_HALF - 0.38, -BOARD_HALF - 0.38],
    [BOARD_HALF + 0.38, -BOARD_HALF - 0.38],
    [-BOARD_HALF - 0.38, BOARD_HALF + 0.38],
    [BOARD_HALF + 0.38, BOARD_HALF + 0.38],
  ];
  cornerOffsets.forEach(([cx, cz]) => {
    const cap = new THREE.Mesh(cornerGeo, brassMat);
    cap.position.set(cx, 0.0, cz);
    cap.castShadow = true;
    group.add(cap);
  });

  // Main 10x10 carved board playing surface (top flush at y = 0)
  const { map: boardMap, bumpMap: boardBump } = createBoardTexture(maxAnisotropy, theme);
  track(boardMap);
  track(boardBump);

  const boardMat = track(
    new THREE.MeshStandardMaterial({
      map: boardMap,
      bumpMap: boardBump,
      bumpScale: 0.035,
      roughness: 0.72,
      metalness: 0.04,
    })
  );
  const boardMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(boardSpan, 0.34, boardSpan)),
    [stoneMat, stoneMat, boardMat, stoneMat, stoneMat, stoneMat]
  );
  boardMesh.position.y = -0.17;
  boardMesh.receiveShadow = true;
  group.add(boardMesh);

  // Finish pedestal monument tailored to board theme
  const finPos = squareToWorld(100);
  const trophyGroup = new THREE.Group();
  trophyGroup.position.set(finPos.x - 1.35, 0.2, finPos.z - 0.45);
  const tBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.38, 0.45, 12)), stoneMat);
  tBase.position.y = 0.08;
  trophyGroup.add(tBase);

  if (theme.trophyStyle === 'pyramid') {
    const pyr = new THREE.Mesh(track(new THREE.ConeGeometry(0.42, 0.78, 4)), brassMat);
    pyr.rotation.y = Math.PI / 4;
    pyr.position.y = 0.68;
    pyr.castShadow = true;
    trophyGroup.add(pyr);
  } else if (theme.trophyStyle === 'obelisk') {
    const ob = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.26, 0.92, 4)), brassMat);
    ob.position.y = 0.72;
    ob.castShadow = true;
    const tip = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.16, 0)), track(new THREE.MeshBasicMaterial({ color: theme.lanternEmber })));
    tip.position.y = 1.28;
    trophyGroup.add(ob, tip);
  } else if (theme.trophyStyle === 'coral') {
    const shell = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.3, 1)), brassMat);
    shell.position.y = 0.56;
    shell.castShadow = true;
    trophyGroup.add(shell);
  } else {
    const cup = new THREE.Mesh(track(new THREE.LatheGeometry([
      new THREE.Vector2(0.0, 0),
      new THREE.Vector2(0.22, 0),
      new THREE.Vector2(0.12, 0.14),
      new THREE.Vector2(0.28, 0.5),
      new THREE.Vector2(0.24, 0.54),
      new THREE.Vector2(0.18, 0.26),
      new THREE.Vector2(0.0, 0.22),
    ], 18)), brassMat);
    cup.position.y = 0.3;
    cup.castShadow = true;
    trophyGroup.add(cup);
  }
  group.add(trophyGroup);

  // Theme ladders
  theme.ladders.forEach((lad) => {
    group.add(buildLadder3D(lad, teakTex, bambooTex, disposables));
  });

  // 4 Corner Stone Lanterns / Braziers matching the theme
  const lanternLights: THREE.PointLight[] = [];
  const emberMat = track(
    new THREE.MeshBasicMaterial({ color: theme.lanternEmber })
  );
  const lanternPositions: [number, number][] = [
    [-10.4, -10.4],
    [10.4, -10.4],
    [-10.4, 10.4],
    [10.4, 10.4],
  ];

  lanternPositions.forEach(([lx, lz], i) => {
    const lg = new THREE.Group();
    lg.position.set(lx, -0.68, lz);

    const base = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.32, 1.15)), stoneMat);
    base.position.y = 0.16;
    const pillar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.32, 1.65, 8)), stoneMat);
    pillar.position.y = 1.1;
    pillar.castShadow = true;
    const firebox = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.52, 0.56)), emberMat);
    firebox.position.y = 2.15;
    const roof = new THREE.Mesh(track(new THREE.ConeGeometry(0.95, 0.65, 4)), stoneMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.68;
    roof.castShadow = true;

    lg.add(base, pillar, firebox, roof);
    group.add(lg);

    if (i < 2) {
      const pLight = new THREE.PointLight(theme.lanternColor, 4.5, 16, 1.8);
      pLight.position.set(lx, 1.65, lz);
      group.add(pLight);
      lanternLights.push(pLight);
    }
  });

  // Natural perimeter instanced rocks tailored to board theme
  const rockGeo = track(new THREE.DodecahedronGeometry(0.75, 0));
  const rockMat = track(new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.02 }));
  const rockCount = 28;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < rockCount; i++) {
    const a = (i / rockCount) * Math.PI * 2 + Math.random() * 0.15;
    const r = 13.5 + Math.random() * 14;
    dummy.position.set(Math.cos(a) * r, -0.5 + Math.random() * 0.18, Math.sin(a) * r);
    const s = 0.65 + Math.random() * 1.15;
    dummy.scale.set(s * (0.9 + Math.random() * 0.4), s * 0.55, s);
    dummy.rotation.set(Math.random(), Math.random() * Math.PI, Math.random());
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    if (theme.id === 'istana_pasir') {
      c.setHSL(0.09 + Math.random() * 0.04, 0.35, 0.42 + Math.random() * 0.18);
    } else if (theme.id === 'samudra_karst') {
      c.setHSL(0.49 + Math.random() * 0.06, 0.12, 0.48 + Math.random() * 0.16);
    } else if (theme.id === 'kawah_vulkanik') {
      c.setHSL(0.03 + Math.random() * 0.04, 0.15, 0.14 + Math.random() * 0.12);
    } else {
      c.setHSL(0.11 + Math.random() * 0.05, 0.08, 0.24 + Math.random() * 0.14);
    }
    rockInst.setColorAt(i, c);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  // Tropical foliage / desert palms / coral spires / basalt shards
  const leafGeo = track(new THREE.ConeGeometry(0.55, 2.2, 5));
  const leafMat = track(new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.02 }));
  const frondCount = 96;
  const frondInst = new THREE.InstancedMesh(leafGeo, leafMat, frondCount);
  for (let i = 0; i < frondCount; i++) {
    const cluster = i % 16;
    const baseAngle = (cluster / 16) * Math.PI * 2;
    const baseR = 13.2 + (cluster % 3) * 2.4;
    const cx = Math.cos(baseAngle) * baseR;
    const cz = Math.sin(baseAngle) * baseR;
    const fanAngle = ((i % 6) / 6) * Math.PI * 2;
    dummy.position.set(cx + Math.cos(fanAngle) * 0.45, 0.1, cz + Math.sin(fanAngle) * 0.45);
    dummy.rotation.set(theme.id === 'kawah_vulkanik' ? 0.22 : 0.58 + Math.random() * 0.35, fanAngle, 0.1);
    const sc = 0.75 + Math.random() * 0.55;
    dummy.scale.set(sc, sc * 1.15, sc * 0.38);
    dummy.updateMatrix();
    frondInst.setMatrixAt(i, dummy.matrix);
    if (theme.id === 'istana_pasir') {
      c.setHSL(0.2 + Math.random() * 0.06, 0.32, 0.28 + Math.random() * 0.14);
    } else if (theme.id === 'samudra_karst') {
      c.setHSL(0.45 + Math.random() * 0.14, 0.48, 0.34 + Math.random() * 0.18);
    } else if (theme.id === 'kawah_vulkanik') {
      c.setHSL(0.03 + Math.random() * 0.05, 0.65, 0.16 + Math.random() * 0.16);
    } else {
      c.setHSL(0.28 + Math.random() * 0.08, 0.42 + Math.random() * 0.2, 0.2 + Math.random() * 0.16);
    }
    frondInst.setColorAt(i, c);
  }
  frondInst.instanceMatrix.needsUpdate = true;
  if (frondInst.instanceColor) frondInst.instanceColor.needsUpdate = true;
  frondInst.computeBoundingSphere();
  group.add(frondInst);

  // 3D Dice resting on the front-right stone border pedestal (animates when rolled!)
  // Material order for BoxGeometry: +X, -X, +Y, -Y, +Z, -Z
  // Values mapped so top rotation matches rolled number cleanly:
  //   +X=3, -X=4, +Y=1, -Y=6, +Z=2, -Z=5
  const diceFaceOrder = [3, 4, 1, 6, 2, 5];
  const diceMats = diceFaceOrder.map((val) => {
    const tex = track(createDiceFaceTexture(val));
    return track(
      new THREE.MeshPhysicalMaterial({
        map: tex,
        roughness: 0.28,
        metalness: 0.04,
        clearcoat: 0.45,
        clearcoatRoughness: 0.22,
      })
    );
  });
  const diceMesh = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 1.18, 1.18)), diceMats);
  diceMesh.position.set(BOARD_HALF + 2.2, 0.15, 2.2);
  diceMesh.castShadow = true;
  diceMesh.receiveShadow = true;
  group.add(diceMesh);

  // Dice landing stone pad
  const dicePad = new THREE.Mesh(track(new THREE.CylinderGeometry(1.5, 1.65, 0.26, 24)), stoneMat);
  dicePad.position.set(BOARD_HALF + 2.2, -0.55, 2.2);
  dicePad.receiveShadow = true;
  group.add(dicePad);

  return {
    group,
    diceMesh,
    lanternLights,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
