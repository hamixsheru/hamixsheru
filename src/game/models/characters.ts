import * as THREE from 'three';

export type AnimalSpecies = 'lion' | 'lionCub' | 'wolf' | 'bull' | 'tiger' | 'bear' | 'fox' | 'stag';

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  walkPhase: number;
  height: number;
}

export interface CharacterOptions {
  species: AnimalSpecies;
  suitColor: number;
  shirtColor: number;
  tieColor?: number;
  pantsColor: number;
  shoeColor?: number;
  accentColor?: number;
  sunglasses?: boolean;
  earpiece?: boolean;
  scale?: number;
  isCub?: boolean;
  isKurta?: boolean;
  tigerTexture?: THREE.Texture;
  contactShadowTexture?: THREE.Texture;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addSunglasses(head: THREE.Group, width = 0.28, y = 0.05, z = 0.17): void {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x111318, metalness: 0.7, roughness: 0.25 });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x090b10,
    metalness: 0.85,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const half = width * 0.27;
  // Left & right lenses
  for (const side of [-1, 1]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(width * 0.42, 0.085, 0.028), frameMat);
    frame.position.set(side * half, y, z);
    head.add(frame);

    const lens = new THREE.Mesh(new THREE.BoxGeometry(width * 0.36, 0.068, 0.032), lensMat);
    lens.position.set(side * half, y, z + 0.004);
    head.add(lens);

    // Temple arm
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.22), frameMat);
    arm.position.set(side * (width * 0.48), y + 0.01, z - 0.1);
    head.add(arm);
  }
  // Bridge
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(width * 0.18, 0.022, 0.026), frameMat);
  bridge.position.set(0, y + 0.012, z + 0.004);
  head.add(bridge);
}

