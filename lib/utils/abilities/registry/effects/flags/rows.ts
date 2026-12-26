import { type FlagDefinition, flagSeg } from './kit';
import { COUNTER_FLAG_ROWS } from './rows-counter';
import { DAMAGE_FLAG_ROWS } from './rows-damage';
import { SAVE_FLAG_ROWS } from './rows-save';
import { SPELL_FLAG_ROWS } from './rows-spell';

import { MAP_BIOMES } from '@/lib/constants/battle/map-biomes';
import { seg } from '@/lib/utils/abilities/segments';

const TERRAIN_FLAG_ROWS: {
    ignoreDifficultTerrain: FlagDefinition<'ignoreDifficultTerrain'>;
} = {
    ignoreDifficultTerrain: {
        fields: [
            {
                name: 'terrain',
                input: 'select',
                optional: true,
                options: MAP_BIOMES.map((value) => ({ value })),
            },
        ],
        defaults: {},
        describe: (e) => [
            flagSeg('ignoreDifficultTerrain', {
                hasTerrain: e.terrain ? 'yes' : 'no',
                ...(e.terrain && {
                    terrain: seg(`options.terrain.${e.terrain}`),
                }),
            }),
        ],
    },
};

export const EXTRA_FLAG_ROWS = {
    ...DAMAGE_FLAG_ROWS,
    ...SAVE_FLAG_ROWS,
    ...SPELL_FLAG_ROWS,
    ...TERRAIN_FLAG_ROWS,
    ...COUNTER_FLAG_ROWS,
};
