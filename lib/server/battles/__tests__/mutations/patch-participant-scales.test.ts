import { describe, expect, it } from 'vitest';

import { context, goblin, hero } from './fixtures';

import { patchParticipantSchema } from '@/lib/schemas/battle/battles';
import { patchParticipantMutation } from '@/lib/server/battles/mutations/participants/patch-participant-mutation';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SCALE_COLORS, ScaleSchema } from '@/lib/utils/rules/scales/schema';

const fatigue = ScaleSchema.parse({
    id: 'fatigue',
    name: 'Fatigue',
    enabled: true,
    color: SCALE_COLORS[0],
    appliesTo: 'all',
    min: 0,
    max: 6,
    start: 0,
    visibleTo: 'dm',
    keep: 'battle',
    recovery: [],
    fear: false,
    thresholds: [],
});

const tired = {
    ...hero,
    battleData: {
        ...hero.battleData,
        scales: { fatigue: { value: 2, min: 0, max: 6 } },
    },
};

const patch = (scales: Record<string, number>) => {
    const base = context({ participants: [tired, goblin] });

    return patchParticipantMutation(
        {
            ...base,
            meta: {
                ...base.meta,
                rules: { ...DEFAULT_RULES, scales: { list: [fatigue] } },
            },
        },
        'hero',
        { scales }
    );
};

describe('the DM changes a scale in a battle', () => {
    it('clamps, ignores unknown ids and logs the change with its visibility', () => {
        const out = patch({ fatigue: 50, gone: 1 });

        expect(out.participants[0]?.battleData.scales).toEqual({
            fatigue: { value: 6, min: 0, max: 6 },
        });
        expect(out.events).toHaveLength(1);
        expect(JSON.stringify(out.events)).toContain('"old":2,"new":6');
        expect(JSON.stringify(out.events)).toContain('"veil":"dm"');
    });

    it('writes no line when nothing moved', () => {
        expect(patch({ fatigue: 2 }).events).toEqual([]);
    });

    it('takes whole numbers only', () => {
        expect(
            patchParticipantSchema.safeParse({ scales: { fatigue: 1.5 } })
                .success
        ).toBe(false);
    });
});
