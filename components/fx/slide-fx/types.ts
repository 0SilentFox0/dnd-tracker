export type ParticleKind = 'fog' | 'rain' | 'snow' | 'embers' | 'smoke';

export type ZoneSource =
    | {
          shape: 'rect' | 'ellipse';
          box: { x: number; y: number; w: number; h: number };
      }
    | { shape: 'poly'; pts: number[] };

export interface SlideFxEffect {
    id: string;
    kind: ParticleKind;
    zone?: ZoneSource;
    intensity: 1 | 2 | 3;
}

export const SLIDE_FX_MAX_PARTICLES = 600;

export const SLIDE_FX_MAX_DPR = 1.5;

export const INTENSITY_SCALE = { 1: 0.5, 2: 1, 3: 1.6 } as const;
