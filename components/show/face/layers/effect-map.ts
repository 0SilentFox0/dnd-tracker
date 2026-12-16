import type {
    ParticleKind,
    SlideFxEffect,
    ZoneSource,
} from '@/components/fx/slide-fx/types';
import { layerZone } from '@/lib/utils/show/layers/zones';
import type { EffectKind, SlideLayer, Zone } from '@/types/show-layers';

export type EffectLayer = Extract<SlideLayer, { type: 'effect' }>;

export type RevealLayer = Extract<SlideLayer, { type: 'reveal' }>;

export type FxMode = 'live' | 'frame' | 'static';

export const PARTICLE_OF: Partial<Record<EffectKind, ParticleKind>> = {
    fog: 'fog',
    rain: 'rain',
    snow: 'snow',
    embers: 'embers',
    smoke: 'smoke',
};

export const CSS_OPACITY = { 1: 0.35, 2: 0.55, 3: 0.75 } as const;

const zoneSource = (z: Zone): ZoneSource =>
    z.shape === 'poly'
        ? { shape: 'poly', pts: [...z.pts] }
        : { shape: z.shape, box: { ...z.box } };

export function particleEffects(layers: readonly SlideLayer[]): SlideFxEffect[] {
    const out: SlideFxEffect[] = [];

    for (const l of layers) {
        if (l.type !== 'effect') continue;

        const kind = PARTICLE_OF[l.kind];

        if (!kind) continue;

        const zone = layerZone(l);

        out.push({
            id: l.id,
            kind,
            intensity: l.intensity,
            ...(zone && { zone: zoneSource(zone) }),
        });
    }

    return out;
}

export function fxModeOf(o: {
    reduced: boolean;
    variant: 'stage' | 'canvas';
    running: boolean;
    animate: boolean;
}): FxMode {
    if (o.reduced) return 'static';

    const live = o.variant === 'stage' ? o.running : o.animate;

    return live ? 'live' : 'frame';
}
