import * as THREE from 'three';

export interface VehicleRig {
  root: THREE.Group;
  body: THREE.Group;
  wheels: THREE.Mesh[];
  frontPivots: THREE.Group[];
  headlights: THREE.Mesh[];
  steeringWheel?: THREE.Group;
  driverSeat?: THREE.Group;
  passengerSeat?: THREE.Group;
  redBar?: THREE.Mesh;
  blueBar?: THREE.Mesh;
  redLight?: THREE.PointLight;
  blueLight?: THREE.PointLight;
  speed: number;
  steerAngle: number;
}

function makeWheel(radius: number, width: number, rimColor: number, caliperColor?: number): { group: THREE.Group; mesh: THREE.Mesh } {
  const group = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.85, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, metalness: 0.88, roughness: 0.22 });

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 20), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;

  // Alloy hub
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width + 0.025, 16), rimMat);
  hub.rotation.z = Math.PI / 2;
  tire.add(hub);

  // Spokes for clear wheel-spin feedback
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, radius * 1.15, 0.045), rimMat);
    spoke.rotation.x = (i / 5) * Math.PI;
    tire.add(spoke);
  }

  group.add(tire);

  if (caliperColor !== undefined) {
    const cal = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.55, radius * 0.42, radius * 0.34),
      new THREE.MeshStandardMaterial({ color: caliperColor, roughness: 0.35, metalness: 0.4 })
    );
    cal.position.set(0, 0.04, -radius * 0.32);
    group.add(cal);
  }

  return { group, mesh: tire };
}

