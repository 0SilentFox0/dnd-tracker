// Deterministic entropy and readable refusals for battles replayed by the parity nets
import { vi } from 'vitest';

import { mulberry32, type Rng } from '@/lib/utils/common/rng';

/** Ids and clocks made from the battle's own counters, `Math.random` from its counted rng */
export function stubEntropy(rng: Rng, now: number) {
    let ids = 0;

    const bytes = mulberry32(1);

    vi.useFakeTimers({ toFake: ['Date'], now });

    const spies = [
        vi.spyOn(Math, 'random').mockImplementation(rng),
        vi
            .spyOn(crypto, 'randomUUID')
            .mockImplementation(
                () =>
                    `00000000-0000-4000-8000-${String(ids++).padStart(12, '0')}` as const
            ),
        vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
            const out = array as unknown as Uint32Array;

            for (let i = 0; i < out.length; i++)
                out[i] = Math.floor(bytes() * 2 ** 32);

            return array;
        }),
    ];

    return () => {
        spies.forEach((spy) => spy.mockRestore());
        vi.useRealTimers();
    };
}
