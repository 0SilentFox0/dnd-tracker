import type { WeaponProfile } from '../equipment/weapon-profile';
import { breathBlastCells, breathRangeFt } from './breath';
import {
    BREATH_BLAST,
    BREATH_DEFAULT_RANGE_FT,
    RANGED_DEFAULT_RANGE_FT,
    TRAIT_MELEE_CELLS,
} from './constants';

import type { ExtractedAttack } from '@/lib/utils/battle/kit';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';
import { wfrpAttackFromProfile } from '@/systems/wfrp/rules/combat/weapons/extract-attacks';

type AttackEffect = Extract<WfrpEffect, { kind: 'wfrpAttack' }>;

function attackProfile(
    e: AttackEffect,
    breather?: { sb: number; tb: number }
): WeaponProfile {
    if (e.attack === 'breath') {
        if (e.breath && breather)
            return {
                range: 'ranged',
                rangeFt: breathRangeFt(breather.tb),
                damageFlat: e.damage,
                addSb: false,
                qualities: [
                    { key: 'blast', value: breathBlastCells(breather.sb) },
                ],
                flaws: [],
                twoHanded: false,
            };

        return {
            range: 'ranged',
            rangeFt: e.rangeFt ?? BREATH_DEFAULT_RANGE_FT,
            damageFlat: e.damage,
            addSb: false,
            qualities: [{ key: 'blast', value: BREATH_BLAST }],
            flaws: [],
            twoHanded: false,
        };
    }

    if (e.attack === 'ranged')
        return {
            range: 'ranged',
            rangeFt: e.rangeFt ?? RANGED_DEFAULT_RANGE_FT,
            damageFlat: e.damage,
            addSb: true,
            qualities: [],
            flaws: [],
            twoHanded: false,
        };

    return {
        range: 'melee',
        cells: TRAIT_MELEE_CELLS,
        damageFlat: e.damage,
        addSb: true,
        qualities: [],
        flaws: [],
        twoHanded: false,
    };
}

export function traitAttack(
    id: string,
    name: string,
    effect: AttackEffect,
    breather?: { sb: number; tb: number }
): ExtractedAttack {
    return wfrpAttackFromProfile(
        id,
        name,
        attackProfile(effect, breather),
        effect.magical || effect.free || (breather && effect.breath)
            ? {
                  ...(effect.magical && { magical: true }),
                  ...(effect.free && { free: true }),
                  ...(breather &&
                      effect.breath && { breath: effect.breath }),
              }
            : undefined
    );
}
