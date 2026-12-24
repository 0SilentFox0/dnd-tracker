import { packUnit } from './heroes-pack';

import '@/lib/utils/rules/systems/registry';

export const FAIR_CAMPAIGN_NAME = 'SIM: рівні бої';

export const FAIR_UNITS = ['demons-imp', 'demons-succubus', 'demons-devil'].map(
    packUnit
);

export const FAIR_HEROES = [
    {
        name: 'Гарольд',
        class: 'Fighter',
        strength: 16,
        dexterity: 12,
        constitution: 14,
        armorClass: 16,
        weapon: 'sword',
    },
    {
        name: 'Ельза',
        class: 'Ranger',
        strength: 10,
        dexterity: 17,
        constitution: 12,
        armorClass: 14,
        weapon: 'bow',
    },
    {
        name: 'Бранд',
        class: 'Barbarian',
        strength: 17,
        dexterity: 11,
        constitution: 15,
        armorClass: 14,
        weapon: 'sword',
    },
    {
        name: 'Мелітта',
        class: 'Rogue',
        strength: 10,
        dexterity: 17,
        constitution: 11,
        armorClass: 14,
        weapon: 'dagger',
    },
];
