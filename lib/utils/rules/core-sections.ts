import {
    actionBudgetsReadable,
    withoutUnknownBudgets,
} from './action-budgets/schema';
import {
    actionBudgetsBook,
    defaultAttacksBook,
    outOfCombatBook,
    spellIngredientsBook,
} from './book/core-cards';
import { sectionItems } from './section-items';
import type { RulesSection, SectionsContribution } from './sections';

import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    salvageMechanics,
    salvageSeeded,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import {
    salvageScales,
    salvageSeededScales,
} from '@/lib/utils/rules/scales/schema';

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
    const items = sectionItems('customMechanics', ['list', 'seeded']);

    return {
        list: { ...items.list, upgrade: salvageMechanics },
        seeded: { ...items.seeded, upgrade: salvageSeeded },
    };
};

const scaleItems = () => {
    const items = sectionItems('scales', ['list', 'seeded']);

    return {
        list: { ...items.list, upgrade: salvageScales },
        seeded: { ...items.seeded, upgrade: salvageSeededScales },
    };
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
            book: defaultAttacksBook,
            items: sectionItems('defaultAttacks', [
                'meleeName',
                'rangedName',
                'weaponName',
                'rangedEnabled',
            ]),
        },
        customMechanics: {
            owner: 'core',
            group: 'mechanics',
            mechanic: true,
            items: mechanicsItems(),
        },
        // no editor of its own: its tab lives on the mechanics page
        scales: {
            owner: 'core',
            group: 'mechanics',
            mechanic: true,
            items: scaleItems(),
        },
        actionBudgets: {
            owner: 'core',
            group: 'combat',
            mechanic: true,
            book: actionBudgetsBook,
            items: sectionItems('actionBudgets'),
            refine: actionBudgetsReadable,
            tidy: withoutUnknownBudgets,
            merge: (current, patch) => {
                const merged = { ...current, ...patch };

                const next = withoutUnknownBudgets(merged);

                return { next, touched: next === merged ? [] : ['costs'] };
            },
        },
        spellIngredients: {
            owner: 'core',
            group: 'magic',
            mechanic: true,
            book: spellIngredientsBook,
            items: sectionItems('spellIngredients', ['enabled', 'autoPay']),
        },
        magicLayers: {
            owner: 'core',
            group: 'magic',
            mechanic: true,
            items: sectionItems('magicLayers'),
        },
        outOfCombat: {
            owner: 'core',
            group: 'world',
            mechanic: true,
            book: outOfCombatBook,
            items: sectionItems('outOfCombat', ['persistResources', 'xp']),
        },
        encounters: {
            owner: 'core',
            group: 'world',
            mechanic: true,
            book: null,
            items: sectionItems('encounters', ['balance', 'unitGroups']),
            merge: mergeEncounters,
        },
        items: {
            owner: 'core',
            group: 'heroes',
            mechanic: true,
            book: null,
            items: sectionItems('items', ['enabled']),
        },
    },
};
