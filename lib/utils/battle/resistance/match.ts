import type { ResistanceOptions } from './types';

import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import { isPhysicalType } from '@/lib/utils/rules/systems/damage-types';
import type { BattleParticipant } from '@/types/battle';

export function matchesDamageType(
    flagType: string,
    damageType: string,
    fromSpell: boolean,
    system?: SystemSelection
): boolean {
    const t = damageType.toLowerCase();

    const f = flagType.toLowerCase();

    return (
        f === 'all' ||
        f === t ||
        (f === 'physical' && isPhysicalType(system, t)) ||
        (f === 'spell' && (fromSpell || t === 'spell' || t === 'magic'))
    );
}

export function ignoresResistance(
    attacker: BattleParticipant,
    damageType: string,
    opts: ResistanceOptions = {}
): boolean {
    return ignoreSources(attacker, damageType, opts).length > 0;
}

export function ignoreSources(
    attacker: BattleParticipant,
    damageType: string,
    opts: ResistanceOptions
) {
    const { entries } = collectModifiers(
        withSelf(opts.participants ?? [], attacker),
        attacker.basicInfo.id,
        { flag: 'ignoreResistance' }
    );

    return entries.filter(
        (e) =>
            e.flag?.flag === 'ignoreResistance' &&
            (!e.flag.damageTypes ||
                e.flag.damageTypes.some((t) =>
                    matchesDamageType(
                        t,
                        damageType,
                        opts.fromSpell === true,
                        opts.rules?.system
                    )
                ))
    );
}

export const isPartial = (percent: number) => percent > 0 && percent < 100;

export function allResistances(
    target: BattleParticipant,
    damageType: string,
    opts: ResistanceOptions
) {
    const { entries } = collectModifiers(
        withSelf(opts.participants ?? [], target),
        target.basicInfo.id,
        { flag: 'resistance' },
        opts.extra
    );

    return entries.flatMap((e) =>
        e.flag?.flag === 'resistance' &&
        (!e.flag.attackKind || e.flag.attackKind === opts.attackKind) &&
        (!e.flag.school ||
            (opts.fromSpell === true && e.flag.school === opts.school)) &&
        matchesDamageType(
            e.flag.damageType,
            damageType,
            opts.fromSpell === true,
            opts.rules?.system
        )
            ? [{ label: e.label, percent: e.flag.percent, icon: e.icon }]
            : []
    );
}

export function matchingResistances(
    target: BattleParticipant,
    damageType: string,
    opts: ResistanceOptions = {}
) {
    const all = allResistances(target, damageType, opts);

    return opts.attacker && ignoresResistance(opts.attacker, damageType, opts)
        ? all.filter((m) => !isPartial(m.percent))
        : all;
}
