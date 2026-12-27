import * as THREE from 'three';
import { CharacterAvatar } from '../types/game';
import { createContactShadowTexture, createOutfitTexture } from './proceduralTextures';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  ringMesh: THREE.Mesh;
  mouthMesh: THREE.Mesh;
  setExpression: (mode: 'happy' | 'panic' | 'dizzy') => void;
  dispose: () => void;
}

const sharedContactShadow = { tex: null as THREE.CanvasTexture | null };

function getShadowTex(): THREE.CanvasTexture {
  if (!sharedContactShadow.tex) {
    sharedContactShadow.tex = createContactShadowTexture();
  }
  return sharedContactShadow.tex;
}

/**
 * Builds a grounded, articulated standing 3D human character with custom hair,
 * clothing pattern, skin tone, accessories, and facial expressions.
 * Bottom-center pivot sits flush at y = 0.
 */
export function buildCharacter3D(
  avatar: CharacterAvatar,
  badgeColor: string
): CharacterRig {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(avatar.skinColor),
      roughness: 0.62,
      metalness: 0.02,
    })
  );

  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(avatar.hairColor),
      roughness: 0.85,
      metalness: 0.04,
    })
  );

  const shirtTex = track(createOutfitTexture(avatar.shirtColor, avatar.outfitStyle));
  const shirtMat = track(
    new THREE.MeshStandardMaterial({
      map: shirtTex,
      roughness: 0.82,
      metalness: 0.05,
    })
  );

  const pantsMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(avatar.pantsColor),
      roughness: 0.88,
      metalness: 0.03,
    })
  );

  const shoeMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(avatar.shoeColor),
      roughness: 0.42,
      metalness: 0.12,
    })
  );

  const accMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(avatar.accessoryColor),
      roughness: avatar.accessory === 'crown' ? 0.2 : 0.55,
      metalness: avatar.accessory === 'crown' ? 0.88 : 0.1,
    })
  );

  const darkFeatureMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x161210,
      roughness: 0.25,
      metalness: 0.05,
    })
  );

  const eyeWhiteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.18,
      metalness: 0.02,
    })
  );

  const beltMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2b1d14,
      roughness: 0.45,
      metalness: 0.22,
    })
  );

  // Feet / Legs (hip pivot at y = 0.44, bottom of shoe at y = 0)
  const makeLeg = (xOffset: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.44, 0);

    const thigh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.068, 0.058, 0.34, 12)),
      pantsMat
    );
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    legPivot.add(thigh);

    // Shoe base + rounded toe (bottom flush at y = -0.44)
    const shoeBase = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.115, 0.09, 0.17)),
      shoeMat
    );
    shoeBase.position.set(0, -0.395, 0.026);
    shoeBase.castShadow = true;
    legPivot.add(shoeBase);

    const shoeToe = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.058, 10, 8)),
      shoeMat
    );
    shoeToe.scale.set(0.98, 0.72, 1.05);
    shoeToe.position.set(0, -0.4, 0.105);
    shoeToe.castShadow = true;
    legPivot.add(shoeToe);

    return legPivot;
  };

  const leftLeg = makeLeg(-0.088);
  const rightLeg = makeLeg(0.088);
  bodyGroup.add(leftLeg, rightLeg);

  // Pelvis & belt
  const pelvis = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.155, 0.145, 0.12, 14)),
    pantsMat
  );
  pelvis.scale.set(1.08, 1, 0.78);
  pelvis.position.y = 0.48;
  pelvis.castShadow = true;
  bodyGroup.add(pelvis);

  const belt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.163, 0.16, 0.042, 14)),
    beltMat
  );
  belt.scale.set(1.08, 1, 0.8);
  belt.position.y = 0.535;
  bodyGroup.add(belt);

  const buckle = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.058, 0.048, 0.025)),
    track(new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.22 }))
  );
  buckle.position.set(0, 0.535, 0.13);
  bodyGroup.add(buckle);

  // Torso (slightly tapered chest for human silhouette)
  const torso = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.175, 0.152, 0.36, 16)),
    shirtMat
  );
  torso.scale.set(1.12, 1, 0.78);
  torso.position.y = 0.73;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Neck & Collar
  const collar = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.085, 0.022, 8, 16)),
    shirtMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.915;
  bodyGroup.add(collar);

  const neck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.056, 0.062, 0.09, 12)),
    skinMat
  );
  neck.position.y = 0.945;
  bodyGroup.add(neck);

  // Arms (shoulder pivot at y = 0.87)
  const makeArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.235, 0.87, 0);

    const shoulderCap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.066, 10, 8)),
      shirtMat
    );
    shoulderCap.castShadow = true;
    pivot.add(shoulderCap);

    const sleeve = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.06, 0.052, 0.18, 10)),
      shirtMat
    );
    sleeve.position.y = -0.09;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const forearm = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.048, 0.042, 0.18, 10)),
      skinMat
    );
    forearm.position.y = -0.25;
    forearm.castShadow = true;
    pivot.add(forearm);

    const hand = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.048, 10, 8)),
      skinMat
    );
    hand.position.y = -0.36;
    hand.castShadow = true;
    pivot.add(hand);

    return pivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyGroup.add(leftArm, rightArm);

  // Head Group (pivot at base of head)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.13, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.185, 18, 16)),
    skinMat
  );
  head.scale.set(0.95, 1.03, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  // Ears
  const earGeo = track(new THREE.SphereGeometry(0.04, 8, 8));
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.175, -0.01, 0);
  leftEar.scale.set(0.55, 0.9, 0.75);
  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(0.175, -0.01, 0);
  rightEar.scale.set(0.55, 0.9, 0.75);
  headGroup.add(leftEar, rightEar);

  // Nose
  const nose = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.026, 8, 8)),
    skinMat
  );
  nose.scale.set(0.9, 0.85, 1.25);
  nose.position.set(0, -0.015, 0.175);
  headGroup.add(nose);

  // Eyes
  const eyeGeo = track(new THREE.SphereGeometry(0.032, 10, 10));
  const pupilGeo = track(new THREE.SphereGeometry(0.018, 8, 8));
  const makeEye = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.035, 0.155);
    const white = new THREE.Mesh(eyeGeo, eyeWhiteMat);
    white.scale.set(0.9, 1.08, 0.55);
    const pupil = new THREE.Mesh(pupilGeo, darkFeatureMat);
    pupil.position.set(0, 0, 0.014);
    pupil.scale.set(0.9, 1.05, 0.65);
    g.add(white, pupil);
    return g;
  };
  headGroup.add(makeEye(-0.062), makeEye(0.062));

  // Eyebrows
  const browGeo = track(new THREE.BoxGeometry(0.056, 0.014, 0.016));
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.062, 0.082, 0.158);
  leftBrow.rotation.z = 0.08;
  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.062, 0.082, 0.158);
  rightBrow.rotation.z = -0.08;
  headGroup.add(leftBrow, rightBrow);

  // Mouth (morphs into O-shape when panicked/swallowed)
  const mouthMesh = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.032, 0.008, 6, 12, Math.PI)),
    darkFeatureMat
  );
  mouthMesh.rotation.z = Math.PI;
  mouthMesh.position.set(0, -0.068, 0.158);
  headGroup.add(mouthMesh);

  // Hair styles
  if (avatar.hairStyle !== 'bald') {
    const hairCap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.194, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      hairMat
    );
    hairCap.position.y = 0.012;
    hairCap.castShadow = true;
    headGroup.add(hairCap);

    if (avatar.hairStyle === 'spiky') {
      for (let i = 0; i < 6; i++) {
        const spike = new THREE.Mesh(track(new THREE.ConeGeometry(0.048, 0.12, 6)), hairMat);
        const angle = (i / 6) * Math.PI * 2;
        spike.position.set(Math.sin(angle) * 0.08, 0.19, Math.cos(angle) * 0.08);
        spike.rotation.set(Math.cos(angle) * 0.35, 0, -Math.sin(angle) * 0.35);
        headGroup.add(spike);
      }
    } else if (avatar.hairStyle === 'bun') {
      const bun = new THREE.Mesh(track(new THREE.SphereGeometry(0.085, 12, 10)), hairMat);
      bun.position.set(0, 0.14, -0.14);
      bun.castShadow = true;
      headGroup.add(bun);
    } else if (avatar.hairStyle === 'ponytail') {
      const tail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.055, 0.22, 10)), hairMat);
      tail.position.set(0, -0.02, -0.19);
      tail.rotation.x = 0.38;
      headGroup.add(tail);
    } else if (avatar.hairStyle === 'curly') {
      for (let i = 0; i < 8; i++) {
        const puff = new THREE.Mesh(track(new THREE.SphereGeometry(0.068, 8, 8)), hairMat);
        const a = (i / 8) * Math.PI * 2;
        puff.position.set(Math.cos(a) * 0.13, 0.11 + (i % 2) * 0.04, Math.sin(a) * 0.13);
        headGroup.add(puff);
      }
    }
  }

  // Accessories
  if (avatar.accessory === 'cap') {
    const capDome = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.205, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48)),
      accMat
    );
    capDome.position.y = 0.03;
    capDome.castShadow = true;
    const capBrim = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.18, 0.185, 0.022, 14, 1, false, -Math.PI * 0.4, Math.PI * 0.8)),
      accMat
    );
    capBrim.position.set(0, 0.055, 0.11);
    capBrim.rotation.x = 0.12;
    headGroup.add(capDome, capBrim);
  } else if (avatar.accessory === 'crown') {
    const band = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.155, 0.075, 12)), accMat);
    band.position.y = 0.195;
    headGroup.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const point = new THREE.Mesh(track(new THREE.ConeGeometry(0.038, 0.1, 4)), accMat);
      point.position.set(Math.sin(a) * 0.15, 0.275, Math.cos(a) * 0.15);
      headGroup.add(point);
    }
  } else if (avatar.accessory === 'headband') {
    const band = new THREE.Mesh(track(new THREE.TorusGeometry(0.184, 0.022, 8, 22)), accMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.095;
    headGroup.add(band);
  } else if (avatar.accessory === 'sunhat') {
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.34, 0.022, 20)), accMat);
    brim.position.y = 0.135;
    brim.castShadow = true;
    const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 0.18, 0.12, 16)), accMat);
    crown.position.y = 0.195;
    headGroup.add(brim, crown);
  } else if (avatar.accessory === 'glasses') {
    const frameMat = track(new THREE.MeshStandardMaterial({ color: 0x1e1b18, metalness: 0.7, roughness: 0.25 }));
    const lLens = new THREE.Mesh(track(new THREE.TorusGeometry(0.048, 0.008, 6, 16)), frameMat);
    lLens.position.set(-0.062, 0.035, 0.175);
    const rLens = new THREE.Mesh(track(new THREE.TorusGeometry(0.048, 0.008, 6, 16)), frameMat);
    rLens.position.set(0.062, 0.035, 0.175);
    const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.01, 0.01)), frameMat);
    bridge.position.set(0, 0.04, 0.175);
    headGroup.add(lLens, rLens, bridge);
  } else if (avatar.accessory === 'backpack') {
    const pack = new THREE.Mesh(track(new THREE.BoxGeometry(0.27, 0.28, 0.14)), accMat);
    pack.position.set(0, 0.74, -0.17);
    pack.castShadow = true;
    const flap = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.08, 0.155)), beltMat);
    flap.position.set(0, 0.85, -0.175);
    bodyGroup.add(pack, flap);
  }

  // Player color standing ring on the board tile
  const ringMesh = new THREE.Mesh(
    track(new THREE.RingGeometry(0.24, 0.31, 24)),
    track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(badgeColor),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    )
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.025;
  root.add(ringMesh);

  // Soft contact shadow grounded right under feet
  const contactShadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.75, 0.75)),
    track(
      new THREE.MeshBasicMaterial({
        map: getShadowTex(),
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      })
    )
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.012;
  root.add(contactShadow);

  // Apply height customization
  bodyGroup.scale.setScalar(avatar.scaleHeight || 1.0);

  const setExpression = (mode: 'happy' | 'panic' | 'dizzy') => {
    if (mode === 'panic') {
      mouthMesh.scale.set(0.9, 1.85, 1);
      mouthMesh.rotation.z = 0;
      leftBrow.rotation.z = -0.35;
      rightBrow.rotation.z = 0.35;
    } else if (mode === 'dizzy') {
      mouthMesh.scale.set(1.2, 0.5, 1);
      mouthMesh.rotation.z = 0.3;
      leftBrow.rotation.z = 0.28;
      rightBrow.rotation.z = -0.28;
    } else {
      mouthMesh.scale.set(1, 1, 1);
      mouthMesh.rotation.z = Math.PI;
      leftBrow.rotation.z = 0.08;
      rightBrow.rotation.z = -0.08;
    }
  };

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    ringMesh,
    mouthMesh,
    setExpression,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
