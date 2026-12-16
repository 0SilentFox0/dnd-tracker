import { WEATHER_EFFECTS } from '../weather';
import {
    particleCount,
    type Rand,
    type WeatherEffect,
    type WeatherSim,
    type WeatherSize,
} from '../weather/types';
import { smoke } from './smoke';
import {
    INTENSITY_SCALE,
    type ParticleKind,
    SLIDE_FX_MAX_PARTICLES,
    type SlideFxEffect,
} from './types';
import { traceZone, zoneBox } from './zone-path';

const MAX_PUFFS = 16;

const MAX_SLIDE_PUFFS = 48;

const isPuff = (kind: ParticleKind) => kind === 'fog' || kind === 'smoke';

export const SLIDE_EFFECTS: Record<ParticleKind, WeatherEffect> = {
    fog: WEATHER_EFFECTS.fog,
    rain: WEATHER_EFFECTS.rain,
    snow: WEATHER_EFFECTS.snow,
    embers: WEATHER_EFFECTS.embers,
    smoke,
};

export function allocateParticles(
    effects: readonly SlideFxEffect[],
    size: WeatherSize,
    density: number
): Map<string, number> {
    const raw = effects.map((e) => {
        const b = zoneBox(e.zone);

        const box = { width: size.width * b.w, height: size.height * b.h };

        const n = particleCount(
            box,
            SLIDE_EFFECTS[e.kind],
            density * INTENSITY_SCALE[e.intensity]
        );

        return [e.id, isPuff(e.kind) ? Math.min(n, MAX_PUFFS) : n] as const;
    });

    const puffs = effects.reduce(
        (s, e, i) => (isPuff(e.kind) ? s + raw[i][1] : s),
        0
    );

    const kp = puffs > MAX_SLIDE_PUFFS ? MAX_SLIDE_PUFFS / puffs : 1;

    const scaled = raw.map(
        ([id, n], i) => [id, isPuff(effects[i].kind) ? n * kp : n] as const
    );

    const total = scaled.reduce((s, [, n]) => s + n, 0);

    const k = total > SLIDE_FX_MAX_PARTICLES ? SLIDE_FX_MAX_PARTICLES / total : 1;

    return new Map(scaled.map(([id, n]) => [id, Math.floor(n * k)]));
}

export interface SlideFx {
    set(effects: readonly SlideFxEffect[]): void;
    resize(box: WeatherSize): void;
    draw(dt: number): void;
    particles(): number;
    destroy(): void;
}

interface Entry {
    effect: SlideFxEffect;
    key: string;
    count: number;
    sim: WeatherSim;
    bx: number;
    by: number;
}

const keyOf = (e: SlideFxEffect) =>
    `${e.kind}|${e.intensity}|${JSON.stringify(e.zone ?? null)}`;

export function createSlideFx(
    canvas: HTMLCanvasElement,
    opts: { density: number; rand?: Rand }
): SlideFx {
    const g = canvas.getContext('2d');

    const rand = opts.rand ?? Math.random;

    let effects: readonly SlideFxEffect[] = [];

    let size: WeatherSize = { width: 0, height: 0 };

    let entries = new Map<string, Entry>();

    const reconcile = () => {
        if (!size.width || !size.height) {
            entries = new Map();

            return;
        }

        const counts = allocateParticles(effects, size, opts.density);

        const next = new Map<string, Entry>();

        for (const effect of effects) {
            const count = counts.get(effect.id) ?? 0;

            const key = keyOf(effect);

            const prev = entries.get(effect.id);

            if (prev && prev.key === key && prev.count === count) {
                next.set(effect.id, prev);

                continue;
            }

            const b = zoneBox(effect.zone);

            const sim = SLIDE_EFFECTS[effect.kind].create(
                {
                    width: size.width * b.w,
                    height: size.height * b.h,
                },
                count,
                rand
            );

            next.set(effect.id, {
                effect,
                key,
                count,
                sim,
                bx: size.width * b.x,
                by: size.height * b.y,
            });
        }

        entries = next;
    };

    return {
        set(next) {
            effects = next;
            reconcile();
        },
        resize(box) {
            size = { width: box.width, height: box.height };
            entries = new Map();
            reconcile();
        },
        draw(dt) {
            if (!g) return;

            g.clearRect(0, 0, size.width, size.height);

            for (const { effect, sim, bx, by } of entries.values()) {
                g.save();

                if (effect.zone) {
                    g.translate(bx, by);
                    traceZone(g, effect.zone, size, { x: bx, y: by });
                    g.clip();
                }

                sim.step(dt);
                sim.draw(g);
                g.restore();
            }
        },
        particles() {
            let n = 0;

            for (const e of entries.values()) n += e.count;

            return n;
        },
        destroy() {
            entries = new Map();
            effects = [];
            g?.clearRect(0, 0, size.width, size.height);
        },
    };
}
