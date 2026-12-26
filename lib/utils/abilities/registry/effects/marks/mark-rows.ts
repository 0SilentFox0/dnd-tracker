import { applyCopySpellBuffs } from './copy-buffs';
import { matchParams } from './effect-match';
import { applyEndEffect, applyRepeatSave } from './end-effects';

import { applyGuard, applyMark, applyRemoveMark } from '@/lib/utils/abilities/registry/effects/state';
import type { EffectRows } from '@/lib/utils/abilities/registry/effects/types';
import { AMOUNT_FIELD, REQUIRED_DURATION_FIELD, TARGET_FIELD } from '@/lib/utils/abilities/registry/fields';
import { durationSeg, seg } from '@/lib/utils/abilities/segments';

export const MARK_EFFECT_ROWS: EffectRows<
    'mark' | 'removeMark' | 'repeatSave' | 'endEffect' | 'copySpellBuffs' | 'guard'
> = {
    mark: {
        kind: 'mark',
        static: false,
        fields: [
            { name: 'markId', input: 'text' },
            { ...AMOUNT_FIELD, optional: true },
            { name: 'positive', input: 'toggle', optional: true },
            TARGET_FIELD,
            REQUIRED_DURATION_FIELD,
        ],
        describe: (e) => [
            seg('summary.effects.mark', {
                rounds: durationSeg(e.duration.rounds),
            }),
        ],
        apply: applyMark,
    },
    removeMark: {
        kind: 'removeMark',
        static: false,
        fields: [{ name: 'markId', input: 'text' }, TARGET_FIELD],
        describe: () => [seg('summary.effects.removeMark')],
        apply: applyRemoveMark,
    },
    repeatSave: {
        kind: 'repeatSave',
        static: false,
        fields: [{ name: 'match', input: 'match' }, TARGET_FIELD],
        describe: (e) => [
            seg('summary.effects.repeatSave', matchParams(e.match)),
        ],
        apply: applyRepeatSave,
    },
    endEffect: {
        kind: 'endEffect',
        static: false,
        fields: [{ name: 'match', input: 'match' }, TARGET_FIELD],
        describe: (e) => [
            seg('summary.effects.endEffect', matchParams(e.match)),
        ],
        apply: applyEndEffect,
    },
    copySpellBuffs: {
        kind: 'copySpellBuffs',
        static: false,
        fields: [TARGET_FIELD],
        describe: () => [seg('summary.effects.copySpellBuffs')],
        apply: applyCopySpellBuffs,
    },
    guard: {
        kind: 'guard',
        static: false,
        fields: [
            { name: 'percent', input: 'number' },
            TARGET_FIELD,
            REQUIRED_DURATION_FIELD,
        ],
        describe: (e) => [
            seg('summary.effects.guard', {
                percent: e.percent,
                rounds: durationSeg(e.duration.rounds),
            }),
        ],
        apply: applyGuard,
    },
};
