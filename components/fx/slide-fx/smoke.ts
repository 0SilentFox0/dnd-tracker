import { createDrift } from '../weather/drift';
import type { WeatherEffect } from '../weather/types';

export const smoke: WeatherEffect = {
    tint: 'rgba(60,52,46,.3)',
    opacity: 0.8,
    density: 16,
    maxParticles: 14,
    minParticles: 6,
    create: (size, count, rand) =>
        createDrift(size, count, rand, {
            vx: 6,
            vy: -18,
            color: 'rgba(92,84,76,.3)',
            clear: 'rgba(92,84,76,0)',
            minR: 0.12,
            maxR: 0.28,
            band: [0.35, 1],
        }),
};
