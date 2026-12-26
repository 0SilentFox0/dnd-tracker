import {
    defineSpec,
    jsonField,
    nameField,
    textField,
} from '@/lib/utils/battle/kit';
import words from '@/systems/d20/rules/import/backgrounds-words.json';

export const BACKGROUNDS_IMPORT = defineSpec({
    kind: 'backgrounds',
    words,
    fields: [
        nameField(),
        textField('icon'),
        textField('description'),
        {
            ...jsonField('choices'),
            nestedRef: { kind: 'spells', key: 'spellId' },
        },
        { key: 'originFeatId', type: 'ref', ref: 'feats', strictRef: true },
        jsonField('skillProficiencies'),
        jsonField('toolProficiencies'),
        textField('equipmentText'),
    ],
});
