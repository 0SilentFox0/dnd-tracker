import type { DiceThrowSpec } from './from-action';

import type { DiceStyle } from '@/types/media/dice-style';

export function styleDice(
    spec: DiceThrowSpec,
    resolve: (rollerId: string) => DiceStyle | undefined,
    fallbackRollerId: string
): DiceThrowSpec {
    return {
        ...spec,
        groups: spec.groups.map((g) =>
            g.map((d) => ({
                ...d,
                style: resolve(d.rollerId ?? fallbackRollerId),
            }))
        ),
    };
}