export function createLamborghini(plateTexture?: THREE.Texture, shadowTexture?: THREE.Texture): VehicleRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Iconic Metallic Sunburst Gold-Amber Lamborghini Clearcoat Paint
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0ae18,
    metalness: 0.68,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.45, metalness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x111722,
    metalness: 0.85,
    roughness: 0.06,
    clearcoat: 1.0,
  });
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xfffbe8,
    emissive: 0xffe4a0,
    emissiveIntensity: 1.8,
    roughness: 0.1,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff221c,
    emissive: 0xff1e18,
    emissiveIntensity: 1.5,
    roughness: 0.15,
  });
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, metalness: 0.92, roughness: 0.2 });

  // Ground contact shadow
  if (shadowTexture) {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 5.6),
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.72 })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.025;
    root.add(sh);
  }

  // Open-Top Spyder Chassis Profile (low cabin beltline so Sheru & Beta are 100% visible!)
  const shape = new THREE.Shape();
  shape.moveTo(-2.32, 0.24); // rear bumper bottom
  shape.lineTo(2.26, 0.20);  // front splitter bottom
  shape.lineTo(2.42, 0.38);  // sharp nose tip
  shape.lineTo(1.38, 0.72);  // steep hood slope
  shape.lineTo(0.82, 0.84);  // windshield cowl
  shape.lineTo(-0.78, 0.84); // open cabin beltline!
  shape.lineTo(-1.05, 0.96); // rear deck buttress rise
  shape.lineTo(-1.95, 0.92); // engine deck fastback
  shape.lineTo(-2.38, 0.78); // rear decklip
  shape.lineTo(-2.38, 0.32);
  shape.closePath();

  const mainGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.92,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  // Center along Z=0 and orient nose toward +Z
  mainGeo.translate(0, 0, -0.96);
  mainGeo.rotateY(-Math.PI / 2);
  mainGeo.computeVertexNormals();

  const chassis = new THREE.Mesh(mainGeo, paintMat);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  body.add(chassis);

  // Lower carbon splitter & side skirts
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.09, 4.92), carbonMat);
  splitter.position.set(0, 0.22, -0.02);
  splitter.castShadow = true;
  body.add(splitter);

  // Sculpted front hood recess
  const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.04, 1.1), carbonMat);
  hoodStripe.position.set(0, 0.64, 1.56);
  hoodStripe.rotation.x = 0.32;
  body.add(hoodStripe);

  // Recessed Open Cockpit Floor & Side Sills
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3f291c, roughness: 0.72, metalness: 0.04 });
  const tanSeatMat = new THREE.MeshStandardMaterial({ color: 0xc89a66, roughness: 0.68, metalness: 0.04 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xdca834, metalness: 0.88, roughness: 0.2 });

  const cockpitRecess = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.26, 1.55), new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.85 }));
  cockpitRecess.position.set(0, 0.81, 0.05);
  body.add(cockpitRecess);

  // Side sculpted door sills rising around the open cockpit
  for (const s of [-1, 1]) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 1.62), paintMat);
    sill.position.set(s * 0.86, 0.90, 0.02);
    sill.castShadow = true;
    body.add(sill);

    // Sleek rear roll-bar / flying buttress behind each seat
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.036, 8, 16, Math.PI), carbonMat);
    hoop.position.set(s * 0.44, 1.05, -0.78);
    body.add(hoop);

    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.92), paintMat);
    buttress.position.set(s * 0.68, 0.98, -1.06);
    buttress.rotation.x = -0.16;
    buttress.castShadow = true;
    body.add(buttress);
  }

  // Luxury Center Console
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 1.38), leatherMat);
  consoleBox.position.set(0, 0.88, 0.14);
  body.add(consoleBox);

  // Dashboard
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.28, 0.48), new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.55 }));
  dash.position.set(0, 0.96, 0.72);
  body.add(dash);

  // Subtle glowing digital instrument cluster on right side (Pakistani RHD driver side +X)
  const cluster = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.12, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x0b1622, emissive: 0x22c5e6, emissiveIntensity: 0.65, roughness: 0.2 })
  );
  cluster.position.set(0.44, 1.02, 0.50);
  cluster.rotation.x = -0.2;
  body.add(cluster);

  // Luxury Bucket Seats (Driver on +X right side, Chhota Sheru on -X left side)
  for (const xSeat of [0.44, -0.44]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.52), tanSeatMat);
    cushion.position.set(xSeat, 0.84, -0.16);
    body.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.14), tanSeatMat);
    backrest.position.set(xSeat, 1.12, -0.46);
    backrest.rotation.x = -0.18;
    backrest.castShadow = true;
    body.add(backrest);

    const bolsterL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.24), leatherMat);
    bolsterL.position.set(xSeat - 0.26, 1.06, -0.34);
    bolsterL.rotation.x = -0.16;
    body.add(bolsterL);

    const bolsterR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.24), leatherMat);
    bolsterR.position.set(xSeat + 0.26, 1.06, -0.34);
    bolsterR.rotation.x = -0.16;
    body.add(bolsterR);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.12), leatherMat);
    headrest.position.set(xSeat, 1.46, -0.52);
    headrest.rotation.x = -0.12;
    body.add(headrest);
  }

  // Sport Steering Wheel (mounted in front of driver at +X)
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.44, 1.05, 0.36);
  steeringWheel.rotation.x = 0.42;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.26, 10), carbonMat);
  col.rotation.x = Math.PI / 2;
  col.position.z = 0.12;
  steeringWheel.add(col);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 10, 20), leatherMat);
  steeringWheel.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.035, 12), goldTrimMat);
  hub.rotation.x = Math.PI / 2;
  steeringWheel.add(hub);
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.15, 0.02), carbonMat);
    const ang = i * ((Math.PI * 2) / 3) - Math.PI / 2;
    sp.position.set(Math.cos(ang) * 0.075, Math.sin(ang) * 0.075, 0);
    sp.rotation.z = ang + Math.PI / 2;
    steeringWheel.add(sp);
  }
  body.add(steeringWheel);

  // Transparent Angled Open-Top Windshield & Carbon A-Pillars (crystal-clear view of Sheru!)
  const clearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff2ff,
    transparent: true,
    opacity: 0.22,
    roughness: 0.06,
    metalness: 0.1,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 0.04), clearGlassMat);
  windshield.position.set(0, 1.12, 0.72);
  windshield.rotation.x = -0.78;
  windshield.renderOrder = 3;
  body.add(windshield);

  for (const s of [-1, 1]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.62, 0.065), carbonMat);
    aPillar.position.set(s * 0.80, 1.12, 0.72);
    aPillar.rotation.x = -0.78;
    aPillar.castShadow = true;
    body.add(aPillar);
  }
  const topHeader = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.055, 0.065), carbonMat);
  topHeader.position.set(0, 1.32, 0.50);
  body.add(topHeader);

  // Seat Anchor Groups so characters ride cleanly inside with body suspension!
  const driverSeat = new THREE.Group();
  driverSeat.position.set(0.44, -0.06, -0.22);
  body.add(driverSeat);

  const passengerSeat = new THREE.Group();
  passengerSeat.position.set(-0.44, 0.30, -0.22);
  body.add(passengerSeat);

  // Rear engine louver slats (iconic Aventador style behind open cockpit)
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.035, 0.12), carbonMat);
    slat.position.set(0, 1.00 - i * 0.035, -1.16 - i * 0.22);
    slat.rotation.x = -0.12;
    body.add(slat);
  }

  // Aggressive side air intakes
  for (const s of [-1, 1]) {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.92), carbonMat);
    intake.position.set(s * 0.98, 0.56, -0.38);
    body.add(intake);

    // Side mirrors
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.14), paintMat);
    mirror.position.set(s * 1.1, 0.92, 0.62);
    body.add(mirror);
  }

  // Rear Wing Spoiler
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.06, 0.44), carbonMat);
  wing.position.set(0, 1.26, -2.18);
  wing.rotation.x = 0.12;
  wing.castShadow = true;
  body.add(wing);

  for (const s of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.26), carbonMat);
    pylon.position.set(s * 0.62, 1.07, -2.1);
    body.add(pylon);
    // Wing endplate
    const end = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.52), paintMat);
    end.position.set(s * 1.06, 1.25, -2.18);
    body.add(end);
  }

  // Sharp Y-shaped LED Headlights
  const headlights: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.075, 0.18), lightMat);
    hl.position.set(s * 0.72, 0.55, 2.21);
    hl.rotation.y = s * -0.3;
    hl.rotation.x = 0.25;
    body.add(hl);
    headlights.push(hl);

    // Taillight bars
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.085, 0.08), tailMat);
    tl.position.set(s * 0.68, 0.74, -2.41);
    body.add(tl);
  }

  // Rear diffuser & quad exhaust pipes
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.28, 0.16), carbonMat);
  diffuser.position.set(0, 0.36, -2.4);
  body.add(diffuser);
  for (const x of [-0.36, -0.18, 0.18, 0.36]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 12), exhaustMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(x, 0.38, -2.48);
    body.add(pipe);
  }

  // License plates
  if (plateTexture) {
    const pMat = new THREE.MeshStandardMaterial({ map: plateTexture, roughness: 0.35 });
    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.16), pMat);
    rearPlate.position.set(0, 0.56, -2.49);
    rearPlate.rotation.y = Math.PI;
    body.add(rearPlate);

    const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.14), pMat);
    frontPlate.position.set(0, 0.32, 2.47);
    body.add(frontPlate);
  }

  // Wide Supercar Wheels
  const wheels: THREE.Mesh[] = [];
  const frontPivots: THREE.Group[] = [];
  const wheelCoords: [number, number, number, boolean][] = [
    [-1.02, 0.38, 1.46, true],
    [1.02, 0.38, 1.46, true],
    [-1.04, 0.40, -1.42, false],
    [1.04, 0.40, -1.42, false],
  ];
  for (const [x, y, z, isFront] of wheelCoords) {
    const { group, mesh } = makeWheel(isFront ? 0.37 : 0.40, 0.32, 0xd8a832, 0xe02626);
    group.position.set(x, y, z);
    root.add(group);
    wheels.push(mesh);
    if (isFront) frontPivots.push(group);
  }

  return {
    root,
    body,
    wheels,
    frontPivots,
    headlights,
    steeringWheel,
    driverSeat,
    passengerSeat,
    speed: 0,
    steerAngle: 0,
  };
}

