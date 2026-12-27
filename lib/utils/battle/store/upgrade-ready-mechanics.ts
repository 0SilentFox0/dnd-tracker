import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import type { Ruleset } from '@/lib/utils/rules';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { extOf, withExtEntry } from '@/lib/utils/rules/systems/module-ext';
import type { BattleParticipant } from '@/types/battle';

type BattleData = BattleParticipant['battleData'];

/** Moves the state of the replaced module to the fields the mechanic reads; the module entry goes, so it moves once */
function takeOverState(
    data: BattleData,
    {
        replaces,
        takeOver,
    }: (typeof READY_MECHANICS)[keyof typeof READY_MECHANICS]
): BattleData {
    // the state of a module replaced by a scale is moved by `upgradeBattleScales`
    if (!replaces || !takeOver) return data;

    const slot = data.system;

    const entry = slot && extOf(slot.data)[replaces.module];

    if (!slot || entry === undefined) return data;

    const rest = withExtEntry(
        slot.data as Record<string, unknown>,
        replaces.module,
        undefined
    );

    return {
        ...data,
        ...takeOver(entry, data),
        system: { ...slot, data: rest },
    };
}

/**
 * A battle started while a module did what a ready mechanic does now: its participants get the mechanic and keep
 * what the module counted. Runs on read; `rules` are the pinned ones as `parseRules` read them.
 */
export function upgradeReadyMechanics(
    p: BattleParticipant,
    rules: Ruleset
): BattleParticipant {
    // an object is not a creature
    if (p.battleData.object) return p;

    const who = p.basicInfo.sourceType === 'character' ? 'heroes' : 'units';

    let data = p.battleData;

    for (const mechanic of rules.customMechanics.list) {
        if (!mechanic.ready) continue;

        const abilities = mechanicAbilities(
            { customMechanics: { list: [mechanic] } },
            who
        );

        if (!abilities.length) continue;

        const own = data.resolvedAbilities ?? [];

        if (
            !own.some(
                (a) =>
                    a.source.type === 'mechanic' && a.source.id === mechanic.id
            )
        )
            data = { ...data, resolvedAbilities: [...own, ...abilities] };

        data = takeOverState(data, READY_MECHANICS[mechanic.ready]);
    }

    return data === p.battleData ? p : { ...p, battleData: data };
}