function buildAnimalHead(
  species: AnimalSpecies,
  sunglasses: boolean,
  earpiece: boolean,
  tigerTexture?: THREE.Texture
): THREE.Group {
  const head = new THREE.Group();
  const darkNoseMat = new THREE.MeshStandardMaterial({ color: 0x1b1514, roughness: 0.4, metalness: 0.08 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.3 });
  const eyePupilMat = new THREE.MeshStandardMaterial({ color: 0x18130f, roughness: 0.2 });

  const addEyes = (xOff: number, yOff: number, zOff: number, size = 0.032) => {
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8), eyeWhiteMat);
      w.position.set(s * xOff, yOff, zOff);
      head.add(w);
      const p = new THREE.Mesh(new THREE.SphereGeometry(size * 0.62, 8, 8), eyePupilMat);
      p.position.set(s * xOff, yOff, zOff + size * 0.55);
      head.add(p);
    }
  };

  if (species === 'lion' || species === 'lionCub') {
    const isCub = species === 'lionCub';
    const furColor = isCub ? 0xd8a24f : 0xcf943c;
    const muzzleColor = isCub ? 0xf2d7a4 : 0xe9cb96;
    const maneColor = isCub ? 0x8f5621 : 0x5c3312;
    const maneHighlight = 0x7b471a;

    const furMat = new THREE.MeshStandardMaterial({ color: furColor, roughness: 0.78 });
    const muzzleMat = new THREE.MeshStandardMaterial({ color: muzzleColor, roughness: 0.72 });
    const maneMat = new THREE.MeshStandardMaterial({ color: maneColor, roughness: 0.92 });
    const maneHiMat = new THREE.MeshStandardMaterial({ color: maneHighlight, roughness: 0.88 });

    // Layered regal mane for Sheru Bhai (smaller fluffy crown for cub)
    if (!isCub) {
      const maneCount = 12;
      for (let i = 0; i < maneCount; i++) {
        const angle = (i / maneCount) * Math.PI * 2;
        const lock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.145, 0),
          i % 2 === 0 ? maneMat : maneHiMat
        );
        lock.position.set(Math.cos(angle) * 0.19, Math.sin(angle) * 0.2 + 0.02, -0.045);
        lock.scale.set(1.0, 1.15, 0.85);
        lock.rotation.set(0.2, 0.3, angle);
        lock.castShadow = true;
        head.add(lock);
      }
      // Back crown mane volume
      const backMane = new THREE.Mesh(new THREE.DodecahedronGeometry(0.23, 1), maneMat);
      backMane.position.set(0, 0.03, -0.11);
      backMane.scale.set(1.05, 1.12, 0.9);
      backMane.castShadow = true;
      head.add(backMane);
    } else {
      // Cute cub tuft on top
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 7), maneMat);
      tuft.position.set(0, 0.22, 0.02);
      tuft.rotation.x = 0.25;
      head.add(tuft);
    }

    // Main lion skull
    const skull = new THREE.Mesh(new THREE.SphereGeometry(isCub ? 0.185 : 0.178, 16, 14), furMat);
    skull.scale.set(1.02, 1.0, 0.98);
    skull.castShadow = true;
    head.add(skull);

    // Sculpted lion snout & jaw
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.16), muzzleMat);
    snout.position.set(0, -0.04, 0.14);
    snout.castShadow = true;
    head.add(snout);

    const chin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.065, 0.12), muzzleMat);
    chin.position.set(0, -0.12, 0.13);
    head.add(chin);

    // Nose
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.055, 5), darkNoseMat);
    nose.rotation.x = Math.PI * 0.55;
    nose.position.set(0, -0.005, 0.225);
    head.add(nose);

    // Rounded ears peeking out of mane
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), furMat);
      ear.rotation.x = Math.PI / 2;
      ear.position.set(s * 0.145, 0.155, 0.02);
      head.add(ear);
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.045, 10), muzzleMat);
      inner.rotation.x = Math.PI / 2;
      inner.position.set(s * 0.145, 0.155, 0.025);
      head.add(inner);
    }

    // Cheek puffs
    for (const s of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), muzzleMat);
      cheek.position.set(s * 0.068, -0.06, 0.16);
      head.add(cheek);
    }

    // Fierce brow ridge for Sheru Bhai
    if (!isCub) {
      for (const s of [-1, 1]) {
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.022, 0.03), maneMat);
        brow.position.set(s * 0.072, 0.095, 0.155);
        brow.rotation.z = s * -0.18;
        head.add(brow);
      }
    }

    addEyes(0.072, 0.045, 0.145, isCub ? 0.034 : 0.028);
    if (sunglasses) addSunglasses(head, 0.28, 0.045, 0.175);
  } else if (species === 'wolf') {
    const coat = new THREE.MeshStandardMaterial({ color: 0x616975, roughness: 0.8 });
    const light = new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.78 });
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), coat);
    skull.scale.set(0.95, 0.96, 1.04);
    skull.castShadow = true;
    head.add(skull);

    // Long wolf snout
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.22), coat);
    snout.position.set(0, -0.035, 0.18);
    head.add(snout);
    const snoutTip = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.04, 0.18), light);
    snoutTip.position.set(0, -0.08, 0.16);
    head.add(snoutTip);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), darkNoseMat);
    nose.position.set(0, -0.015, 0.29);
    head.add(nose);

    // Sharp tall wolf ears
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 6), coat);
      ear.position.set(s * 0.11, 0.19, -0.01);
      ear.rotation.z = s * -0.18;
      ear.castShadow = true;
      head.add(ear);
    }
    addEyes(0.068, 0.045, 0.135, 0.025);
    if (sunglasses) addSunglasses(head, 0.26, 0.045, 0.165);
  } else if (species === 'bull') {
    const hide = new THREE.MeshStandardMaterial({ color: 0x4d3426, roughness: 0.75 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xe6dbc3, roughness: 0.4 });
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xd4a438, metalness: 0.88, roughness: 0.22 });

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.28, 0.28), hide);
    skull.castShadow = true;
    head.add(skull);

    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.13, 0.15), new THREE.MeshStandardMaterial({ color: 0x2b1e18, roughness: 0.65 }));
    muzzle.position.set(0, -0.065, 0.17);
    head.add(muzzle);

    // Brass nose ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.008, 8, 16), ringMat);
    ring.position.set(0, -0.095, 0.25);
    head.add(ring);

    // Curved horns
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 10), hornMat);
      horn.position.set(s * 0.2, 0.15, 0.02);
      horn.rotation.z = s * -1.15;
      horn.rotation.x = 0.25;
      horn.castShadow = true;
      head.add(horn);
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.045, 0.03), hide);
      ear.position.set(s * 0.18, 0.04, 0.0);
      head.add(ear);
    }
    addEyes(0.088, 0.055, 0.13, 0.025);
    if (sunglasses) addSunglasses(head, 0.29, 0.055, 0.165);
  } else if (species === 'tiger') {
    const tigerMat = new THREE.MeshStandardMaterial({
      color: tigerTexture ? 0xffffff : 0xe07b28,
      map: tigerTexture,
      roughness: 0.78,
    });
    const cream = new THREE.MeshStandardMaterial({ color: 0xf6e6cb, roughness: 0.78 });
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.172, 16, 14), tigerMat);
    skull.scale.set(1.06, 0.98, 0.96);
    skull.castShadow = true;
    head.add(skull);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.14), cream);
    snout.position.set(0, -0.04, 0.135);
    head.add(snout);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.05, 5), new THREE.MeshStandardMaterial({ color: 0x3b221e, roughness: 0.45 }));
    nose.rotation.x = Math.PI * 0.55;
    nose.position.set(0, -0.005, 0.21);
    head.add(nose);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.035, 10), tigerMat);
      ear.rotation.x = Math.PI / 2;
      ear.position.set(s * 0.14, 0.145, 0.02);
      head.add(ear);
      const ruff = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.1, 6), cream);
      ruff.position.set(s * 0.165, -0.04, 0.06);
      ruff.rotation.z = s * -1.4;
      head.add(ruff);
    }
    addEyes(0.07, 0.045, 0.14, 0.026);
    if (sunglasses) addSunglasses(head, 0.28, 0.045, 0.168);
  } else if (species === 'bear') {
    const fur = new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.88 });
    const snoutMat = new THREE.MeshStandardMaterial({ color: 0xc2986b, roughness: 0.78 });
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12), fur);
    skull.scale.set(1.04, 1.0, 0.98);
    skull.castShadow = true;
    head.add(skull);

    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), snoutMat);
    snout.scale.set(1.05, 0.78, 1.1);
    snout.position.set(0, -0.04, 0.15);
    head.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), darkNoseMat);
    nose.position.set(0, -0.012, 0.24);
    head.add(nose);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), fur);
      ear.position.set(s * 0.14, 0.155, -0.01);
      head.add(ear);
    }
    addEyes(0.07, 0.045, 0.15, 0.024);
    if (sunglasses) addSunglasses(head, 0.27, 0.045, 0.175);
  } else if (species === 'fox') {
    const fur = new THREE.MeshStandardMaterial({ color: 0xc95e22, roughness: 0.8 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf4eee6, roughness: 0.78 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x231b17, roughness: 0.75 });
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.158, 14, 12), fur);
    skull.scale.set(1.05, 0.92, 0.95);
    skull.castShadow = true;
    head.add(skull);

    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.23, 8), white);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.035, 0.18);
    head.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), dark);
    nose.position.set(0, -0.032, 0.29);
    head.add(nose);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.17, 6), fur);
      ear.position.set(s * 0.105, 0.19, 0.0);
      ear.rotation.z = s * -0.22;
      head.add(ear);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 6), dark);
      tip.position.set(s * 0.125, 0.265, 0.0);
      tip.rotation.z = s * -0.22;
      head.add(tip);
    }
    addEyes(0.065, 0.04, 0.135, 0.025);
  } else {
    // stag
    const fur = new THREE.MeshStandardMaterial({ color: 0x9b7248, roughness: 0.82 });
    const antlerMat = new THREE.MeshStandardMaterial({ color: 0xcab087, roughness: 0.55 });
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), fur);
    skull.scale.set(0.92, 1.04, 1.05);
    skull.castShadow = true;
    head.add(skull);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.095, 0.18), fur);
    snout.position.set(0, -0.035, 0.165);
    head.add(snout);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), darkNoseMat);
    nose.position.set(0, -0.015, 0.255);
    head.add(nose);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.035), fur);
      ear.position.set(s * 0.16, 0.09, -0.01);
      ear.rotation.z = s * 0.35;
      head.add(ear);

      // Antler branches
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.26, 6), antlerMat);
      trunk.position.set(s * 0.095, 0.22, -0.02);
      trunk.rotation.z = s * -0.45;
      head.add(trunk);

      const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.013, 0.14, 6), antlerMat);
      tine.position.set(s * 0.16, 0.26, 0.03);
      tine.rotation.x = 0.65;
      head.add(tine);
    }
    addEyes(0.068, 0.04, 0.135, 0.025);
  }

  if (earpiece) {
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x16181f, roughness: 0.3, metalness: 0.5 });
    const bud = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 8), wireMat);
    bud.rotation.z = Math.PI / 2;
    bud.position.set(0.165, 0.0, -0.01);
    head.add(bud);
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 6), wireMat);
    coil.position.set(0.15, -0.08, -0.05);
    coil.rotation.z = 0.25;
    head.add(coil);
  }

  return head;
}

