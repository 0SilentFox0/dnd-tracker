import { salvageMechanics } from './custom-mechanics';
import { sectionItems } from './section-items';
import { MECHANIC_IDS_MESSAGE } from './section-shapes';
import type { RulesSection, SectionsContribution } from './sections';

import { isRecord } from '@/lib/utils/common/is-record';

const mergeEncounters: NonNullable<RulesSection['merge']> = (
    current,
    patch
) => {
    const next = { ...current, ...patch };

    if (isRecord(patch.unitGroups)) {
        const unitGroups: Record<string, unknown> = isRecord(current.unitGroups)
            ? { ...current.unitGroups }
            : {};

        for (const [key, appearance] of Object.entries(patch.unitGroups)) {
            if (isRecord(appearance))
                unitGroups[key] = {
                    ...(isRecord(unitGroups[key]) ? unitGroups[key] : {}),
                    ...appearance,
                };
        }

        next.unitGroups = unitGroups;
    }

    return { next };
};

const mechanicsItems = () => {
    const items = sectionItems('customMechanics', ['list']);

    return { list: { ...items.list, upgrade: salvageMechanics } };
};

export const CORE_SECTIONS: SectionsContribution = {
    sections: {
        system: {
            owner: 'core',
            group: 'advanced',
            mechanic: false,
            items: sectionItems('system', ['key']),
        },
        defaultAttacks: {
            owner: 'core',
            group: 'advanced',
            mechanic: true,
            items: sectionItems('defaultAttacks', [
                'meleeName',
                'rangedName',
                'weaponName',
                'rangedEnabled',
            ]),
        },
        customMechanics: {
            owner: 'core',
            group: 'combat',
            last: true,
            mechanic: true,
            items: mechanicsItems(),
            refine: (value) => {
                const list = value.list as { id: string }[] | undefined;

                return new Set(list?.map((m) => m.id)).size === (list?.length ?? 0);
            },
            refineMessage: MECHANIC_IDS_MESSAGE,
        },
        spellIngredients: {
            owner: 'core',
            group: 'magic',
            mechanic: true,
            items: sectionItems('spellIngredients', ['enabled', 'autoPay']),
        },
        outOfCombat: {
            owner: 'core',
            group: 'world',
            mechanic: true,
            items: sectionItems('outOfCombat', ['persistResources', 'xp']),
        },
        encounters: {
            owner: 'core',
            group: 'world',
            mechanic: true,
            items: sectionItems('encounters', ['balance', 'unitGroups']),
            merge: mergeEncounters,
        },
        items: {
            owner: 'core',
            group: 'heroes',
            mechanic: true,
            items: sectionItems('items', ['enabled']),
        },
    },
};
