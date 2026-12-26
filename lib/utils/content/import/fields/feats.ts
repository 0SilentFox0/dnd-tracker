import {
    abilitiesField,
    defineSpec,
    jsonField,
    nameField,
    textField,
} from './common';

import { moduleVocab } from '@/lib/utils/rules/systems/vocab';
export const FEATS_IMPORT = defineSpec({
    kind: 'feats',
    fields: [
        nameField(),
        textField('icon'),
        { key: 'type', type: 'enum', enumValues: moduleVocab('featTypes').map((t) => t.id) },
        jsonField('prerequisite'),
        { key: 'repeatable', type: 'bool' },
        { key: 'xpCost', type: 'int' },
        { key: 'maxRank', type: 'int' },
        textField('description'),
        abilitiesField(),
        {
            ...jsonField('choices'),
            nestedRef: { kind: 'spells', key: 'spellId' },
        },
    ],
});