export function createAnimalCharacter(opts: CharacterOptions): CharacterRig {
  const scale = opts.scale ?? (opts.isCub ? 0.64 : 1.0);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const suitMat = new THREE.MeshStandardMaterial({
    color: opts.suitColor,
    roughness: 0.62,
    metalness: 0.06,
  });
  const shirtMat = new THREE.MeshStandardMaterial({ color: opts.shirtColor, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: opts.pantsColor, roughness: 0.68 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: opts.shoeColor ?? 0x15161a, roughness: 0.28, metalness: 0.25 });
  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.species === 'wolf' ? 0x5c636e : opts.species === 'bull' ? 0x4d3426 : opts.species === 'bear' ? 0x6b4528 : opts.species === 'fox' ? 0xc95e22 : 0xd49d4a,
    roughness: 0.75,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: opts.accentColor ?? 0xc89d3c,
    metalness: 0.72,
    roughness: 0.26,
  });

  // Grounded contact shadow disc
  if (opts.contactShadowTexture) {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({
        map: opts.contactShadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    shadow.name = 'contactShadow';
    root.add(shadow);
  }

  // Legs (pivot at hip y = 0.86)
  const makeLeg = (side: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.125, 0.86, 0);
    // Trouser leg
    addBox(leg, 0.185, 0.74, 0.195, pantsMat, 0, -0.37, 0);
    // Shoe
    addBox(leg, 0.19, 0.11, 0.28, shoeMat, 0, -0.805, 0.04);
    body.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Pelvis / Belt
  addBox(body, 0.44, 0.14, 0.25, pantsMat, 0, 0.9, 0);
  if (!opts.isKurta) {
    addBox(body, 0.45, 0.055, 0.26, new THREE.MeshStandardMaterial({ color: 0x1e1815, roughness: 0.35 }), 0, 0.95, 0);
    addBox(body, 0.08, 0.06, 0.03, accentMat, 0, 0.95, 0.135);
  }

  // Torso (Suit jacket or Kurta)
  if (opts.isKurta) {
    addBox(body, 0.48, 0.72, 0.26, suitMat, 0, 1.24, 0);
    // Contrast waistcoat overlay
    addBox(body, 0.49, 0.42, 0.275, new THREE.MeshStandardMaterial({ color: opts.shirtColor, roughness: 0.68 }), 0, 1.32, 0);
  } else {
    // Jacket main torso
    addBox(body, 0.5, 0.64, 0.27, suitMat, 0, 1.27, 0);
    // Crisp shirt V-front
    addBox(body, 0.16, 0.34, 0.04, shirtMat, 0, 1.4, 0.125);
    // Tie
    if (opts.tieColor !== undefined) {
      const tieMat = new THREE.MeshStandardMaterial({ color: opts.tieColor, roughness: 0.35, metalness: 0.1 });
      addBox(body, 0.055, 0.32, 0.05, tieMat, 0, 1.35, 0.132);
    }
    // Lapels
    for (const s of [-1, 1]) {
      const lapel = addBox(body, 0.085, 0.34, 0.04, opts.species === 'lion' ? accentMat : suitMat, s * 0.11, 1.4, 0.13);
      lapel.rotation.z = s * 0.18;
    }
    // Pocket square & suit buttons
    addBox(body, 0.075, 0.035, 0.02, new THREE.MeshStandardMaterial({ color: opts.tieColor ?? 0xd8a842, roughness: 0.4 }), 0.145, 1.43, 0.14);
    for (let i = 0; i < 2; i++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 8), accentMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, 1.15 - i * 0.085, 0.14);
      body.add(btn);
    }
  }

  // Shoulders pad silhouette
  addBox(body, 0.58, 0.12, 0.26, suitMat, 0, 1.54, 0);

  // Arms (pivot at shoulder y = 1.52)
  const makeArm = (side: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.325, 1.52, 0);
    // Sleeve
    addBox(arm, 0.155, 0.54, 0.16, suitMat, 0, -0.25, 0);
    // Shirt cuff
    addBox(arm, 0.145, 0.045, 0.15, shirtMat, 0, -0.53, 0);
    // Hand
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.125, 0.12), skinMat);
    hand.position.set(0, -0.60, 0.01);
    hand.castShadow = true;
    arm.add(hand);
    // Gold watch on Sheru's left wrist
    if (opts.species === 'lion' && side === -1) {
      addBox(arm, 0.15, 0.038, 0.155, accentMat, 0, -0.51, 0);
    }
    body.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 12), skinMat);
  neck.position.set(0, 1.63, 0);
  body.add(neck);

  // Animal Head pivot
  const head = buildAnimalHead(opts.species, !!opts.sunglasses, !!opts.earpiece, opts.tigerTexture);
  head.position.set(0, 1.82, 0.01);
  body.add(head);

  root.scale.setScalar(scale);

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    walkPhase: Math.random() * Math.PI * 2,
    height: 2.02 * scale,
  };
}

