import { type FlagDefinition, flagSeg } from './flag-kit';

export const SPELL_FLAG_ROWS: {
    spellImmunity: FlagDefinition<'spellImmunity'>;
    spellFailure: FlagDefinition<'spellFailure'>;
} = {
    spellImmunity: {
        fields: [{ name: 'spellIds', input: 'spells', optional: true }],
        defaults: {},
        describe: (e) => [
            flagSeg('spellImmunity', {
                hasIds: e.spellIds ? 'yes' : 'no',
                count: e.spellIds?.length ?? 0,
            }),
        ],
    },
    spellFailure: {
        fields: [
            { name: 'percent', input: 'number' },
            { name: 'somaticOnly', input: 'toggle', optional: true },
        ],
        defaults: { percent: 25, somaticOnly: true },
        describe: (e) => [
            flagSeg('spellFailure', {
                percent: e.percent,
                somatic: e.somaticOnly ? 'yes' : 'no',
            }),
        ],
    },
};
