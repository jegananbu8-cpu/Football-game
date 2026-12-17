import * as THREE from 'three';
import {
  GOAL_DEPTH,
  GOAL_HALF_W,
  GOAL_HEIGHT,
  GOAL_WIDTH,
  PITCH_HALF_L,
  PITCH_HALF_W,
  PITCH_LENGTH,
  PITCH_WIDTH,
} from './constants';
import { createAdBoardTexture, createPitchTexture, createShadowTexture } from './textures';

export interface PlayerVisualRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  headGroup: THREE.Group;
  selectionRing: THREE.Mesh;
  jerseyMat: THREE.MeshStandardMaterial;
  shortsMat: THREE.MeshStandardMaterial;
  captainBand: THREE.Mesh;
}

export interface StadiumRig {
  root: THREE.Group;
  spectators: THREE.InstancedMesh;
  spectatorBasePositions: Float32Array;
  spectatorCount: number;
  cornerFlags: THREE.Mesh[];
  floodlightMaterials: THREE.MeshStandardMaterial[];
  shadowTex: THREE.CanvasTexture;
}

export function createPlayerRig(opts: {
  primaryColor: string;
  secondaryColor: string;
  skinColor: string;
  hairColor: string;
  isGoalie: boolean;
  isCaptain: boolean;
  shadowTex: THREE.CanvasTexture;
}): PlayerVisualRig {
  const root = new THREE.Group(); // pivoted at bottom-center y=0

  // Soft contact shadow disc at ground level
  const shadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: opts.shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.02;
  root.add(shadowMesh);

  // Active controlled-player indicator ring
  const ringGeo = new THREE.RingGeometry(0.56, 0.72, 28);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const selectionRing = new THREE.Mesh(ringGeo, ringMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.03;
  selectionRing.visible = false;
  root.add(selectionRing);

  // Articulated body container (for diving/tilting/jumping)
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const jerseyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.primaryColor),
    roughness: 0.72,
    metalness: 0.05,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.secondaryColor),
    roughness: 0.78,
    metalness: 0.04,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.skinColor),
    roughness: 0.65,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.hairColor),
    roughness: 0.88,
    metalness: 0.02,
  });
  const cleatMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.25,
  });

  // 1. Torso / Jersey (Primary silhouette)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.3), jerseyMat);
  torso.position.y = 1.16;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Collar trim accent
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.07, 12), shortsMat);
  collar.position.y = 1.48;
  bodyGroup.add(collar);

  // 2. Pelvis / Shorts
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 0.28), shortsMat);
  pelvis.position.y = 0.76;
  pelvis.castShadow = true;
  bodyGroup.add(pelvis);

  // 3. Head + Hair (composite)
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.66;
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.188, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.position.y = 0.02;
  headGroup.add(hairCap);
  bodyGroup.add(headGroup);

  // 4. Legs (Left & Right pivots at hip y=0.72)
  const makeLeg = (xOffset: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.72, 0);

    // Thigh (shorts)
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.09, 0.32, 10), shortsMat);
    thigh.position.y = -0.15;
    thigh.castShadow = true;
    pivot.add(thigh);

    // Lower leg / sock
    const sockMat = opts.isGoalie ? shortsMat : jerseyMat;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.32, 10), sockMat);
    shin.position.y = -0.44;
    shin.castShadow = true;
    pivot.add(shin);

    // Football boot / cleat
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.26), cleatMat);
    boot.position.set(0, -0.65, 0.05);
    boot.castShadow = true;
    pivot.add(boot);

    return pivot;
  };

  const leftLegPivot = makeLeg(-0.14);
  const rightLegPivot = makeLeg(0.14);
  bodyGroup.add(leftLegPivot, rightLegPivot);

  // 5. Arms (Left & Right pivots at shoulder y=1.38)
  const gloveMat = new THREE.MeshStandardMaterial({
    color: opts.isGoalie ? 0xfef08a : opts.skinColor,
    roughness: 0.45,
    metalness: 0.05,
  });

  const makeArm = (xOffset: number, withCaptainBand: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 1.38, 0);

    // Sleeve
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.22, 10), jerseyMat);
    sleeve.position.y = -0.08;
    pivot.add(sleeve);

    // Forearm
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.3, 10), skinMat);
    forearm.position.y = -0.32;
    pivot.add(forearm);

    // Hand / GK Glove
    const hand = new THREE.Mesh(
      new THREE.BoxGeometry(opts.isGoalie ? 0.13 : 0.09, 0.11, opts.isGoalie ? 0.13 : 0.09),
      opts.isGoalie ? gloveMat : skinMat
    );
    hand.position.y = -0.5;
    pivot.add(hand);

    if (withCaptainBand) {
      const bandMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.35,
        metalness: 0.3,
        emissive: 0x713f12,
        emissiveIntensity: 0.25,
      });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.07, 12), bandMat);
      band.position.y = -0.14;
      band.visible = opts.isCaptain;
      pivot.add(band);
      return { pivot, band };
    }

    return { pivot, band: null };
  };

  const leftArm = makeArm(-0.35, true);
  const rightArm = makeArm(0.35, false);
  bodyGroup.add(leftArm.pivot, rightArm.pivot);

  return {
    root,
    bodyGroup,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot: leftArm.pivot,
    rightArmPivot: rightArm.pivot,
    headGroup,
    selectionRing,
    jerseyMat,
    shortsMat,
    captainBand: leftArm.band!,
  };
}