export function animateCharacter(
  rig: CharacterRig,
  dt: number,
  speed: number,
  elapsed: number,
  mode: 'idle' | 'talk' | 'wave' | 'point' | 'agree' = 'idle'
): void {
  const moving = speed > 0.25;
  if (moving) {
    const freq = Math.min(13, 6 + speed * 1.4);
    rig.walkPhase += dt * freq;
    const swing = Math.min(0.68, 0.22 + speed * 0.075);
    rig.leftLeg.rotation.x = Math.sin(rig.walkPhase) * swing;
    rig.rightLeg.rotation.x = -Math.sin(rig.walkPhase) * swing;
    rig.leftArm.rotation.x = -Math.sin(rig.walkPhase) * swing * 0.78;
    rig.rightArm.rotation.x = Math.sin(rig.walkPhase) * swing * 0.78;
    rig.leftArm.rotation.z = -0.06;
    rig.rightArm.rotation.z = 0.06;
    rig.body.position.y = Math.abs(Math.cos(rig.walkPhase)) * 0.045;
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0.03, 8, dt);
    rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, 0, 8, dt);
  } else {
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
    rig.body.position.y = Math.sin(elapsed * 2.1 + rig.walkPhase) * 0.014;

    if (mode === 'wave') {
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -2.55, 9, dt);
      rig.rightArm.rotation.z = Math.sin(elapsed * 10) * 0.28 + 0.3;
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.1, 8, dt);
      rig.leftArm.rotation.z = -0.1;
      rig.head.rotation.z = Math.sin(elapsed * 5) * 0.08;
      rig.body.position.y = Math.abs(Math.sin(elapsed * 6.5)) * 0.055;
    } else if (mode === 'point') {
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.55 + Math.sin(elapsed * 10) * 0.14, 10, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.12, 10, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.25, 8, dt);
      rig.leftArm.rotation.z = -0.22;
      rig.head.rotation.x = 0.08 + Math.sin(elapsed * 8) * 0.05;
    } else if (mode === 'agree') {
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.35, 8, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.35, 8, dt);
      rig.head.rotation.x = Math.sin(elapsed * 7) * 0.18;
      rig.head.rotation.z = 0;
    } else {
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 8, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0, 8, dt);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.05, 8, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.05, 8, dt);
      rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0, 8, dt);
      rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, Math.sin(elapsed * 1.3 + rig.walkPhase) * 0.03, 6, dt);
    }
  }
}

