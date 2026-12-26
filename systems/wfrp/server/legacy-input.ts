import type { SystemServer } from '@/lib/server/systems/types';
import { isRecord } from '@/lib/utils/common/records/is-record';

type Body = Record<string, unknown>;

const moveInto = (
    raw: Body,
    keys: readonly string[],
    target: 'pools' | 'extra'
): Body => {
    if (!keys.some((key) => key in raw)) return raw;

    const rest = { ...raw };

    const moved: Body = {};

    for (const key of keys) {
        if (key in rest) {
            moved[key] = rest[key];
            delete rest[key];
        }
    }

    const existing = rest[target];

    return {
        ...rest,
        [target]: {
            ...moved,
            ...(isRecord(existing) ? existing : {}),
        },
    };
};

export const WFRP_LEGACY_INPUT: NonNullable<SystemServer['legacyInput']> = {
    resources: (raw) => moveInto(raw, ['fortune', 'fate', 'sin'], 'pools'),
    roll: (raw) =>
        raw.kind === 'test'
            ? moveInto(raw, ['fortune', 'rerolls', 'critical'], 'extra')
            : raw,
};
