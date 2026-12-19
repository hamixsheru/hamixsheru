export type CameraMode = 'follow' | 'front34' | 'wide' | 'cabin';

export type SpeakerId = 'beta' | 'sheru';

export type VoiceLineId = 'son_ask' | 'papa_reply' | 'son_ok';

export interface VoiceStep {
  id: VoiceLineId;
  speaker: SpeakerId;
  spokenText: string;
  pitch: number;
  rate: number;
  triggerDollarToss?: boolean;
}

// Spoken audio scripts only — never rendered as on-screen text
export const VOICE_SEQUENCE: VoiceStep[] = [
  {
    id: 'son_ask',
    speaker: 'beta',
    spokenText: 'پاپا، پاپا! مجھے ظفر وال گھما دو آج۔',
    pitch: 1.45,
    rate: 1.02,
  },
  {
    id: 'papa_reply',
    speaker: 'sheru',
    spokenText: 'ابے سالے یہاں سے چلے جا، تجھے میں گوپ گوپ ڈالر دیتا ہوں، جا پارک خود ہی گھوم آ۔',
    pitch: 0.78,
    rate: 0.94,
    triggerDollarToss: true,
  },
  {
    id: 'son_ok',
    speaker: 'beta',
    spokenText: 'ارے حامد پاپا یار، ٹھیک ہے!',
    pitch: 1.38,
    rate: 1.0,
  },
];

export interface MinimapEntity {
  x: number;
  z: number;
  rotY: number;
  kind: 'player' | 'lambo' | 'beta' | 'guard' | 'protocol' | 'zafarwal' | 'palace';
}

export interface HudSnapshot {
  betaFollow: boolean;
  guardsFollow: boolean;
  protocolActive: boolean;
  inCar: boolean;
  speedKmh: number;
  areaName: string;
  cameraMode: CameraMode;
  muted: boolean;
  sirenOn: boolean;
  visitedZafarwal: boolean;
  score: number;
  checkpointsCollected: number;
  checkpointsTotal: number;
  missionComplete: boolean;
  voicePlaying: boolean;
  voiceLoading: boolean;
  activeSpeaker: SpeakerId | null;
  toastText: string | null;
  minimap: MinimapEntity[];
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface TouchInputState {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  brake: boolean;
}
