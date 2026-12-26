import { DEAL_DAMAGE_TAIL_FIELDS } from './damage-fields';
import { applyHeal, applyTempHp, describeHeal, describeTempHp } from './heal';
import { applyDealDamage, describeDealDamage } from './hp';
import { applyDot, applyHot, describeDot, describeHot } from './hp-dot';
import { applyMaxHpBoost, describeMaxHpBoost } from './max-hp-boost';
import { DOT_FIELDS } from './push-dot-fields';

import type { EffectRows } from '@/lib/utils/abilities/registry/effects/types';
import {
    AMOUNT_FIELD,
    DURATION_FIELD,
    REQUIRED_DURATION_FIELD,
    TARGET_FIELD,
    tempHpToggle,
} from '@/lib/utils/abilities/registry/fields';

export const HP_EFFECT_ROWS: EffectRows<
    'dealDamage' | 'heal' | 'tempHp' | 'maxHpBoost' | 'dot' | 'hot'
> = {
    dealDamage: {
        kind: 'dealDamage',
        static: false,
        fields: [
            AMOUNT_FIELD,
            { name: 'damageType', input: 'text', optional: true },
            { name: 'killIfHpAtMost', input: 'number', optional: true },
            { name: 'falloff', input: 'numberList', optional: true },
            { name: 'byDistance', input: 'distanceDice', optional: true },
            ...DEAL_DAMAGE_TAIL_FIELDS,
            TARGET_FIELD,
        ],
        describe: describeDealDamage,
        apply: applyDealDamage,
    },
    heal: {
        kind: 'heal',
        static: false,
        fields: [
            AMOUNT_FIELD,
            { name: 'revive', input: 'toggle', optional: true },
            { name: 'unlessDamagedBy', input: 'strings', optional: true },
            { name: 'upcastAmount', input: 'number', optional: true },
            { name: 'pool', input: 'toggle', optional: true },
            TARGET_FIELD,
        ],
        describe: describeHeal,
        apply: applyHeal,
    },
    tempHp: {
        kind: 'tempHp',
        static: false,
        fields: [
            AMOUNT_FIELD,
            { name: 'upcastAmount', input: 'number', optional: true },
            TARGET_FIELD,
        ],
        describe: describeTempHp,
        apply: applyTempHp,
    },
    maxHpBoost: {
        kind: 'maxHpBoost',
        static: false,
        fields: [
            AMOUNT_FIELD,
            { name: 'upcastAmount', input: 'number', optional: true },
            { name: 'reduce', input: 'toggle', optional: true },
            {
                name: 'fromDamageDealt',
                input: 'toggle',
                optional: true,
                visibleWhen: (e) => e.reduce === true,
            },
            { ...DURATION_FIELD, visibleWhen: (e) => e.reduce === true },
            TARGET_FIELD,
        ],
        describe: describeMaxHpBoost,
        apply: applyMaxHpBoost,
    },
    dot: {
        kind: 'dot',
        static: false,
        fields: DOT_FIELDS,
        describe: describeDot,
        apply: applyDot,
    },
    hot: {
        kind: 'hot',
        static: false,
        fields: [
            { ...AMOUNT_FIELD, name: 'healPerRound' },
            tempHpToggle('temp'),
            TARGET_FIELD,
            REQUIRED_DURATION_FIELD,
        ],
        describe: describeHot,
        apply: applyHot,
    },
};