export function createProtocolSUV(plateTexture?: THREE.Texture, shadowTexture?: THREE.Texture): VehicleRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const blackMat = new THREE.MeshPhysicalMaterial({
    color: 0x14171d,
    metalness: 0.62,
    roughness: 0.24,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x262a33, roughness: 0.55, metalness: 0.3 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd9dde5, metalness: 0.92, roughness: 0.18 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0e14,
    metalness: 0.88,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c2, emissiveIntensity: 1.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff241c, emissive: 0xe61914, emissiveIntensity: 1.2 });

  if (shadowTexture) {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 6.2),
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.7 })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.025;
    root.add(sh);
  }

  // Lower body shell (commanding Land Cruiser / Prado VIP escort stance)
  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.92, 5.05), blackMat);
  lower.position.set(0, 0.92, 0);
  lower.castShadow = true;
  lower.receiveShadow = true;
  body.add(lower);

  // Tall cabin greenhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.84, 3.25), blackMat);
  cabin.position.set(0, 1.78, -0.45);
  cabin.castShadow = true;
  body.add(cabin);

  // Privacy tinted windows band
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.64, 0.08), glassMat);
  frontGlass.position.set(0, 1.76, 1.18);
  frontGlass.rotation.x = -0.15;
  body.add(frontGlass);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 0.08), glassMat);
  rearGlass.position.set(0, 1.76, -2.08);
  body.add(rearGlass);

  for (const s of [-1, 1]) {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 2.72), glassMat);
    sideGlass.position.set(s * 0.97, 1.76, -0.45);
    body.add(sideGlass);

    // Chrome side running boards
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 2.95), chromeMat);
    step.position.set(s * 1.08, 0.44, -0.1);
    body.add(step);

    // Roof rails
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.7), chromeMat);
    rail.position.set(s * 0.78, 2.24, -0.52);
    body.add(rail);
  }

  // Bold vertical chrome grille
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.5, 0.08), trimMat);
  grille.position.set(0, 1.02, 2.53);
  body.add(grille);
  for (let x = -0.5; x <= 0.5; x += 0.2) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.46, 0.11), chromeMat);
    bar.position.set(x, 1.02, 2.54);
    body.add(bar);
  }

  // Chrome bumpers
  const fBump = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.26, 0.24), trimMat);
  fBump.position.set(0, 0.54, 2.54);
  body.add(fBump);
  const rBump = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.26, 0.24), trimMat);
  rBump.position.set(0, 0.54, -2.54);
  body.add(rBump);

  // Rear mounted VIP spare wheel cover
  const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 18), blackMat);
  spare.rotation.x = Math.PI / 2;
  spare.position.set(0, 1.15, -2.62);
  body.add(spare);
  const spareRing = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.03, 8, 20), chromeMat);
  spareRing.position.set(0, 1.15, -2.74);
  body.add(spareRing);

  // Headlights & Taillights
  const headlights: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.1), headMat);
    hl.position.set(s * 0.82, 1.08, 2.53);
    body.add(hl);
    headlights.push(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.1), tailMat);
    tl.position.set(s * 0.88, 1.12, -2.53);
    body.add(tl);
  }

  // VVIP Protocol Roof Strobe Lightbar (Red & Blue flashing!)
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 0.26), trimMat);
  barBase.position.set(0, 2.24, 0.45);
  body.add(barBase);

  const redMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xff1111,
    emissiveIntensity: 0.2,
    roughness: 0.18,
  });
  const blueMat = new THREE.MeshStandardMaterial({
    color: 0x2277ff,
    emissive: 0x1166ff,
    emissiveIntensity: 0.2,
    roughness: 0.18,
  });
  const redBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.22), redMat);
  redBar.position.set(-0.32, 2.33, 0.45);
  body.add(redBar);

  const blueBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.22), blueMat);
  blueBar.position.set(0.32, 2.33, 0.45);
  body.add(blueBar);

  // License plate
  if (plateTexture) {
    const pMat = new THREE.MeshStandardMaterial({ map: plateTexture, roughness: 0.35 });
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.16), pMat);
    fp.position.set(0, 0.62, 2.68);
    body.add(fp);
    const rp = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.16), pMat);
    rp.position.set(0, 0.62, -2.68);
    rp.rotation.y = Math.PI;
    body.add(rp);
  }

  // Heavy SUV Wheels
  const wheels: THREE.Mesh[] = [];
  const frontPivots: THREE.Group[] = [];
  const coords: [number, number, number, boolean][] = [
    [-1.06, 0.46, 1.56, true],
    [1.06, 0.46, 1.56, true],
    [-1.06, 0.46, -1.56, false],
    [1.06, 0.46, -1.56, false],
  ];
  for (const [x, y, z, isFront] of coords) {
    const { group, mesh } = makeWheel(0.46, 0.32, 0xcfd5df);
    group.position.set(x, y, z);
    root.add(group);
    wheels.push(mesh);
    if (isFront) frontPivots.push(group);
  }

  return {
    root,
    body,
    wheels,
    frontPivots,
    headlights,
    redBar,
    blueBar,
    speed: 0,
    steerAngle: 0,
  };
}
