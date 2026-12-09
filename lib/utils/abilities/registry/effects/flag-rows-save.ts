import {
    type FlagDefinition,
    flagSeg,
    listParams,
    plain,
    SAVE_ABILITY_OPTIONS,
    SAVE_TAG_OPTIONS,
} from './flag-kit';

import { seg } from '@/lib/utils/abilities/segments';

export const SAVE_FLAG_ROWS: {
    saveAdvantage: FlagDefinition<'saveAdvantage'>;
    maxHpLock: FlagDefinition<'maxHpLock'>;
} = {
    saveAdvantage: {
        fields: [
            {
                name: 'abilities',
                input: 'multiselect',
                options: SAVE_ABILITY_OPTIONS,
            },
            { name: 'vsSpells', input: 'toggle', optional: true },
            {
                name: 'vsTags',
                input: 'multiselect',
                optional: true,
                options: SAVE_TAG_OPTIONS,
            },
            { name: 'vsConditions', input: 'strings', optional: true },
            { name: 'vsCreatureTypes', input: 'strings', optional: true },
        ],
        defaults: { abilities: 'all' },
        describe: (e) => [
            flagSeg('saveAdvantage', {
                ...listParams('abilities', e.abilities),
                vsSpells: e.vsSpells ? 'yes' : 'no',
                hasTags: e.vsTags ? 'yes' : 'no',
                ...(e.vsTags && {
                    tags: {
                        join: ', ',
                        items: e.vsTags.map((k) => seg(`options.vsTags.${k}`)),
                    },
                }),
                hasConditions: e.vsConditions ? 'yes' : 'no',
                ...(e.vsConditions && { conditions: e.vsConditions.join(', ') }),
                hasTypes: e.vsCreatureTypes ? 'yes' : 'no',
                ...(e.vsCreatureTypes && { types: e.vsCreatureTypes.join(', ') }),
            }),
        ],
    },
    maxHpLock: plain('maxHpLock'),
};
