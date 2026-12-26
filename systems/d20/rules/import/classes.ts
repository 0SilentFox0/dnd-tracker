import {
    ABILITY_ENUM,
    defineSpec,
    jsonField,
    nameField,
    textField,
} from '@/lib/utils/battle/kit';
import { CLASS_CASTERS } from '@/systems/d20/constants/classes';
import words from '@/systems/d20/rules/import/classes-words.json';
export const CLASSES_IMPORT = defineSpec({
    kind: 'classes',
    words,
    fields: [
        nameField(),
        textField('icon'),
        textField('color'),
        { key: 'hitDie', type: 'int' },
        { key: 'savingThrows', type: 'list', ...ABILITY_ENUM },
        jsonField('proficiencies'),
        jsonField('skillChoices'),
        { key: 'caster', type: 'enum', enumValues: CLASS_CASTERS },
        { key: 'spellcastingAbility', type: 'enum', ...ABILITY_ENUM },
        {
            ...jsonField('features'),
            nestedRef: { kind: 'spells', key: 'spellId' },
        },
        { key: 'subclassLevel', type: 'int' },
        {
            ...jsonField('subclasses'),
            nestedRef: { kind: 'spells', key: 'spellId' },
        },
        jsonField('columns'),
        textField('spellList'),
    ],
});
