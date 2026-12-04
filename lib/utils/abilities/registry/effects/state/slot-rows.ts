import { type FieldMeta, TARGET_FIELD } from '../../fields';
import { applyDrainSpellSlot, applyRestoreSpellSlot } from './slots';

import type { Effect } from '@/lib/utils/abilities/schema';
import { seg } from '@/lib/utils/abilities/segments';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

export const SLOT_EFFECT_ROWS = {
    restoreSpellSlot: {
        kind: 'restoreSpellSlot' as const,
        static: false,
        fields: [
            { name: 'count', input: 'number' },
            {
                name: 'level',
                input: 'select',
                optional: true,
                options: [{ value: 'cast' }],
            },
            { name: 'maxSlotLevel', input: 'number', optional: true },
            TARGET_FIELD,
        ] as FieldMeta[],
        describe: (e: Of<'restoreSpellSlot'>) => [
            seg('summary.effects.restoreSpellSlot', {
                count: e.count,
                cast: e.level === 'cast' ? 'yes' : 'no',
                max: e.maxSlotLevel ?? 9,
            }),
        ],
        apply: applyRestoreSpellSlot,
    },
    drainSpellSlot: {
        kind: 'drainSpellSlot' as const,
        static: false,
        fields: [
            { name: 'count', input: 'number' },
            TARGET_FIELD,
        ] as FieldMeta[],
        describe: (e: Of<'drainSpellSlot'>) => [
            seg('summary.effects.drainSpellSlot', { count: e.count }),
        ],
        apply: applyDrainSpellSlot,
    },
};
