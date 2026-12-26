import type { Prisma } from '@prisma/client';

import type { HeroColumns, HeroDemoInput } from '@/lib/server/systems/types';
import { toInputJson } from '@/lib/utils/common/records/json';
import { deriveClassApplication } from '@/systems/d20/rules/classes/application';
import { toGameClassData } from '@/systems/d20/rules/classes/row';

export async function demoHeroColumns(
    tx: Pick<Prisma.TransactionClient, 'gameClass'>,
    { hero, classId, choices, rules, maxLevel }: HeroDemoInput
): Promise<HeroColumns> {
    const cls = toGameClassData(
        await tx.gameClass.findUniqueOrThrow({ where: { id: classId } })
    );

    const subclass = cls.subclasses.find((s) => s.name === hero.subclass);

    if (!subclass)
        throw new Error(`Missing subclass ${hero.subclass} of ${cls.name}.`);

    const entry = {
        classId: cls.id,
        subclassId: subclass.id,
        level: hero.level,
        choices,
    };

    const applied = deriveClassApplication(
        {
            rules,
            maxLevel,
            entries: [entry],
            spellcastingAbility: hero.spellcastingAbility ?? null,
        },
        { [cls.id]: cls }
    );

    if (!applied.ok || !applied.data)
        throw new Error(
            `Could not derive the class progression of ${hero.name}.`
        );

    return {
        class: applied.data.class,
        subclass: applied.data.subclass,
        classes: toInputJson([entry]),
        spellSlots: toInputJson(applied.data.spellSlots),
        proficiencies: toInputJson(cls.proficiencies),
    };
}
