import * as THREE from 'three';
import { ColliderBox } from './types';
import {
  createAsphaltTexture,
  createBrickStuccoTexture,
  createGrassTexture,
  createMarbleTexture,
  createSignTexture,
} from './textures';

export interface WorldRefs {
  colliders: ColliderBox[];
  fountainDrops: THREE.Mesh[];
  flags: THREE.Mesh[];
  beaconRing: THREE.Mesh;
  zafarwalCenter: THREE.Vector3;
  palaceCenter: THREE.Vector3;
}

export function buildWorld(scene: THREE.Scene, maxAnisotropy: number): WorldRefs {
  const colliders: ColliderBox[] = [];
  const fountainDrops: THREE.Mesh[] = [];
  const flags: THREE.Mesh[] = [];

  const pushBoxCollider = (cx: number, cz: number, w: number, d: number, pad = 0.25) => {
    colliders.push({
      minX: cx - w / 2 - pad,
      maxX: cx + w / 2 + pad,
      minZ: cz - d / 2 - pad,
      maxZ: cz + d / 2 + pad,
    });
  };

  // Shared PBR Materials
  const grassTex = createGrassTexture(maxAnisotropy);
  const asphaltTex = createAsphaltTexture(maxAnisotropy, true);
  const asphaltPlainTex = createAsphaltTexture(maxAnisotropy, false);
  const marbleTex = createMarbleTexture(maxAnisotropy, 10, 8);
  const palaceMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xf7f2e7,
    map: createMarbleTexture(maxAnisotropy, 3, 2),
    roughness: 0.34,
    metalness: 0.04,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xdca834,
    metalness: 0.88,
    roughness: 0.22,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: 0xe3d6be,
    roughness: 0.65,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x1e2128,
    metalness: 0.72,
    roughness: 0.35,
  });
  const woodDoorMat = new THREE.MeshStandardMaterial({
    color: 0x5c361d,
    roughness: 0.68,
  });
  const glassWinMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b6387,
    metalness: 0.65,
    roughness: 0.14,
    clearcoat: 0.8,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x2ba4d4,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.85,
  });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xc9c4b9, roughness: 0.8 });

  // 1. Expansive Ground Terrain (natural horizon extending far beyond playable area)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Soft distant hills around perimeter (no boxy walls!)
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x547843, roughness: 0.96 });
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2;
    const dist = 175 + (i % 3) * 28;
    const h = 10 + (i % 4) * 5;
    const r = 34 + (i % 3) * 14;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), hillMat);
    hill.scale.set(1.3, h / r, 1.0);
    hill.position.set(Math.cos(angle) * dist, -h * 0.15, Math.sin(angle) * dist);
    scene.add(hill);
  }

  // 2. Road Network (offset slightly on Y to avoid z-fighting)
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.82,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const roadPlainMat = new THREE.MeshStandardMaterial({
    map: asphaltPlainTex,
    roughness: 0.82,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  // Main North-South Avenue (Palace -> Zafarwal Chowk -> South Road)
  const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(14, 175), roadMat);
  mainRoad.rotation.x = -Math.PI / 2;
  mainRoad.position.set(0, 0.03, 56);
  mainRoad.receiveShadow = true;
  scene.add(mainRoad);

  // Sidewalks flanking main avenue
  for (const s of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 132), curbMat);
    sw.position.set(s * 8.6, 0.05, 42);
    sw.receiveShadow = true;
    scene.add(sw);
  }

  // East-West Zafarwal Bazaar Cross Road
  const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(176, 13), roadPlainMat);
  crossRoad.rotation.x = -Math.PI / 2;
  crossRoad.position.set(0, 0.035, 72);
  crossRoad.receiveShadow = true;
  scene.add(crossRoad);

  // Roundabout Rotary Asphalt Disc at Zafarwal Chowk
  const rotary = new THREE.Mesh(new THREE.CircleGeometry(19, 40), roadPlainMat);
  rotary.rotation.x = -Math.PI / 2;
  rotary.position.set(0, 0.042, 72);
  rotary.receiveShadow = true;
  scene.add(rotary);

  // 3. SHERU MAHAL (Grand Palace & Forecourt)
  const forecourt = new THREE.Mesh(
    new THREE.BoxGeometry(74, 0.1, 56),
    new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.36, metalness: 0.06 })
  );
  forecourt.position.set(0, 0.01, -50);
  forecourt.receiveShadow = true;
  scene.add(forecourt);

  // Royal Crimson & Gold Carpet leading up the palace stairs
  const carpet = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 28),
    new THREE.MeshStandardMaterial({ color: 0x8a1c22, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, 0.072, -37);
  scene.add(carpet);
  for (const s of [-1, 1]) {
    const border = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 28),
      new THREE.MeshStandardMaterial({ color: 0xdca834, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -3 })
    );
    border.rotation.x = -Math.PI / 2;
    border.position.set(s * 2.55, 0.074, -37);
    scene.add(border);
  }

  // Grand Palace Building (centered at z = -66)
  const palace = new THREE.Group();
  palace.position.set(0, 0.06, -66);
  scene.add(palace);

  // Elevated plinth & grand staircase
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(46, 1.4, 22), trimStoneMat);
  plinth.position.set(0, 0.7, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  palace.add(plinth);

  for (let i = 0; i < 4; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(14 + i * 0.6, 0.35, 1.1), palaceMarbleMat);
    step.position.set(0, 1.22 - i * 0.34, 11.4 + i * 1.0);
    step.receiveShadow = true;
    palace.add(step);
  }

  // Main Ground Floor & Upper Floor Facade
  const mainHall = new THREE.Mesh(new THREE.BoxGeometry(40, 10.5, 18), palaceMarbleMat);
  mainHall.position.set(0, 6.65, -1);
  mainHall.castShadow = true;
  mainHall.receiveShadow = true;
  palace.add(mainHall);

  // Gold horizontal cornice trims
  for (const y of [6.4, 11.95]) {
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(41.4, 0.55, 19.2), goldMat);
    cornice.position.set(0, y, -1);
    palace.add(cornice);
  }

  // Roofline parapet battlements
  for (let x = -19; x <= 19; x += 2.1) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.6), palaceMarbleMat);
    merlon.position.set(x, 12.6, 8.2);
    palace.add(merlon);
  }

  // Side Wings / Towers
  for (const s of [-1, 1]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(7.2, 14.5, 9.2), palaceMarbleMat);
    tower.position.set(s * 18.8, 8.65, 3.2);
    tower.castShadow = true;
    tower.receiveShadow = true;
    palace.add(tower);

    const tGold = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.5, 9.9), goldMat);
    tGold.position.set(s * 18.8, 16.0, 3.2);
    palace.add(tGold);

    // Side Golden Domes
    const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 3.0, 1.4, 18), trimStoneMat);
    domeBase.position.set(s * 18.8, 16.8, 3.2);
    palace.add(domeBase);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.9, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), goldMat);
    dome.position.set(s * 18.8, 17.5, 3.2);
    dome.castShadow = true;
    palace.add(dome);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.2, 10), goldMat);
    spire.position.set(s * 18.8, 21.1, 3.2);
    palace.add(spire);
  }

  // Central Majestic Golden Dome
  const cDrum = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.2, 2.4, 24), palaceMarbleMat);
  cDrum.position.set(0, 13.1, -1);
  cDrum.castShadow = true;
  palace.add(cDrum);

  const cRing = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.28, 10, 28), goldMat);
  cRing.rotation.x = Math.PI / 2;
  cRing.position.set(0, 14.3, -1);
  palace.add(cRing);

  const cDome = new THREE.Mesh(new THREE.SphereGeometry(6.0, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.62), goldMat);
  cDome.position.set(0, 14.7, -1);
  cDome.castShadow = true;
  palace.add(cDome);

  const cSpire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.6, 12), goldMat);
  cSpire.position.set(0, 21.9, -1);
  palace.add(cSpire);

  // Portico Columns & Central Archway
  for (const x of [-6.8, -4.4, 4.4, 6.8]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 8.8, 14), palaceMarbleMat);
    col.position.set(x, 5.8, 9.6);
    col.castShadow = true;
    palace.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.45, 1.3), goldMat);
    cap.position.set(x, 10.35, 9.6);
    palace.add(cap);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.45, 1.35), goldMat);
    base.position.set(x, 1.55, 9.6);
    palace.add(base);
  }
  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(16.2, 1.1, 4.2), palaceMarbleMat);
  porticoRoof.position.set(0, 11.0, 9.4);
  palace.add(porticoRoof);

  // "SHERU MAHAL" Signboard
  const mahalSignTex = createSignTexture('SHERU MAHAL', 'ROYAL RESIDENCE', '#141923', '#dca834', '#f9efd5', maxAnisotropy);
  const mahalSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 2.3),
    new THREE.MeshStandardMaterial({ map: mahalSignTex, roughness: 0.35 })
  );
  mahalSign.position.set(0, 10.95, 11.55);
  palace.add(mahalSign);

  // Grand double doors
  const door = new THREE.Mesh(new THREE.BoxGeometry(4.8, 5.6, 0.4), woodDoorMat);
  door.position.set(0, 4.2, 8.1);
  palace.add(door);
  const doorArch = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.28, 10, 20, Math.PI), goldMat);
  doorArch.position.set(0, 6.8, 8.15);
  palace.add(doorArch);

  // Palace arched windows
  for (const x of [-12.5, -9.2, 9.2, 12.5]) {
    for (const y of [4.2, 8.8]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.7, 0.25), glassWinMat);
      win.position.set(x, y, 8.1);
      palace.add(win);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.28, 0.38), goldMat);
      frame.position.set(x, y + 1.4, 8.15);
      palace.add(frame);
    }
  }

  // Flagpoles on palace roof
  for (const s of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 8), goldMat);
    pole.position.set(s * 11, 14.5, 6.5);
    palace.add(pole);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 1.35, 8, 2),
      new THREE.MeshStandardMaterial({ color: s === -1 ? 0x0b5d3b : 0x9b1d24, side: THREE.DoubleSide, roughness: 0.7 })
    );
    flag.position.set(s * 11 + 1.25, 16.4, 6.5);
    palace.add(flag);
    flags.push(flag);
  }

  pushBoxCollider(0, -66, 46, 22, 0.8);

  // Twin Marble Fountains flanking Palace Driveway
  for (const s of [-1, 1]) {
    const fx = s * 10.5;
    const fz = -46.5;
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.75, 18), palaceMarbleMat);
    basin.position.set(fx, 0.4, fz);
    basin.castShadow = true;
    basin.receiveShadow = true;
    scene.add(basin);

    const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.16, 18), waterMat);
    pool.position.set(fx, 0.74, fz);
    scene.add(pool);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 1.5, 12), palaceMarbleMat);
    stem.position.set(fx, 1.35, fz);
    scene.add(stem);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.45, 0.45, 14), goldMat);
    bowl.position.set(fx, 2.05, fz);
    scene.add(bowl);

    // Animated water jet droplets
    for (let j = 0; j < 6; j++) {
      const drop = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xb6ebff, emissive: 0x3da8d4, emissiveIntensity: 0.4, transparent: true, opacity: 0.85 })
      );
      drop.userData = { cx: fx, cz: fz, phase: (j / 6) * Math.PI * 2, angle: (j / 6) * Math.PI * 2 };
      drop.position.set(fx, 2.3, fz);
      scene.add(drop);
      fountainDrops.push(drop);
    }
    pushBoxCollider(fx, fz, 5.2, 5.2, 0.2);
  }

  // Palace Front Boundary Wall & Grand Open Gate Pillars (z = -22)
  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(24, 2.8, 1.2), palaceMarbleMat);
    wall.position.set(s * 24.5, 1.4, -22);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);
    pushBoxCollider(s * 24.5, -22, 24, 1.2, 0.2);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(24.4, 0.35, 1.5), goldMat);
    cap.position.set(s * 24.5, 2.95, -22);
    scene.add(cap);

    // Gate pillar
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.2, 2.4), palaceMarbleMat);
    pillar.position.set(s * 12, 3.1, -22);
    pillar.castShadow = true;
    scene.add(pillar);

    const pCap = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 10), goldMat);
    pCap.position.set(s * 12, 6.7, -22);
    scene.add(pCap);
    pushBoxCollider(s * 12, -22, 2.5, 2.5, 0.25);

    // Swung-open ornate iron gate leaf
    const gate = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.8, 0.22), darkIronMat);
    gate.position.set(s * 12.2, 1.9, -25.1);
    gate.rotation.y = Math.PI / 2;
    scene.add(gate);
  }

  // Side Palace Walls
  for (const s of [-1, 1]) {
    const swall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.8, 56), palaceMarbleMat);
    swall.position.set(s * 36.5, 1.4, -50);
    swall.castShadow = true;
    scene.add(swall);
    pushBoxCollider(s * 36.5, -50, 1.4, 56, 0.2);
  }

  // 4. WELCOME TO ZAFARWAL ARCHWAY (spanning road at z = +34)
  const gateZ = 34;
  for (const s of [-1, 1]) {
    const archCol = new THREE.Mesh(new THREE.BoxGeometry(2.2, 9.2, 2.2), palaceMarbleMat);
    archCol.position.set(s * 9.2, 4.6, gateZ);
    archCol.castShadow = true;
    scene.add(archCol);
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.0, 2.8), goldMat);
    base.position.set(s * 9.2, 0.5, gateZ);
    scene.add(base);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 10), goldMat);
    finial.position.set(s * 9.2, 9.8, gateZ);
    scene.add(finial);
    pushBoxCollider(s * 9.2, gateZ, 2.4, 2.4, 0.25);
  }
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(21.2, 2.8, 2.4), palaceMarbleMat);
  archBeam.position.set(0, 8.6, gateZ);
  archBeam.castShadow = true;
  scene.add(archBeam);
  const archTrim = new THREE.Mesh(new THREE.BoxGeometry(21.8, 0.45, 2.7), goldMat);
  archTrim.position.set(0, 10.15, gateZ);
  scene.add(archTrim);

  const welcomeTex = createSignTexture('WELCOME TO ZAFARWAL', 'PUNJAB • DISTRICT NAROWAL', '#0f4c36', '#e2b342', '#fff7e0', maxAnisotropy);
  for (const dir of [1, -1]) {
    const sMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5, 2.4),
      new THREE.MeshStandardMaterial({ map: welcomeTex, roughness: 0.35 })
    );
    sMesh.position.set(0, 8.6, gateZ + dir * 1.24);
    if (dir === -1) sMesh.rotation.y = Math.PI;
    scene.add(sMesh);
  }

  // 5. ZAFARWAL CHOWK (Central Roundabout & Clock Tower Monument at z = +72)
  const chowkCenter = new THREE.Vector3(0, 0, 72);
  const islandCurb = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.1, 0.55, 28), palaceMarbleMat);
  islandCurb.position.set(0, 0.28, 72);
  islandCurb.receiveShadow = true;
  scene.add(islandCurb);

  const islandGrass = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 0.62, 28), new THREE.MeshStandardMaterial({ color: 0x3e7a34, roughness: 0.9 }));
  islandGrass.position.set(0, 0.3, 72);
  scene.add(islandGrass);

  // Flower bed ring
  const flowerColors = [0xe84a5f, 0xffc83b, 0xff7b29, 0xe84ad8];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const f = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: 0.85 })
    );
    f.position.set(Math.cos(a) * 5.1, 0.72, 72 + Math.sin(a) * 5.1);
    scene.add(f);
  }

  // Clock Tower / Monument Spire
  const monBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 3.6), palaceMarbleMat);
  monBase.position.set(0, 1.5, 72);
  monBase.castShadow = true;
  scene.add(monBase);
  const monShaft = new THREE.Mesh(new THREE.BoxGeometry(2.3, 7.2, 2.3), palaceMarbleMat);
  monShaft.position.set(0, 6.2, 72);
  monShaft.castShadow = true;
  scene.add(monShaft);
  const monGoldBand = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.45, 2.65), goldMat);
  monGoldBand.position.set(0, 9.8, 72);
  scene.add(monGoldBand);
  const monDome = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), goldMat);
  monDome.position.set(0, 10.2, 72);
  scene.add(monDome);
  const monSpire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 2.2, 8), goldMat);
  monSpire.position.set(0, 12.6, 72);
  scene.add(monSpire);

  // Clock faces on all 4 sides
  for (let i = 0; i < 4; i++) {
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.75, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffe4a8, emissiveIntensity: 0.35 })
    );
    const angle = (i * Math.PI) / 2;
    face.position.set(Math.sin(angle) * 1.18, 8.2, 72 + Math.cos(angle) * 1.18);
    face.rotation.y = angle;
    scene.add(face);
  }
  pushBoxCollider(0, 72, 13.5, 13.5, 0.3);

  // Soft Glowing Destination Beacon Ring (on ground north edge of Zafarwal Chowk)
  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(15.5, 17.0, 48),
    new THREE.MeshBasicMaterial({
      color: 0xffc83b,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beaconRing.rotation.x = -Math.PI / 2;
  beaconRing.position.set(0, 0.08, 72);
  scene.add(beaconRing);

  // 6. SURROUNDING SMALLER HOUSES (Flanking Palace Road & Town Residential Block)
  const buildHouse = (
    x: number,
    z: number,
    w: number,
    d: number,
    floors: number,
    wallColor: string,
    accentColor: string,
    rotY = 0
  ) => {
    const h = floors === 2 ? 6.4 : 3.7;
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    grp.rotation.y = rotY;

    const wallMat = new THREE.MeshStandardMaterial({
      map: createBrickStuccoTexture(maxAnisotropy, wallColor, accentColor),
      roughness: 0.85,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.72 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    // Rooftop parapet rim
    const roofRim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.55, d + 0.35), trimMat);
    roofRim.position.y = h + 0.25;
    grp.add(roofRim);

    // Classic rooftop water tank detail
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 1.05, 12),
      new THREE.MeshStandardMaterial({ color: 0x2d6aa6, roughness: 0.5 })
    );
    tank.position.set(w * 0.26, h + 1.0, -d * 0.24);
    grp.add(tank);

    // Front door & awning
    const dr = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 0.16), woodDoorMat);
    dr.position.set(0, 1.15, d / 2 + 0.05);
    grp.add(dr);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.9), trimMat);
    awning.position.set(0, 2.5, d / 2 + 0.4);
    grp.add(awning);

    // Windows
    for (const s of [-1, 1]) {
      for (let f = 0; f < floors; f++) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.15, 0.14), glassWinMat);
        win.position.set(s * (w * 0.28), 2.0 + f * 2.8, d / 2 + 0.05);
        grp.add(win);
      }
    }

    // Small low courtyard wall in front
    const fence = new THREE.Mesh(new THREE.BoxGeometry(w + 2.2, 0.9, 0.35), trimMat);
    fence.position.set(0, 0.45, d / 2 + 2.1);
    grp.add(fence);

    scene.add(grp);
    const effW = Math.abs(Math.sin(rotY)) > 0.5 ? d : w;
    const effD = Math.abs(Math.sin(rotY)) > 0.5 ? w : d;
    pushBoxCollider(x, z, effW, effD, 0.35);
  };

  // Houses beside the palace & along avenue to Zafarwal
  const houseSpecs: [number, number, number, number, number, string, string, number][] = [
    // West flank near palace
    [-23, -6, 9, 8, 1, '#f0dec4', '#b86a3a', Math.PI / 2],
    [-23, 8, 8.5, 7.5, 2, '#d8e3cf', '#4f7a53', Math.PI / 2],
    [-23, 21, 9, 8, 1, '#eed0be', '#9e4c36', Math.PI / 2],
    [-38, -2, 8.5, 8, 2, '#efe7d6', '#7d694b', 0],
    [-38, 16, 9, 7.5, 1, '#e6d8c3', '#a66238', 0],
    // East flank near palace
    [23, -6, 9, 8, 2, '#efe0c8', '#a15d38', -Math.PI / 2],
    [23, 8, 8.5, 7.5, 1, '#d8e0e6', '#466a88', -Math.PI / 2],
    [23, 21, 9, 8, 1, '#f2e4c9', '#b8823c', -Math.PI / 2],
    [38, -2, 8.5, 8, 1, '#e5dcd1', '#8a5240', 0],
    [38, 16, 9, 7.5, 2, '#d9e3d5', '#4b7a5e', 0],
    // South of Zafarwal Road residential cluster
    [28, 96, 9, 8, 2, '#efd6bf', '#9b4f38', Math.PI],
    [42, 96, 8.5, 7.5, 1, '#e8e2d0', '#6d7a55', Math.PI],
    [28, 112, 9, 8, 1, '#dbe2e8', '#4d6f8a', Math.PI],
  ];
  for (const spec of houseSpecs) {
    buildHouse(...spec);
  }

  // 7. ZAFARWAL BAZAAR SHOPS (lining East/West avenue around z = +72)
  const buildShop = (
    x: number,
    z: number,
    title: string,
    sub: string,
    wallHex: string,
    awningHex: string,
    rotY: number
  ) => {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    grp.rotation.y = rotY;

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 4.8, 6.8),
      new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.85 })
    );
    body.position.y = 2.4;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    // Colorful angled shop awning
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(8.0, 0.18, 2.2),
      new THREE.MeshStandardMaterial({ color: awningHex, roughness: 0.72 })
    );
    awning.position.set(0, 3.05, 4.2);
    awning.rotation.x = 0.28;
    grp.add(awning);

    // Shop interior doorway & window
    const open = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 2.7, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: 0.9 })
    );
    open.position.set(0, 1.35, 3.42);
    grp.add(open);

    // Signboard
    const tex = createSignTexture(title, sub, '#19212c', awningHex, '#f9f2e1', maxAnisotropy);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.0, 1.55),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
    );
    sign.position.set(0, 4.05, 3.46);
    grp.add(sign);

    scene.add(grp);
    pushBoxCollider(x, z, 8.2, 6.8, 0.35);
  };

  buildShop(-30, 56, 'ZAFARWAL BAZAAR', 'MAIN MARKET', '#e8dbc6', '#c94a38', 0);
  buildShop(-44, 56, 'CHAI KHANA', 'PUNJAB TEA', '#ede2cd', '#227a52', 0);
  buildShop(30, 56, 'SHERU MOTORS', 'LUXURY CARS', '#dce1e8', '#dca834', 0);
  buildShop(44, 56, 'ROYAL BAKERY', 'FRESH SWEETS', '#f0dcd0', '#b84b6e', 0);
  buildShop(-58, 56, 'SUPER MART', 'ZAFARWAL CITY', '#dfeadb', '#35749e', 0);
  buildShop(58, 56, 'DESI KARAHI', 'FAMILY DINING', '#f0e2c8', '#d97228', 0);

  // 8. ZAFARWAL PARK (South-West of Chowk at x = -34, z = +102)
  const parkPad = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 26),
    new THREE.MeshStandardMaterial({ color: 0x3b7832, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  parkPad.rotation.x = -Math.PI / 2;
  parkPad.position.set(-34, 0.03, 102);
  parkPad.receiveShadow = true;
  scene.add(parkPad);

  const pond = new THREE.Mesh(new THREE.CircleGeometry(5.5, 24), waterMat);
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(-34, 0.06, 102);
  scene.add(pond);

  // Park Gazebo
  const gazeboBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.4, 8), palaceMarbleMat);
  gazeboBase.position.set(-45, 0.2, 98);
  scene.add(gazeboBase);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 8), palaceMarbleMat);
    p.position.set(-45 + Math.cos(a) * 2.6, 1.8, 98 + Math.sin(a) * 2.6);
    scene.add(p);
  }
  const gazRoof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.9, 8), goldMat);
  gazRoof.position.set(-45, 4.3, 98);
  scene.add(gazRoof);

  // 9. Streetlights lining Main Avenue & Palace Road
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2c2, emissive: 0xffd573, emissiveIntensity: 1.4 });
  for (let z = -12; z <= 108; z += 20) {
    if (Math.abs(z - 72) < 18) continue;
    for (const s of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.2, 8), darkIronMat);
      pole.position.set(s * 8.4, 3.1, z);
      pole.castShadow = true;
      scene.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), darkIronMat);
      arm.position.set(s * 7.8, 6.1, z);
      scene.add(arm);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), lampMat);
      globe.position.set(s * 7.1, 5.95, z);
      scene.add(globe);
    }
  }

  // 10. Instanced Shade Trees (Mango/Sheesham trees) framing Palace, Avenue & Horizon
  const treePositions: [number, number, number][] = [];
  // Palace courtyard corners
  for (const x of [-30, -24, 24, 30]) {
    treePositions.push([x, -28, 1.05]);
    treePositions.push([x, -42, 0.95]);
  }
  // Avenue decorative trees
  for (let z = -14; z <= 28; z += 14) {
    treePositions.push([-12.5, z, 0.9]);
    treePositions.push([12.5, z, 0.9]);
  }
  // Park trees
  treePositions.push([-22, 94, 1.15], [-22, 110, 1.1], [-46, 110, 1.2], [-34, 114, 1.05], [-48, 92, 0.95]);
  // Lush outer Punjab grove ring (natural horizon framing)
  for (let i = 0; i < 110; i++) {
    const angle = (i / 110) * Math.PI * 2 + (i % 3) * 0.04;
    const dist = 78 + (i % 5) * 16 + Math.sin(i * 3.1) * 10;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist + 15;
    // Keep roads & palace clear
    if (Math.abs(tx) < 15 && tz > -90 && tz < 140) continue;
    if (Math.abs(tz - 72) < 15 && Math.abs(tx) < 95) continue;
    if (Math.abs(tx) < 42 && tz < -16 && tz > -88) continue;
    treePositions.push([tx, tz, 0.85 + ((i * 17) % 10) * 0.06]);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.44, 3.6, 8);
  trunkGeo.translate(0, 1.8, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.92 });
  const canopyGeo = new THREE.DodecahedronGeometry(2.35, 1);
  canopyGeo.translate(0, 4.7, 0);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x3b7a32, roughness: 0.88 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);
  trunks.castShadow = true;
  canopies.castShadow = true;
  canopies.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  treePositions.forEach(([x, z, s], idx) => {
    dummy.position.set(x, 0, z);
    dummy.rotation.y = idx * 1.1;
    dummy.scale.set(s, s * (0.9 + (idx % 3) * 0.12), s);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    canopies.setMatrixAt(idx, dummy.matrix);
    tint.setHSL(0.29 + ((idx % 5) - 2) * 0.015, 0.44, 0.34 + ((idx % 4) * 0.035));
    canopies.setColorAt(idx, tint);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  scene.add(trunks);
  scene.add(canopies);

  return {
    colliders,
    fountainDrops,
    flags,
    beaconRing,
    zafarwalCenter: chowkCenter,
    palaceCenter: new THREE.Vector3(0, 0, -56),
  };
}
