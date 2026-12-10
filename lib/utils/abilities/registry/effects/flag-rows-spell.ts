import { type FlagDefinition, flagSeg, plain } from './flag-kit';

export const SPELL_FLAG_ROWS: {
    spellImmunity: FlagDefinition<'spellImmunity'>;
    spellFailure: FlagDefinition<'spellFailure'>;
    revealed: FlagDefinition<'revealed'>;
    creatureTypeAs: FlagDefinition<'creatureTypeAs'>;
    noRestBenefit: FlagDefinition<'noRestBenefit'>;
    noFallDamage: FlagDefinition<'noFallDamage'>;
} = {
    spellImmunity: {
        fields: [
            { name: 'spellIds', input: 'spells', optional: true },
            { name: 'maxLevel', input: 'number', optional: true },
            { name: 'upcastLevel', input: 'toggle', optional: true },
        ],
        defaults: {},
        describe: (e) => [
            flagSeg('spellImmunity', {
                hasIds: e.spellIds ? 'yes' : 'no',
                count: e.spellIds?.length ?? 0,
                hasLevel: e.maxLevel === undefined ? 'no' : 'yes',
                level: e.maxLevel ?? 0,
            }),
        ],
    },
    spellFailure: {
        fields: [
            { name: 'percent', input: 'number' },
            {
                name: 'somaticOnly',
                input: 'toggle',
                optional: true,
                visibleWhen: (v) => !v.verbalOnly,
            },
            {
                name: 'verbalOnly',
                input: 'toggle',
                optional: true,
                visibleWhen: (v) => !v.somaticOnly,
            },
        ],
        defaults: { percent: 25 },
        describe: (e) => [
            flagSeg('spellFailure', {
                percent: e.percent,
                somatic: e.somaticOnly ? 'yes' : 'no',
                verbal: e.verbalOnly ? 'yes' : 'no',
            }),
        ],
    },
    revealed: {
        fields: [
            {
                name: 'to',
                input: 'select',
                optional: true,
                options: [{ value: 'grantSource' }],
            },
        ],
        defaults: {},
        describe: (e) => [flagSeg('revealed', { source: e.to ? 'yes' : 'no' })],
    },
    creatureTypeAs: {
        fields: [{ name: 'type', input: 'text' }],
        defaults: { type: 'fey' },
        describe: (e) => [flagSeg('creatureTypeAs', { type: e.type })],
    },
    noRestBenefit: plain('noRestBenefit'),
    noFallDamage: plain('noFallDamage'),
};