export function createStadium(maxAnisotropy: number): StadiumRig {
  const root = new THREE.Group();

  // 1. Extended exterior stadium grounds (prevents any floating-void look)
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x0f2419,
    roughness: 0.95,
    metalness: 0.0,
  });
  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), groundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.05;
  outerGround.receiveShadow = true;
  root.add(outerGround);

  // Pitch perimeter apron (track/turf surround)
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x16422c,
    roughness: 0.88,
    metalness: 0.02,
  });
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(PITCH_WIDTH + 14, PITCH_LENGTH + 14), apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  apron.receiveShadow = true;
  root.add(apron);

  // 2. Main Football Pitch with crisp procedural lines
  const pitchTex = createPitchTexture(maxAnisotropy);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughness: 0.85,
    metalness: 0.02,
  });
  // Slight margin matches canvas margins (marginX/fieldW ~ 1.07)
  const pitchMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH_WIDTH * 1.105, PITCH_LENGTH * 1.079),
    pitchMat
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0;
  pitchMesh.receiveShadow = true;
  root.add(pitchMesh);

  // 3. Perimeter Advertising Boards
  const adTex = createAdBoardTexture(maxAnisotropy);
  const adMat = new THREE.MeshStandardMaterial({
    map: adTex,
    roughness: 0.45,
    metalness: 0.15,
    emissive: 0x0a192f,
    emissiveIntensity: 0.25,
  });

  const makeAdWall = (w: number, x: number, z: number, rotY: number) => {
    const texClone = adTex;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 1.05, 0.28), adMat);
    mesh.position.set(x, 0.52, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    void texClone;
    root.add(mesh);
  };
  makeAdWall(PITCH_WIDTH + 6, 0, -PITCH_HALF_L - 4.8, 0);
  makeAdWall(PITCH_WIDTH + 6, 0, PITCH_HALF_L + 4.8, Math.PI);
  makeAdWall(PITCH_LENGTH + 6, -PITCH_HALF_W - 4.5, 0, Math.PI / 2);
  makeAdWall(PITCH_LENGTH + 6, PITCH_HALF_W + 4.5, 0, -Math.PI / 2);

  // 4. Goals (at z = -PITCH_HALF_L and z = +PITCH_HALF_L)
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
    metalness: 0.55,
  });
  const netMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.7,
    wireframe: true,
    transparent: true,
    opacity: 0.45,
  });

  const buildGoal = (dir: -1 | 1) => {
    const g = new THREE.Group();
    const zLine = dir * PITCH_HALF_L;
    const zBack = zLine + dir * GOAL_DEPTH;
    const r = 0.09;

    // Left & Right uprights
    const postGeo = new THREE.CylinderGeometry(r, r, GOAL_HEIGHT, 12);
    const leftPost = new THREE.Mesh(postGeo, postMat);
    leftPost.position.set(-GOAL_HALF_W, GOAL_HEIGHT / 2, zLine);
    leftPost.castShadow = true;
    const rightPost = new THREE.Mesh(postGeo, postMat);
    rightPost.position.set(GOAL_HALF_W, GOAL_HEIGHT / 2, zLine);
    rightPost.castShadow = true;

    // Crossbar
    const barGeo = new THREE.CylinderGeometry(r, r, GOAL_WIDTH + r * 2, 12);
    const crossbar = new THREE.Mesh(barGeo, postMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, GOAL_HEIGHT, zLine);
    crossbar.castShadow = true;

    // Back base frame & stanchions
    const backBar = new THREE.Mesh(barGeo, postMat);
    backBar.rotation.z = Math.PI / 2;
    backBar.position.set(0, 0.06, zBack);

    const sideBarGeo = new THREE.CylinderGeometry(0.06, 0.06, GOAL_DEPTH, 8);
    [-GOAL_HALF_W, GOAL_HALF_W].forEach((xSide) => {
      const sb = new THREE.Mesh(sideBarGeo, postMat);
      sb.rotation.x = Math.PI / 2;
      sb.position.set(xSide, 0.06, (zLine + zBack) / 2);
      g.add(sb);

      const topDiag = new THREE.Mesh(sideBarGeo, postMat);
      topDiag.rotation.x = Math.PI / 2;
      topDiag.position.set(xSide, GOAL_HEIGHT, (zLine + zBack) / 2);
      g.add(topDiag);

      const backPost = new THREE.Mesh(postGeo, postMat);
      backPost.scale.set(0.7, 1, 0.7);
      backPost.position.set(xSide, GOAL_HEIGHT / 2, zBack);
      g.add(backPost);
    });

    // Netting panels (back, top, left, right)
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_WIDTH, GOAL_HEIGHT, 18, 8), netMat);
    backNet.position.set(0, GOAL_HEIGHT / 2, zBack);
    if (dir === -1) backNet.rotation.y = Math.PI;

    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_WIDTH, GOAL_DEPTH, 18, 6), netMat);
    topNet.rotation.x = Math.PI / 2;
    topNet.position.set(0, GOAL_HEIGHT, (zLine + zBack) / 2);

    const leftNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HEIGHT, 6, 8), netMat);
    leftNet.rotation.y = Math.PI / 2;
    leftNet.position.set(-GOAL_HALF_W, GOAL_HEIGHT / 2, (zLine + zBack) / 2);

    const rightNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HEIGHT, 6, 8), netMat);
    rightNet.rotation.y = -Math.PI / 2;
    rightNet.position.set(GOAL_HALF_W, GOAL_HEIGHT / 2, (zLine + zBack) / 2);

    g.add(leftPost, rightPost, crossbar, backBar, backNet, topNet, leftNet, rightNet);
    root.add(g);
  };
  buildGoal(-1);
  buildGoal(1);

  // 5. Corner Flags
  const cornerFlags: THREE.Mesh[] = [];
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.2 });
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  [
    [-PITCH_HALF_W, -PITCH_HALF_L],
    [PITCH_HALF_W, -PITCH_HALF_L],
    [-PITCH_HALF_W, PITCH_HALF_L],
    [PITCH_HALF_W, PITCH_HALF_L],
  ].forEach(([cx, cz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.45, 8), poleMat);
    pole.position.set(cx, 0.72, cz);
    root.add(pole);

    const pennant = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.3, 4, 2), flagMat);
    pennant.position.set(cx + (cx < 0 ? 0.22 : -0.22), 1.28, cz);
    root.add(pennant);
    cornerFlags.push(pennant);
  });

  // 6. Stadium Tiered Stands & Roof Canopy
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.12,
  });
  const tierSeatMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.75,
    metalness: 0.08,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x0b1322,
    roughness: 0.4,
    metalness: 0.65,
    side: THREE.DoubleSide,
  });

  const buildStand = (
    length: number,
    depth: number,
    posX: number,
    posZ: number,
    rotY: number
  ) => {
    const stand = new THREE.Group();
    const steps = 6;
    for (let s = 0; s < steps; s++) {
      const riser = new THREE.Mesh(
        new THREE.BoxGeometry(length, 1.6, depth / steps),
        s % 2 === 0 ? concreteMat : tierSeatMat
      );
      riser.position.set(0, 0.8 + s * 1.45, -depth / 2 + (s + 0.5) * (depth / steps));
      riser.receiveShadow = true;
      stand.add(riser);
    }

    // Back wall
    const wall = new THREE.Mesh(new THREE.BoxGeometry(length, 12.5, 1.2), concreteMat);
    wall.position.set(0, 6.25, depth / 2 + 0.6);
    stand.add(wall);

    // Cantilevered stadium roof canopy
    const roof = new THREE.Mesh(new THREE.BoxGeometry(length + 2, 0.6, depth + 5), roofMat);
    roof.position.set(0, 13.8, 0.5);
    roof.rotation.x = 0.08;
    stand.add(roof);

    stand.position.set(posX, 0, posZ);
    stand.rotation.y = rotY;
    root.add(stand);
  };

  buildStand(PITCH_LENGTH + 8, 16, -PITCH_HALF_W - 14.5, 0, -Math.PI / 2);
  buildStand(PITCH_LENGTH + 8, 16, PITCH_HALF_W + 14.5, 0, Math.PI / 2);
  buildStand(PITCH_WIDTH + 10, 16, 0, -PITCH_HALF_L - 14.5, 0);
  buildStand(PITCH_WIDTH + 10, 16, 0, PITCH_HALF_L + 14.5, Math.PI);

  // 7. Animated InstancedMesh Spectators across the 4 stands
  const specGeo = new THREE.BoxGeometry(0.42, 0.72, 0.34);
  const specMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
    metalness: 0.05,
  });

  const positions: number[] = [];
  const colors: number[] = [];
  const palette = [
    new THREE.Color('#10b981'),
    new THREE.Color('#3b82f6'),
    new THREE.Color('#ef4444'),
    new THREE.Color('#f59e0b'),
    new THREE.Color('#e2e8f0'),
    new THREE.Color('#64748b'),
  ];

  const addStandCrowd = (
    length: number,
    depth: number,
    posX: number,
    posZ: number,
    rotY: number,
    spacing: number
  ) => {
    const steps = 6;
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    for (let s = 0; s < steps; s++) {
      const localY = 2.0 + s * 1.45;
      const localZ = -depth / 2 + (s + 0.5) * (depth / steps);
      for (let lx = -length / 2 + 2; lx <= length / 2 - 2; lx += spacing) {
        if (Math.random() < 0.14) continue; // realistic seat gaps
        const wx = posX + lx * cos + localZ * sin;
        const wz = posZ - lx * sin + localZ * cos;
        positions.push(wx, localY, wz);
        const c = palette[Math.floor(Math.random() * palette.length)];
        colors.push(c.r, c.g, c.b);
      }
    }
  };

  addStandCrowd(PITCH_LENGTH + 4, 16, -PITCH_HALF_W - 14.5, 0, -Math.PI / 2, 1.55);
  addStandCrowd(PITCH_LENGTH + 4, 16, PITCH_HALF_W + 14.5, 0, Math.PI / 2, 1.55);
  addStandCrowd(PITCH_WIDTH + 6, 16, 0, -PITCH_HALF_L - 14.5, 0, 1.55);
  addStandCrowd(PITCH_WIDTH + 6, 16, 0, PITCH_HALF_L + 14.5, Math.PI, 1.55);

  const spectatorCount = positions.length / 3;
  const spectators = new THREE.InstancedMesh(specGeo, specMat, spectatorCount);
  spectators.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const spectatorBasePositions = new Float32Array(positions);

  for (let i = 0; i < spectatorCount; i++) {
    dummy.position.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
    dummy.scale.set(1, 0.85 + Math.random() * 0.3, 1);
    dummy.updateMatrix();
    spectators.setMatrixAt(i, dummy.matrix);
    cTmp.setRGB(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]);
    spectators.setColorAt(i, cTmp);
  }
  spectators.instanceMatrix.needsUpdate = true;
  if (spectators.instanceColor) spectators.instanceColor.needsUpdate = true;
  spectators.computeBoundingSphere();
  root.add(spectators);

  // 8. 4 Corner Stadium Floodlight Towers
  const floodlightMaterials: THREE.MeshStandardMaterial[] = [];
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.4,
    metalness: 0.78,
  });

  const towerCoords: [number, number][] = [
    [-PITCH_HALF_W - 22, -PITCH_HALF_L - 22],
    [PITCH_HALF_W + 22, -PITCH_HALF_L - 22],
    [-PITCH_HALF_W - 22, PITCH_HALF_L + 22],
    [PITCH_HALF_W + 22, PITCH_HALF_L + 22],
  ];

  towerCoords.forEach(([tx, tz]) => {
    const tower = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 29, 8), steelMat);
    mast.position.y = 14.5;
    tower.add(mast);

    const headFrame = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.2, 0.8), steelMat);
    headFrame.position.y = 29;
    tower.add(headFrame);

    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    floodlightMaterials.push(lampMat);

    const lampBank = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.6), lampMat);
    lampBank.position.set(0, 29, 0.42);
    tower.add(lampBank);

    tower.position.set(tx, 0, tz);
    tower.lookAt(0, 12, 0);
    root.add(tower);
  });

  const shadowTex = createShadowTexture();

  return {
    root,
    spectators,
    spectatorBasePositions,
    spectatorCount,
    cornerFlags,
    floodlightMaterials,
    shadowTex,
  };
}
