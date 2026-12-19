import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import {
  AnimalSpecies,
  CharacterRig,
  animateCharacter,
  animateSeatedCharacter,
  createAnimalCharacter,
} from './models/characters';
import { VehicleRig, createLamborghini, createProtocolSUV } from './models/vehicles';
import {
  createContactShadowTexture,
  createPlateTexture,
  createSkyDomeTexture,
  createTigerFurTexture,
} from './textures';
import {
  CameraMode,
  ColliderBox,
  HudSnapshot,
  MinimapEntity,
  SpeakerId,
  TouchInputState,
  VOICE_SEQUENCE,
} from './types';
import { WorldRefs, buildWorld } from './world';

// Pre-allocated math helpers (zero GC inside render loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _camTarget = new THREE.Vector3();

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function detectSoftwareGl(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

interface NpcWalker {
  rig: CharacterRig;
  waypoints: THREE.Vector2[];
  currentIdx: number;
  speed: number;
}

interface ProtocolUnit {
  vehicle: VehicleRig;
  homePos: THREE.Vector3;
  homeRot: number;
  formOffset: THREE.Vector2; // x = right, y = forward relative to Lamborghini
  flashPhase: number;
}

interface DollarBill {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class SheruGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private world: WorldRefs;
  private audio = new GameAudio();

  private sheru!: CharacterRig;
  private beta!: CharacterRig;
  private guards: { rig: CharacterRig; offset: THREE.Vector2 }[] = [];
  private lambo!: VehicleRig;
  private protocolUnits: ProtocolUnit[] = [];
  private npcs: NpcWalker[] = [];
  private dollarBills: DollarBill[] = [];
  private dollarGeo!: THREE.BoxGeometry;
  private dollarMat!: THREE.MeshStandardMaterial;
  private speakerHalo!: THREE.Mesh;
  private checkpoints: { group: THREE.Group; ring: THREE.Mesh; stack: THREE.Mesh; collected: boolean; x: number; z: number }[] = [];

  // Game State — starts seated inside the golden open-top Lamborghini with rear protocol ON!
  private betaFollow = true;
  private guardsFollow = true;
  private protocolActive = true;
  private inCar = true;
  private cameraMode: CameraMode = 'front34';
  private userLockedCamera = false;
  private visitedZafarwal = false;
  private score = 0;
  private missionComplete = false;
  private toastText: string | null = null;
  private toastTimer = 0;
  private tossGestureTimer = 0;

  // Free browser SpeechSynthesis voiceover state (zero API key, zero written Urdu)
  private voicePlaying = false;
  private voiceLoading = false;
  private activeSpeaker: SpeakerId | null = null;
  private voiceRunToken = 0;
  private dollarTimeoutId = 0;

  // Input State
  private keys = new Set<string>();
  private touch: TouchInputState = {
    forward: false,
    back: false,
    left: false,
    right: false,
    brake: false,
  };
  private orbitYaw = 0;
  private orbitPitch = 0.22;
  private orbitDist = 11.5;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Loop management
  private clock = new THREE.Clock();
  private elapsed = 0;
  private frameId = 0;
  private disposed = false;
  private hudEmitTimer = 0;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundResize: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: () => void;
  private boundWheel: (e: WheelEvent) => void;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  constructor(container: HTMLElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();

    // Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Scene & Atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xb9d7f0);
    this.scene.fog = new THREE.Fog(0xd8e4ee, 72, 240);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Sky Dome
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(280, 24, 16),
      new THREE.MeshBasicMaterial({ map: createSkyDomeTexture(), side: THREE.BackSide, fog: false })
    );
    this.scene.add(sky);

    // Camera — hero front-side 3/4 view showing both seated lions AND rear protocol convoy!
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(52, aspect, 0.2, 420);
    this.camera.position.set(5.4, 3.1, -13.5);
    this.camera.lookAt(0, 1.4, -24);

    // Studio 3-Point Warm/Cool Outdoor Lighting Rig
    const hemi = new THREE.HemisphereLight(0x9dc9f5, 0x6b5c42, 0.9);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 2.05);
    sun.position.set(48, 72, 36);
    if (!this.isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.width = 2048;
      sun.shadow.mapSize.height = 2048;
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 220;
      const d = 88;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.025;
    }
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0xaad0f5, 0.55);
    rim.position.set(-40, 28, -60);
    this.scene.add(rim);

    // Build World, Characters & Fleet
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = buildWorld(this.scene, maxAniso);
    this.buildEntities(maxAniso);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind Events
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundResize = this.handleResize.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundPointerUp = this.handlePointerUp.bind(this);
    this.boundWheel = this.handleWheel.bind(this);
    this.boundContextLost = (e: Event) => e.preventDefault();
    this.boundContextRestored = () => {};

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
    window.addEventListener('orientationchange', this.boundResize);
    this.renderer.domElement.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    this.renderer.domElement.addEventListener('wheel', this.boundWheel, { passive: true });
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.boundContextRestored);

    this.emitHud();
    this.tick();
  }

  private createDollarTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#2d8a4e';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#d4f5cf';
    ctx.lineWidth = 4;
    ctx.strokeRect(5, 5, 118, 54);
    ctx.fillStyle = '#e7ffdc';
    ctx.beginPath();
    ctx.arc(64, 32, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b5e32';
    ctx.font = 'bold 26px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 64, 33);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildEntities(maxAniso: number): void {
    const tigerTex = createTigerFurTexture(maxAniso);
    const contactTex = createContactShadowTexture();

    // Shared dollar bill assets
    this.dollarGeo = new THREE.BoxGeometry(0.28, 0.014, 0.13);
    this.dollarMat = new THREE.MeshStandardMaterial({
      map: this.createDollarTexture(),
      roughness: 0.45,
      metalness: 0.15,
    });

    // Subtle non-text golden halo ring hovering gently over active speaker
    this.speakerHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.028, 8, 24),
      new THREE.MeshStandardMaterial({
        color: 0xf5c842,
        emissive: 0xf5b822,
        emissiveIntensity: 1.6,
        roughness: 0.2,
      })
    );
    this.speakerHalo.rotation.x = Math.PI / 2;
    this.speakerHalo.visible = false;
    this.scene.add(this.speakerHalo);

    // 1. SHERU BHAI (Lion head + Royal White & Gold Pant-Coat Suit + Sunglasses)
    this.sheru = createAnimalCharacter({
      species: 'lion',
      suitColor: 0xf6f3eb,
      shirtColor: 0x1e222b,
      tieColor: 0xa61d24,
      pantsColor: 0xf2eee4,
      shoeColor: 0x141519,
      accentColor: 0xdca834,
      sunglasses: true,
      scale: 1.06,
      contactShadowTexture: contactTex,
    });

    // 2. BETA / CHHOTA SHERU (Lion cub head + mini smart suit)
    this.beta = createAnimalCharacter({
      species: 'lionCub',
      suitColor: 0x1c3d6e,
      shirtColor: 0xf8f6f0,
      tieColor: 0xd43b3b,
      pantsColor: 0x1a2638,
      shoeColor: 0xf2efe6,
      isCub: true,
      scale: 0.62,
      contactShadowTexture: contactTex,
    });

    // 3. 4 ANIMAL-HEADED BODYGUARDS (Black Pant-Coat Suits, Shades, Earpieces)
    const guardSpecs: { species: AnimalSpecies; offset: THREE.Vector2; startPos: THREE.Vector3 }[] = [
      { species: 'wolf', offset: new THREE.Vector2(-2.7, -1.8), startPos: new THREE.Vector3(-2.7, 0.06, -24.0) },
      { species: 'bull', offset: new THREE.Vector2(2.7, -1.8), startPos: new THREE.Vector3(2.7, 0.06, -24.0) },
      { species: 'tiger', offset: new THREE.Vector2(-4.4, -3.4), startPos: new THREE.Vector3(-4.4, 0.06, -26.0) },
      { species: 'bear', offset: new THREE.Vector2(4.4, -3.4), startPos: new THREE.Vector3(4.4, 0.06, -26.0) },
    ];
    for (const gs of guardSpecs) {
      const rig = createAnimalCharacter({
        species: gs.species,
        suitColor: 0x181b22,
        shirtColor: 0xf2f4f8,
        tieColor: 0x111318,
        pantsColor: 0x14161c,
        sunglasses: true,
        earpiece: true,
        scale: gs.species === 'bull' || gs.species === 'bear' ? 1.07 : 1.02,
        tigerTexture: gs.species === 'tiger' ? tigerTex : undefined,
        contactShadowTexture: contactTex,
      });
      rig.root.position.copy(gs.startPos);
      rig.root.visible = false; // Riding in protocol SUVs initially
      this.scene.add(rig.root);
      this.guards.push({ rig, offset: gs.offset });
    }

    // 4. SHERU BHAI'S OPEN-TOP GOLDEN LAMBORGHINI (facing straight down Zafarwal Road!)
    const lamboPlate = createPlateTexture('SHERU-01', true, maxAniso);
    this.lambo = createLamborghini(lamboPlate, contactTex);
    this.lambo.root.position.set(0, 0.05, -21.0);
    this.lambo.root.rotation.y = 0; // Facing +Z toward Zafarwal Gate & Town
    this.scene.add(this.lambo.root);

    // Seat BOTH Sheru Bhai & Chhota Sheru visibly inside the open-top Lamborghini!
    this.seatCharactersInCar();

    // 5. 4 VVIP PROTOCOL ESCORT SUVs — ALL TRAILING RIGHT BEHIND SHERU BHAI'S CAR!
    const protocolSpecs: { plate: string; home: THREE.Vector3; rot: number; form: THREE.Vector2 }[] = [
      { plate: 'VVIP-01', home: new THREE.Vector3(-12.5, 0.05, -34.0), rot: 0, form: new THREE.Vector2(-3.2, -7.2) },
      { plate: 'VVIP-02', home: new THREE.Vector3(12.5, 0.05, -34.0), rot: 0, form: new THREE.Vector2(3.2, -7.2) },
      { plate: 'VVIP-03', home: new THREE.Vector3(-16.5, 0.05, -41.5), rot: 0, form: new THREE.Vector2(-3.2, -14.2) },
      { plate: 'VVIP-04', home: new THREE.Vector3(16.5, 0.05, -41.5), rot: 0, form: new THREE.Vector2(3.2, -14.2) },
    ];
    protocolSpecs.forEach((ps, idx) => {
      const suv = createProtocolSUV(createPlateTexture(ps.plate, false, maxAniso), contactTex);
      // Spawn immediately behind Sheru's Lamborghini because protocolActive = true by default!
      suv.root.position.set(
        this.lambo.root.position.x + ps.form.x,
        0.05,
        this.lambo.root.position.z + ps.form.y
      );
      suv.root.rotation.y = 0;
      this.scene.add(suv.root);
      this.protocolUnits.push({
        vehicle: suv,
        homePos: ps.home.clone(),
        homeRot: ps.rot,
        formOffset: ps.form,
        flashPhase: idx * 1.4,
      });
    });

    // 6. ZAFARWAL ANIMAL-HEADED TOWNSPEOPLE
    const npcSpecs: {
      species: AnimalSpecies;
      suit: number;
      shirt: number;
      pants: number;
      waypoints: [number, number][];
    }[] = [
      { species: 'fox', suit: 0x266352, shirt: 0x1a1e24, pants: 0xf2ece0, waypoints: [[-22, 62], [-44, 62]] },
      { species: 'stag', suit: 0xe6dcc8, shirt: 0x5c3c24, pants: 0xe0d6c2, waypoints: [[22, 62], [44, 62]] },
      { species: 'tiger', suit: 0x3b5882, shirt: 0xd9a13b, pants: 0x252d3b, waypoints: [[-9.5, 16], [-9.5, 48]] },
      { species: 'bear', suit: 0x7d3a2c, shirt: 0x221d1a, pants: 0x3c342e, waypoints: [[9.5, 22], [9.5, 50]] },
      { species: 'bull', suit: 0x4b5b38, shirt: 0xe5d6bc, pants: 0x323928, waypoints: [[-26, 92], [-42, 92], [-42, 108], [-26, 108]] },
      { species: 'wolf', suit: 0x5b4a7a, shirt: 0xede6f5, pants: 0x2a2438, waypoints: [[20, 82], [44, 82]] },
    ];
    for (const ns of npcSpecs) {
      const rig = createAnimalCharacter({
        species: ns.species,
        suitColor: ns.suit,
        shirtColor: ns.shirt,
        pantsColor: ns.pants,
        isKurta: true,
        tigerTexture: ns.species === 'tiger' ? tigerTex : undefined,
        contactShadowTexture: contactTex,
      });
      rig.root.position.set(ns.waypoints[0][0], 0.04, ns.waypoints[0][1]);
      this.scene.add(rig.root);
      this.npcs.push({
        rig,
        waypoints: ns.waypoints.map(([x, z]) => new THREE.Vector2(x, z)),
        currentIdx: 1 % ns.waypoints.length,
        speed: 1.8 + Math.random() * 0.7,
      });
    }

    // 7. Playable Golden Dollar Checkpoints from Sheru Mahal to Zafarwal Park
    const checkpointCoords: [number, number][] = [
      [0, -4],
      [0, 18],
      [0, 42],
      [0, 68],
      [-18, 72],
      [-34, 98],
    ];
    const ringGeo = new THREE.TorusGeometry(2.3, 0.14, 10, 32);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf5c842,
      emissive: 0xd99b16,
      emissiveIntensity: 1.25,
      metalness: 0.85,
      roughness: 0.2,
    });
    const stackGeo = new THREE.BoxGeometry(0.95, 0.42, 0.56);
    for (const [cx, cz] of checkpointCoords) {
      const group = new THREE.Group();
      group.position.set(cx, 0.08, cz);

      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.08;
      group.add(ring);

      const stack = new THREE.Mesh(stackGeo, this.dollarMat);
      stack.position.y = 1.35;
      stack.castShadow = true;
      group.add(stack);

      this.scene.add(group);
      this.checkpoints.push({ group, ring, stack, collected: false, x: cx, z: cz });
    }
  }

  private setContactShadowVisible(rig: CharacterRig, visible: boolean): void {
    const sh = rig.root.getObjectByName('contactShadow');
    if (sh) sh.visible = visible;
  }

  private seatCharactersInCar(): void {
    if (this.lambo.driverSeat) {
      this.lambo.driverSeat.add(this.sheru.root);
      this.sheru.root.position.set(0, 0, 0);
      this.sheru.root.rotation.set(0, 0, 0);
      this.sheru.root.scale.setScalar(0.88);
      this.sheru.root.visible = true;
      this.setContactShadowVisible(this.sheru, false);
    }

    if (this.betaFollow && this.lambo.passengerSeat) {
      this.lambo.passengerSeat.add(this.beta.root);
      this.beta.root.position.set(0, 0, 0);
      this.beta.root.rotation.set(0, 0, 0);
      this.beta.root.scale.setScalar(0.62);
      this.beta.root.visible = true;
      this.setContactShadowVisible(this.beta, false);
    } else if (!this.betaFollow) {
      this.scene.add(this.beta.root);
      this.beta.root.scale.setScalar(0.62);
      this.setContactShadowVisible(this.beta, true);
    }
  }

  private unseatCharactersFromCar(): void {
    const sinY = Math.sin(this.lambo.root.rotation.y);
    const cosY = Math.cos(this.lambo.root.rotation.y);
    // Right side (+X) for Pakistani RHD driver exit
    this.scene.add(this.sheru.root);
    this.sheru.root.scale.setScalar(1.06);
    this.sheru.root.position.set(
      this.lambo.root.position.x + cosY * 2.15,
      0.06,
      this.lambo.root.position.z - sinY * 2.15
    );
    this.sheru.root.rotation.set(0, this.lambo.root.rotation.y, 0);
    this.sheru.root.visible = true;
    this.setContactShadowVisible(this.sheru, true);

    if (this.betaFollow) {
      this.scene.add(this.beta.root);
      this.beta.root.scale.setScalar(0.62);
      this.beta.root.position.set(
        this.lambo.root.position.x - cosY * 2.15,
        0.06,
        this.lambo.root.position.z + sinY * 2.15
      );
      this.beta.root.rotation.set(0, this.lambo.root.rotation.y, 0);
      this.beta.root.visible = true;
      this.setContactShadowVisible(this.beta, true);
    }
  }

  // ===== Dollar Toss Particle Burst =====
  public triggerDollarToss(): void {
    this.audio.unlock();
    this.audio.playCashChime();
    this.tossGestureTimer = 1.25;

    const origin = new THREE.Vector3();
    if (this.inCar && this.lambo.driverSeat) {
      this.lambo.driverSeat.getWorldPosition(origin);
      origin.y += 1.25;
    } else {
      origin.copy(this.sheru.root.position);
      origin.y += 1.45;
    }

    const carYaw = this.lambo.root.rotation.y;
    const toBetaX = -Math.cos(carYaw);
    const toBetaZ = Math.sin(carYaw);

    for (let i = 0; i < 16; i++) {
      const bill = new THREE.Mesh(this.dollarGeo, this.dollarMat);
      bill.position.set(
        origin.x + (Math.random() - 0.5) * 0.28,
        origin.y + (Math.random() - 0.5) * 0.18,
        origin.z + (Math.random() - 0.5) * 0.28
      );
      bill.rotation.set(Math.random() * 2, Math.random() * Math.PI, Math.random() * 2);
      this.scene.add(bill);

      const speed = 1.3 + Math.random() * 1.6;
      this.dollarBills.push({
        mesh: bill,
        vel: new THREE.Vector3(
          toBetaX * speed + (Math.random() - 0.5) * 0.85,
          2.1 + Math.random() * 1.8,
          toBetaZ * speed + (Math.random() - 0.5) * 0.85
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 9
        ),
        life: 0,
        maxLife: 1.9 + Math.random() * 0.9,
      });
    }
  }

  // ===== Free Browser Urdu Voiceover Scene (zero API / zero server cost) =====
  private pickUrduVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => v.lang.toLowerCase().startsWith('ur-pk')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('ur')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ??
      voices[0] ??
      null
    );
  }

  public stopVoiceScene(): void {
    this.voiceRunToken += 1;
    window.clearTimeout(this.dollarTimeoutId);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.voicePlaying = false;
    this.voiceLoading = false;
    this.activeSpeaker = null;
    this.speakerHalo.visible = false;
    this.emitHud();
  }

  public async playVoiceScene(): Promise<void> {
    this.audio.unlock();
    if (this.voicePlaying || this.voiceLoading) {
      this.stopVoiceScene();
      return;
    }

    if (this.inCar) {
      this.cameraMode = 'front34';
      this.orbitYaw = 0;
    }

    const myToken = ++this.voiceRunToken;
    this.voicePlaying = true;
    this.voiceLoading = false;
    this.emitHud();

    const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
    const selectedVoice = canSpeak ? this.pickUrduVoice() : null;

    try {
      for (let i = 0; i < VOICE_SEQUENCE.length; i++) {
        if (this.disposed || myToken !== this.voiceRunToken) return;
        const step = VOICE_SEQUENCE[i];

        this.activeSpeaker = step.speaker;
        this.emitHud();

        if (step.triggerDollarToss) {
          this.dollarTimeoutId = window.setTimeout(() => {
            if (!this.disposed && myToken === this.voiceRunToken) {
              this.triggerDollarToss();
            }
          }, 900);
        }

        if (canSpeak && !this.audio.muted) {
          await new Promise<void>((resolve) => {
            const utter = new SpeechSynthesisUtterance(step.spokenText);
            utter.lang = selectedVoice?.lang || 'ur-PK';
            if (selectedVoice) utter.voice = selectedVoice;
            utter.pitch = step.pitch;
            utter.rate = step.rate;
            utter.volume = 1;

            let settled = false;
            const done = () => {
              if (!settled) {
                settled = true;
                resolve();
              }
            };
            utter.onend = done;
            utter.onerror = done;
            // Safety timer in case mobile browser skips onend
            window.setTimeout(done, 5200);
            window.speechSynthesis.speak(utter);
          });
        } else {
          await new Promise<void>((resolve) => window.setTimeout(resolve, 1800));
        }

        if (myToken !== this.voiceRunToken) return;
      }

      if (myToken === this.voiceRunToken) {
        this.stopVoiceScene();
      }
    } catch {
      if (myToken === this.voiceRunToken) {
        this.stopVoiceScene();
      }
    }
  }

  // ===== Public Control API called by React HUD =====
  public toggleBetaFollow(): void {
    this.audio.unlock();
    this.betaFollow = !this.betaFollow;
    if (this.inCar) {
      this.seatCharactersInCar();
    }
    this.showToast(this.betaFollow ? 'Son riding along' : 'Son waiting outside');
    this.audio.playDialoguePop();
    this.emitHud();
  }

  public toggleGuardsFollow(): void {
    this.audio.unlock();
    this.guardsFollow = !this.guardsFollow;
    this.showToast(this.guardsFollow ? 'Guards following' : 'Guards holding position');
    this.audio.playDialoguePop();
    this.emitHud();
  }

  public toggleProtocol(): void {
    this.audio.unlock();
    this.protocolActive = !this.protocolActive;
    if (this.protocolActive) {
      this.audio.playHorn();
      this.showToast('Protocol convoy active behind you');
    } else {
      this.showToast('Protocol convoy returning to palace');
    }
    this.emitHud();
  }

  public toggleSiren(): void {
    this.audio.unlock();
    this.audio.sirenEnabled = !this.audio.sirenEnabled;
    this.showToast(this.audio.sirenEnabled ? 'Siren enabled' : 'Siren muted');
    this.emitHud();
  }

  public toggleDrive(): void {
    this.audio.unlock();
    if (this.inCar) {
      this.inCar = false;
      this.lambo.speed = 0;
      this.unseatCharactersFromCar();
      this.cameraMode = 'follow';
      this.audio.playDialoguePop();
      this.showToast('Stepped out of Lamborghini');
    } else {
      this.inCar = true;
      this.seatCharactersInCar();
      this.orbitYaw = 0;
      this.cameraMode = 'front34';
      this.audio.playHorn();
      this.showToast('Seated inside Lamborghini');
    }
    this.emitHud();
  }

  public honk(): void {
    this.audio.unlock();
    this.audio.playHorn();
  }

  public setCameraMode(mode: CameraMode, fromUser = true): void {
    this.cameraMode = mode;
    this.orbitYaw = 0;
    if (fromUser) {
      this.userLockedCamera = true;
    }
    this.emitHud();
  }

  public resetGame(): void {
    this.audio.unlock();
    this.stopVoiceScene();
    this.score = 0;
    this.visitedZafarwal = false;
    this.missionComplete = false;
    this.userLockedCamera = false;
    this.world.beaconRing.visible = true;

    this.lambo.root.position.set(0, 0.05, -21.0);
    this.lambo.root.rotation.set(0, 0, 0);
    this.lambo.speed = 0;
    this.lambo.steerAngle = 0;
    this.inCar = true;
    this.protocolActive = true;
    this.betaFollow = true;
    this.seatCharactersInCar();

    for (const unit of this.protocolUnits) {
      unit.vehicle.root.position.set(
        this.lambo.root.position.x + unit.formOffset.x,
        0.05,
        this.lambo.root.position.z + unit.formOffset.y
      );
      unit.vehicle.root.rotation.set(0, 0, 0);
    }

    for (const cp of this.checkpoints) {
      cp.collected = false;
      cp.group.visible = true;
    }

    this.cameraMode = 'front34';
    this.orbitYaw = 0;
    this.audio.playHorn();
    this.showToast('Drive to Zafarwal Park');
    this.emitHud();
  }

  public cycleCameraMode(): void {
    const modes: CameraMode[] = ['front34', 'follow', 'wide', 'cabin'];
    const next = modes[(modes.indexOf(this.cameraMode) + 1) % modes.length];
    this.setCameraMode(next);
  }

  public toggleMute(): void {
    const nextMuted = !this.audio.muted;
    this.audio.setMuted(nextMuted);
    if (nextMuted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.emitHud();
  }

  public setTouchInput(patch: Partial<TouchInputState>): void {
    this.audio.unlock();
    Object.assign(this.touch, patch);
  }

  private showToast(msg: string): void {
    this.toastText = msg;
    this.toastTimer = 2.8;
  }

  // ===== Input Handlers =====
  private handleKeyDown(e: KeyboardEvent): void {
    const k = e.key.toLowerCase();
    this.keys.add(k);
    if (k === 'e' || k === 'f') {
      this.toggleDrive();
    } else if (k === 'h') {
      this.honk();
    } else if (k === 'p') {
      this.toggleProtocol();
    } else if (k === 'b') {
      this.toggleBetaFollow();
    } else if (k === 'g') {
      this.toggleGuardsFollow();
    } else if (k === 'v') {
      void this.playVoiceScene();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.key.toLowerCase());
  }

  private handlePointerDown(e: PointerEvent): void {
    this.audio.unlock();
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.orbitYaw -= dx * 0.0055;
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.004, 0.08, 0.72);
  }

  private handlePointerUp(): void {
    this.isDragging = false;
  }

  private handleWheel(e: WheelEvent): void {
    this.orbitDist = THREE.MathUtils.clamp(this.orbitDist + e.deltaY * 0.01, 5.5, 24);
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // ===== Collision Helpers =====
  private resolveCollisions(pos: THREE.Vector3, radius: number): void {
    pos.x = THREE.MathUtils.clamp(pos.x, -115, 115);
    pos.z = THREE.MathUtils.clamp(pos.z, -82, 132);

    const cols: ColliderBox[] = this.world.colliders;
    for (let i = 0; i < cols.length; i++) {
      const b = cols[i];
      const cx = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
      const cz = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          pos.z = b.maxZ + radius;
        }
      }
    }
  }

  private getAreaLabel(x: number, z: number): string {
    if (z < -20 && Math.abs(x) < 42) return 'Sheru Mahal';
    if (Math.hypot(x, z - 72) < 26) return 'Zafarwal Chowk';
    if (x < -16 && z > 84) return 'Zafarwal Park';
    if (Math.abs(z - 72) < 20 && Math.abs(x) >= 24) return 'Zafarwal Bazaar';
    if (z > 24 && z <= 56) return 'Zafarwal Gate';
    return 'Zafarwal Road';
  }

  // ===== Simulation Tick =====
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    this.updateWorldAnimations(dt);
    this.updatePlayerAndCar(dt);
    this.updateBeta(dt);
    this.updateGuards(dt);
    this.updateProtocol(dt);
    this.updateNpcs(dt);
    this.updateCheckpoints(dt);
    this.updateDollars(dt);
    this.updateSpeakerHalo();
    this.updateCamera(dt);

    const speedAbs = this.inCar ? Math.abs(this.lambo.speed) : 0;
    this.audio.updateLoops(dt, this.inCar, speedAbs, this.protocolActive);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastText = null;
        this.emitHud();
      }
    }
    if (this.tossGestureTimer > 0) {
      this.tossGestureTimer = Math.max(0, this.tossGestureTimer - dt);
    }

    // Check Zafarwal arrival
    if (!this.visitedZafarwal) {
      const anchor = this.inCar ? this.lambo.root.position : this.sheru.root.position;
      if (Math.hypot(anchor.x, anchor.z - 72) < 22) {
        this.visitedZafarwal = true;
        this.world.beaconRing.visible = false;
        this.audio.playArrivalChime();
        this.showToast('Arrived in Zafarwal');
        this.emitHud();
      }
    }

    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateWorldAnimations(dt: number): void {
    for (const drop of this.world.fountainDrops) {
      const d = drop.userData as { cx: number; cz: number; phase: number; angle: number };
      const t = (this.elapsed * 1.9 + d.phase) % 1;
      const r = t * 1.65;
      const y = 2.25 + Math.sin(t * Math.PI) * 1.25 - t * 1.45;
      drop.position.set(d.cx + Math.cos(d.angle) * r, y, d.cz + Math.sin(d.angle) * r);
    }
    for (const flag of this.world.flags) {
      flag.rotation.y = Math.sin(this.elapsed * 3.2 + flag.position.x) * 0.16;
    }
    if (this.world.beaconRing.visible) {
      const s = 1 + Math.sin(this.elapsed * 2.5) * 0.04;
      this.world.beaconRing.scale.set(s, s, 1);
      (this.world.beaconRing.material as THREE.MeshBasicMaterial).opacity =
        0.48 + Math.sin(this.elapsed * 2.5) * 0.2;
    }
    void dt;
  }

  private updatePlayerAndCar(dt: number): void {
    const fwd =
      (this.keys.has('w') || this.keys.has('arrowup') || this.touch.forward ? 1 : 0) -
      (this.keys.has('s') || this.keys.has('arrowdown') || this.touch.back ? 1 : 0);
    const turn =
      (this.keys.has('a') || this.keys.has('arrowleft') || this.touch.left ? 1 : 0) -
      (this.keys.has('d') || this.keys.has('arrowright') || this.touch.right ? 1 : 0);
    const brake = this.keys.has(' ') || this.touch.brake;

    if (this.inCar) {
      const maxSpeed = 30.0;
      const accel = fwd > 0 ? 19.0 : fwd < 0 ? -15.0 : 0;
      if (fwd !== 0) {
        this.lambo.speed += accel * dt;
      } else {
        this.lambo.speed *= Math.exp(-2.8 * dt);
      }
      if (brake) {
        this.lambo.speed *= Math.exp(-7.5 * dt);
      }
      this.lambo.speed = THREE.MathUtils.clamp(this.lambo.speed, -12, maxSpeed);

      // Steering
      const targetSteer = turn * 0.44;
      this.lambo.steerAngle = THREE.MathUtils.damp(this.lambo.steerAngle, targetSteer, 11, dt);
      for (const pivot of this.lambo.frontPivots) {
        pivot.rotation.y = this.lambo.steerAngle;
      }
      if (this.lambo.steeringWheel) {
        this.lambo.steeringWheel.rotation.z = this.lambo.steerAngle * 2.4;
      }

      if (Math.abs(this.lambo.speed) > 0.2) {
        const dirSign = this.lambo.speed >= 0 ? 1 : -1;
        const speedFactor = Math.min(1, Math.abs(this.lambo.speed) / 6.5);
        this.lambo.root.rotation.y += this.lambo.steerAngle * 3.1 * speedFactor * dirSign * dt;
      }

      // Smoothly switch to rear chase cam once player starts driving forward!
      if (
        fwd > 0 &&
        this.lambo.speed > 4.2 &&
        this.cameraMode === 'front34' &&
        !this.voicePlaying &&
        !this.userLockedCamera
      ) {
        this.cameraMode = 'follow';
        this.orbitYaw = 0;
      }

      const sinY = Math.sin(this.lambo.root.rotation.y);
      const cosY = Math.cos(this.lambo.root.rotation.y);
      this.lambo.root.position.x += sinY * this.lambo.speed * dt;
      this.lambo.root.position.z += cosY * this.lambo.speed * dt;
      this.resolveCollisions(this.lambo.root.position, 2.05);

      for (const w of this.lambo.wheels) {
        w.rotation.x += (this.lambo.speed / 0.39) * dt;
      }

      const targetPitch = -accel * 0.002;
      const targetRoll = turn * Math.min(1, Math.abs(this.lambo.speed) / 14) * 0.055;
      this.lambo.body.rotation.x = THREE.MathUtils.damp(this.lambo.body.rotation.x, targetPitch, 9, dt);
      this.lambo.body.rotation.z = THREE.MathUtils.damp(this.lambo.body.rotation.z, targetRoll, 9, dt);

      // Animate seated Sheru Bhai visibly inside the driver seat!
      animateSeatedCharacter(
        this.sheru,
        dt,
        this.elapsed,
        true,
        this.lambo.steerAngle,
        this.activeSpeaker === 'sheru',
        -1, // looks left (-X) toward Chhota Sheru when speaking
        this.tossGestureTimer
      );
    } else {
      // On-foot Sheru Bhai movement relative to camera yaw
      const sprint = this.keys.has('shift') ? 1.55 : 1.0;
      const baseSpeed = 6.2 * sprint;
      let moveSpeed = 0;

      if (fwd !== 0 || turn !== 0) {
        this.camera.getWorldDirection(_vecA);
        _vecA.y = 0;
        _vecA.normalize();
        _vecB.set(-_vecA.z, 0, _vecA.x);

        _vecC.set(0, 0, 0);
        _vecC.addScaledVector(_vecA, fwd);
        _vecC.addScaledVector(_vecB, -turn);
        if (_vecC.lengthSq() > 0.001) {
          _vecC.normalize();
          moveSpeed = baseSpeed;
          this.sheru.root.position.x += _vecC.x * moveSpeed * dt;
          this.sheru.root.position.z += _vecC.z * moveSpeed * dt;
          this.resolveCollisions(this.sheru.root.position, 0.72);
          const targetYaw = Math.atan2(_vecC.x, _vecC.z);
          this.sheru.root.rotation.y = dampAngle(this.sheru.root.rotation.y, targetYaw, 12, dt);
        }
      }

      animateCharacter(
        this.sheru,
        dt,
        moveSpeed,
        this.elapsed,
        this.activeSpeaker === 'sheru' || this.tossGestureTimer > 0 ? 'point' : 'idle'
      );
      this.lambo.speed *= Math.exp(-3.5 * dt);
      this.lambo.body.rotation.x = THREE.MathUtils.damp(this.lambo.body.rotation.x, 0, 8, dt);
      this.lambo.body.rotation.z = THREE.MathUtils.damp(this.lambo.body.rotation.z, 0, 8, dt);
    }
  }

  private updateBeta(dt: number): void {
    if (this.inCar && this.betaFollow) {
      // Animate Chhota Sheru visibly seated in the passenger seat!
      animateSeatedCharacter(
        this.beta,
        dt,
        this.elapsed,
        false,
        this.lambo.steerAngle,
        this.activeSpeaker === 'beta',
        1, // looks right (+X) toward Papa Sheru when speaking
        0
      );
      return;
    }

    if (!this.betaFollow) {
      animateCharacter(this.beta, dt, 0, this.elapsed, this.activeSpeaker === 'beta' ? 'wave' : 'idle');
      return;
    }

    const yaw = this.sheru.root.rotation.y;
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const targetX = this.sheru.root.position.x - rightX * 1.45 - Math.sin(yaw) * 0.9;
    const targetZ = this.sheru.root.position.z - rightZ * 1.45 - Math.cos(yaw) * 0.9;

    const dx = targetX - this.beta.root.position.x;
    const dz = targetZ - this.beta.root.position.z;
    const dist = Math.hypot(dx, dz);

    let speed = 0;
    if (dist > 0.6) {
      speed = Math.min(8.4, 2.8 + dist * 1.15);
      this.beta.root.position.x += (dx / dist) * speed * dt;
      this.beta.root.position.z += (dz / dist) * speed * dt;
      this.resolveCollisions(this.beta.root.position, 0.5);
      this.beta.root.rotation.y = dampAngle(this.beta.root.rotation.y, Math.atan2(dx, dz), 10, dt);
    } else {
      this.beta.root.rotation.y = dampAngle(this.beta.root.rotation.y, yaw, 6, dt);
    }
    animateCharacter(this.beta, dt, speed, this.elapsed, this.activeSpeaker === 'beta' ? 'wave' : 'idle');
  }

  private updateGuards(dt: number): void {
    const yaw = this.sheru.root.rotation.y;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);

    for (let i = 0; i < this.guards.length; i++) {
      const g = this.guards[i];
      if (this.inCar && this.protocolActive) {
        g.rig.root.visible = false;
        continue;
      }
      g.rig.root.visible = true;

      if (!this.guardsFollow) {
        animateCharacter(g.rig, dt, 0, this.elapsed, 'idle');
        continue;
      }

      if (this.inCar && !this.protocolActive) {
        const offX = g.offset.x * 1.3;
        const offZ = g.offset.y * 1.6 - 2.5;
        const tx = this.lambo.root.position.x + cosY * offX + sinY * offZ;
        const tz = this.lambo.root.position.z - sinY * offX + cosY * offZ;
        const dx = tx - g.rig.root.position.x;
        const dz = tz - g.rig.root.position.z;
        const d = Math.hypot(dx, dz);
        let spd = 0;
        if (d > 1.2) {
          spd = Math.min(11.5, 4.0 + d * 0.9);
          g.rig.root.position.x += (dx / d) * spd * dt;
          g.rig.root.position.z += (dz / d) * spd * dt;
          this.resolveCollisions(g.rig.root.position, 0.55);
          g.rig.root.rotation.y = dampAngle(g.rig.root.rotation.y, Math.atan2(dx, dz), 9, dt);
        }
        animateCharacter(g.rig, dt, spd, this.elapsed, 'idle');
        continue;
      }

      const tx = this.sheru.root.position.x + cosY * g.offset.x + sinY * g.offset.y;
      const tz = this.sheru.root.position.z - sinY * g.offset.x + cosY * g.offset.y;
      const dx = tx - g.rig.root.position.x;
      const dz = tz - g.rig.root.position.z;
      const dist = Math.hypot(dx, dz);
      let spd = 0;
      if (dist > 0.45) {
        spd = Math.min(8.5, 2.5 + dist * 1.25);
        g.rig.root.position.x += (dx / dist) * spd * dt;
        g.rig.root.position.z += (dz / dist) * spd * dt;
        this.resolveCollisions(g.rig.root.position, 0.58);
        g.rig.root.rotation.y = dampAngle(g.rig.root.rotation.y, Math.atan2(dx, dz), 10, dt);
      } else {
        g.rig.root.rotation.y = dampAngle(g.rig.root.rotation.y, yaw, 7, dt);
      }
      animateCharacter(g.rig, dt, spd, this.elapsed, 'idle');
    }
  }

  private updateProtocol(dt: number): void {
    const anchorPos = this.inCar ? this.lambo.root.position : this.sheru.root.position;
    const anchorYaw = this.inCar ? this.lambo.root.rotation.y : this.sheru.root.rotation.y;
    const sinY = Math.sin(anchorYaw);
    const cosY = Math.cos(anchorYaw);

    for (let i = 0; i < this.protocolUnits.length; i++) {
      const unit = this.protocolUnits[i];
      const suv = unit.vehicle;

      let tx = unit.homePos.x;
      let tz = unit.homePos.z;
      let tYaw = unit.homeRot;

      if (this.protocolActive) {
        tx = anchorPos.x + cosY * unit.formOffset.x + sinY * unit.formOffset.y;
        tz = anchorPos.z - sinY * unit.formOffset.x + cosY * unit.formOffset.y;
        tYaw = anchorYaw;
      }

      const dx = tx - suv.root.position.x;
      const dz = tz - suv.root.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.65) {
        const moveSpd = Math.min(this.protocolActive ? 31 : 12, 2.5 + dist * 2.1);
        const dirYaw = Math.atan2(dx, dz);
        suv.root.rotation.y = dampAngle(suv.root.rotation.y, dirYaw, 6.5, dt);
        suv.root.position.x += Math.sin(suv.root.rotation.y) * moveSpd * dt;
        suv.root.position.z += Math.cos(suv.root.rotation.y) * moveSpd * dt;
        this.resolveCollisions(suv.root.position, 2.2);
        for (const w of suv.wheels) {
          w.rotation.x += (moveSpd / 0.46) * dt;
        }
      } else {
        suv.root.rotation.y = dampAngle(suv.root.rotation.y, tYaw, 5, dt);
      }

      // Flashing Red & Blue VVIP Strobe Lights!
      if (suv.redBar && suv.blueBar) {
        const redMat = suv.redBar.material as THREE.MeshStandardMaterial;
        const blueMat = suv.blueBar.material as THREE.MeshStandardMaterial;
        if (this.protocolActive) {
          const pulse = Math.sin(this.elapsed * 14 + unit.flashPhase);
          redMat.emissiveIntensity = pulse > 0 ? 4.4 : 0.25;
          blueMat.emissiveIntensity = pulse <= 0 ? 4.4 : 0.25;
        } else {
          redMat.emissiveIntensity = 0.15;
          blueMat.emissiveIntensity = 0.15;
        }
      }
    }
  }

  private updateNpcs(dt: number): void {
    for (const npc of this.npcs) {
      const wp = npc.waypoints[npc.currentIdx];
      const dx = wp.x - npc.rig.root.position.x;
      const dz = wp.y - npc.rig.root.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.7) {
        npc.currentIdx = (npc.currentIdx + 1) % npc.waypoints.length;
      } else {
        npc.rig.root.position.x += (dx / d) * npc.speed * dt;
        npc.rig.root.position.z += (dz / d) * npc.speed * dt;
        npc.rig.root.rotation.y = dampAngle(npc.rig.root.rotation.y, Math.atan2(dx, dz), 7, dt);
      }
      animateCharacter(npc.rig, dt, npc.speed, this.elapsed, 'idle');
    }
  }

  private updateCheckpoints(dt: number): void {
    const playerPos = this.inCar ? this.lambo.root.position : this.sheru.root.position;
    let remaining = 0;
    for (const cp of this.checkpoints) {
      if (cp.collected) continue;
      remaining += 1;
      cp.stack.rotation.y += dt * 1.9;
      cp.stack.position.y = 1.32 + Math.sin(this.elapsed * 3.6 + cp.z) * 0.2;
      const pulse = 1 + Math.sin(this.elapsed * 3.2 + cp.x) * 0.08;
      cp.ring.scale.set(pulse, pulse, 1);

      const d = Math.hypot(playerPos.x - cp.x, playerPos.z - cp.z);
      if (d < 3.6) {
        cp.collected = true;
        cp.group.visible = false;
        this.score += 100;
        remaining -= 1;
        this.audio.playCashChime();
        this.showToast('+$100 Collected');
        this.emitHud();
      }
    }

    if (!this.missionComplete && remaining === 0) {
      this.missionComplete = true;
      this.audio.playArrivalChime();
      this.triggerDollarToss();
      this.showToast('Tour Complete!');
      this.emitHud();
    }
  }

  private updateDollars(dt: number): void {
    for (let i = this.dollarBills.length - 1; i >= 0; i--) {
      const b = this.dollarBills[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.scene.remove(b.mesh);
        this.dollarBills.splice(i, 1);
        continue;
      }
      b.vel.y -= 4.2 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += b.rotVel.x * dt;
      b.mesh.rotation.y += b.rotVel.y * dt;
      b.mesh.rotation.z += b.rotVel.z * dt;
      if (b.mesh.position.y < 0.08) {
        b.mesh.position.y = 0.08;
        b.vel.multiplyScalar(0.5);
      }
    }
  }

  private updateSpeakerHalo(): void {
    if (!this.activeSpeaker) {
      this.speakerHalo.visible = false;
      return;
    }
    const targetRig = this.activeSpeaker === 'sheru' ? this.sheru : this.beta;
    if (!targetRig.root.visible) {
      this.speakerHalo.visible = false;
      return;
    }
    targetRig.head.getWorldPosition(_vecB);
    this.speakerHalo.position.set(_vecB.x, _vecB.y + (this.activeSpeaker === 'sheru' ? 0.44 : 0.34), _vecB.z);
    const pulse = 1 + Math.sin(this.elapsed * 9) * 0.1;
    this.speakerHalo.scale.set(pulse, pulse, 1);
    this.speakerHalo.visible = true;
  }

  private updateCamera(dt: number): void {
    const focus = this.inCar ? this.lambo.root.position : this.sheru.root.position;
    const heading = this.inCar ? this.lambo.root.rotation.y : this.sheru.root.rotation.y;

    const aspect = this.camera.aspect || 1;
    const isPortrait = aspect < 0.95;
    const portraitBoost = isPortrait ? Math.min(1.6, 1 + (1 - aspect) * 0.72) : 1;

    let dist = this.orbitDist * portraitBoost;
    let pitch = this.orbitPitch;
    let baseYaw = heading + Math.PI;
    let lookAhead = this.inCar ? 2.6 : 0;
    let lookY = this.inCar ? 1.25 : 1.7;

    if (this.inCar && this.cameraMode === 'front34') {
      // Iconic view showing Sheru & Chhota Sheru INSIDE the open Lamborghini AND the protocol SUVs right behind!
      dist = 7.8 * portraitBoost;
      pitch = isPortrait ? 0.30 : 0.24;
      baseYaw = heading + 0.62;
      lookAhead = -1.6;
      lookY = 1.32;
    } else if (this.inCar && this.cameraMode === 'cabin') {
      dist = 4.2 * (isPortrait ? 1.28 : 1);
      pitch = 0.34;
      baseYaw = heading + 0.38;
      lookAhead = -0.3;
      lookY = 1.35;
    } else if (this.cameraMode === 'wide') {
      dist = Math.max(dist, 16.5 * portraitBoost);
      pitch = Math.max(pitch, 0.38);
      lookAhead = -3.0;
    }

    const camYaw = baseYaw + this.orbitYaw;
    const horiz = Math.cos(pitch) * dist;
    _vecA.set(
      focus.x + Math.sin(camYaw) * horiz,
      focus.y + (this.inCar ? 1.45 : 2.1) + Math.sin(pitch) * dist,
      focus.z + Math.cos(camYaw) * horiz
    );
    _vecA.y = Math.max(1.3, _vecA.y);

    _camTarget.set(
      focus.x + Math.sin(heading) * lookAhead,
      focus.y + lookY,
      focus.z + Math.cos(heading) * lookAhead
    );

    const smooth = this.inCar ? 6.2 : 8.0;
    this.camera.position.lerp(_vecA, 1 - Math.exp(-smooth * dt));
    this.camera.lookAt(_camTarget);

    const baseFov = isPortrait ? Math.min(72, 52 + (1 - aspect) * 34) : 52;
    const targetFov = this.inCar ? baseFov + Math.min(12, Math.abs(this.lambo.speed) * 0.4) : baseFov + 2;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHud(): void {
    const pos = this.inCar ? this.lambo.root.position : this.sheru.root.position;
    const areaName = this.getAreaLabel(pos.x, pos.z);

    const minimap: MinimapEntity[] = [
      { x: 0, z: -56, rotY: 0, kind: 'palace' },
      { x: 0, z: 72, rotY: 0, kind: 'zafarwal' },
      { x: this.lambo.root.position.x, z: this.lambo.root.position.z, rotY: this.lambo.root.rotation.y, kind: 'lambo' },
      { x: pos.x, z: pos.z, rotY: this.inCar ? this.lambo.root.rotation.y : this.sheru.root.rotation.y, kind: 'player' },
      { x: this.beta.root.position.x, z: this.beta.root.position.z, rotY: 0, kind: 'beta' },
    ];
    for (const u of this.protocolUnits) {
      minimap.push({
        x: u.vehicle.root.position.x,
        z: u.vehicle.root.position.z,
        rotY: u.vehicle.root.rotation.y,
        kind: 'protocol',
      });
    }

    const checkpointsCollected = this.checkpoints.reduce((acc, cp) => acc + (cp.collected ? 1 : 0), 0);

    this.onHudUpdate({
      betaFollow: this.betaFollow,
      guardsFollow: this.guardsFollow,
      protocolActive: this.protocolActive,
      inCar: this.inCar,
      speedKmh: Math.round(Math.abs(this.lambo.speed) * 6.2),
      areaName,
      cameraMode: this.cameraMode,
      muted: this.audio.muted,
      sirenOn: this.audio.sirenEnabled,
      visitedZafarwal: this.visitedZafarwal,
      score: this.score,
      checkpointsCollected,
      checkpointsTotal: this.checkpoints.length,
      missionComplete: this.missionComplete,
      voicePlaying: this.voicePlaying,
      voiceLoading: this.voiceLoading,
      activeSpeaker: this.activeSpeaker,
      toastText: this.toastText,
      minimap,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.stopVoiceScene();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('orientationchange', this.boundResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    this.renderer.domElement.removeEventListener('wheel', this.boundWheel);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.audio.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