export function animateSeatedCharacter(
  rig: CharacterRig,
  dt: number,
  elapsed: number,
  isDriver: boolean,
  steerAngle: number,
  isSpeaking: boolean,
  lookTowardSide: number,
  gestureTimer: number
): void {
  // Natural seated posture: thighs forward, tucked in open cabin footwell
  rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -1.45, 14, dt);
  rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -1.45, 14, dt);

  // Subtle engine vibration & lively talking bounce
  const talkBounce = isSpeaking ? Math.abs(Math.sin(elapsed * 11)) * 0.045 : 0;
  rig.body.position.y = Math.sin(elapsed * 5.2 + rig.walkPhase) * 0.008 + talkBounce;

  if (isDriver) {
    // Driver grips the steering wheel with both hands, turning slightly with steerAngle
    const tossLift = gestureTimer > 0 ? Math.sin(Math.min(1, gestureTimer) * Math.PI) * 0.55 : 0;
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -1.08 + steerAngle * 0.35, 12, dt);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.22 - steerAngle * 0.25, 12, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(
      rig.rightArm.rotation.x,
      gestureTimer > 0 ? -1.45 - tossLift : -1.08 - steerAngle * 0.35,
      12,
      dt
    );
    rig.rightArm.rotation.z = THREE.MathUtils.damp(
      rig.rightArm.rotation.z,
      gestureTimer > 0 ? -0.58 : 0.22 - steerAngle * 0.25,
      12,
      dt
    );
  } else {
    // Chhota Sheru sits cheerfully in passenger seat, waving excitedly when speaking!
    const wave = isSpeaking ? -1.9 + Math.sin(elapsed * 13) * 0.32 : -0.58;
    const waveZ = isSpeaking ? 0.35 + Math.sin(elapsed * 11) * 0.22 : 0.14;
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, wave, 12, dt);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, waveZ, 12, dt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(
      rig.leftArm.rotation.x,
      isSpeaking ? -1.1 + Math.cos(elapsed * 10) * 0.18 : -0.55,
      12,
      dt
    );
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.14, 12, dt);
  }

  // Head turns naturally toward the road or toward each other when speaking
  const targetHeadY = isSpeaking ? lookTowardSide * 0.48 : lookTowardSide * 0.08 + steerAngle * 0.35;
  const targetHeadX = isSpeaking ? Math.sin(elapsed * 12) * 0.09 - 0.05 : 0.02;
  const targetHeadZ = isSpeaking ? Math.sin(elapsed * 8) * 0.07 : steerAngle * 0.14;

  rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, targetHeadY, 10, dt);
  rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, targetHeadX, 10, dt);
  rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, targetHeadZ, 10, dt);
}

