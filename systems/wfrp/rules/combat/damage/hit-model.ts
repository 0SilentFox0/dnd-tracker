import { LOCATION_WEIGHTS } from './location';
import { momentumWinChance, winChance, winChanceFor } from './win-chance';

import { type Ruleset } from '@/lib/utils/battle/kit';
import { clamp } from '@/lib/utils/common/clamp';
import { diceAverage } from '@/lib/utils/common/dice';
import type { RuleSystemHitModel } from '@/lib/utils/rules/systems/types';
import { skillTarget, value } from '@/systems/wfrp/rules/characteristics/derive';
import {
    BALANCE_REF_AP,
    BALANCE_REF_INCOMING,
    BALANCE_REF_TARGET,
    BALANCE_REF_TB,
    LOCATIONS,
    MIN_DAMAGE,
} from '@/systems/wfrp/rules/combat/constants';
import { participantChars, participantStats } from '@/systems/wfrp/rules/combat/participant';
import { weaponRefsOf } from '@/systems/wfrp/rules/combat/weapons/refs';
import { EDITION_PROFILES, editionOf } from '@/systems/wfrp/rules/edition';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import {
    AVERAGE_SIZE,
    SIZE_DAMAGE_PER_STEP,
    SIZE_HIT_PER_STEP,
} from '@/systems/wfrp/rules/traits/constants';
import { sizeStep } from '@/systems/wfrp/rules/traits/read';
import { sizeSbFactor } from '@/systems/wfrp/rules/traits/size';
import type { BattleParticipant } from '@/types/battle';

const MAX_WARD_CHANCE = 0.9;

const MIN_DURABILITY = 0.25;

const MAX_DURABILITY = 10;

// Canon Hack wears the struck armour by 1 AP per hit: about half an AP of lasting effect over a fight
const HACK_WEAR_AP = 0.5;

const hasHack = (p: BattleParticipant) =>
    (p.battleData.attacks ?? []).some((a) =>
        weaponRefsOf(p, a).qualities.some((q) => q.key === 'hack')
    );

const sizeSteps = (p: BattleParticipant) =>
    sizeStep(participantStats(p)?.size) - sizeStep(AVERAGE_SIZE);

function bestHitAverage(p: BattleParticipant): number {
    const sb = participantStats(p)?.sb ?? 0;

    return (p.battleData.attacks ?? []).reduce(
        (best, a) =>
            Math.max(
                best,
                diceAverage(a.damageDice || '0') +
                    (a.damageBonus ?? 0) +
                    (ATTACK_SLOT.read(a.system)?.noSb ? 0 : sb)
            ),
        0
    );
}

const hitModelOf = (
    chance: RuleSystemHitModel['winChance'],
    canonSize = false
): RuleSystemHitModel => ({
    offense: (p) => value(participantChars(p), 'ws'),
    saves: (p) => p.abilities.modifiers,
    defense: (p) => {
        const c = participantChars(p);

        return (
            Math.max(
                value(c, 'ws'),
                skillTarget(c, 'dodge')?.target ?? value(c, 'ag')
            ) - (canonSize ? 0 : SIZE_HIT_PER_STEP * Math.max(0, sizeSteps(p)))
        );
    },
    winChance: chance,
    damage: (p) =>
        Math.max(
            MIN_DAMAGE,
            (canonSize
                ? bestHitAverage(p) +
                  sizeSbFactor(p) * (participantStats(p)?.sb ?? 0)
                : bestHitAverage(p) *
                  (1 + SIZE_DAMAGE_PER_STEP * Math.max(0, sizeSteps(p)))) -
                BALANCE_REF_TB -
                (BALANCE_REF_AP - (canonSize && hasHack(p) ? HACK_WEAR_AP : 0))
        ),
    durability: (p) => {
        const w = participantStats(p);

        const ap = LOCATIONS.reduce(
            (sum, l) => sum + LOCATION_WEIGHTS[l] * (w?.ap?.[l] ?? 0),
            0
        );

        const ward = w?.ward
            ? Math.min(MAX_WARD_CHANCE, (11 - w.ward) / 10)
            : 0;

        const incoming = Math.max(
            MIN_DAMAGE,
            BALANCE_REF_INCOMING -
                ((w?.tb ?? BALANCE_REF_TB) - BALANCE_REF_TB) -
                ap
        );

        return clamp(BALANCE_REF_INCOMING / incoming / (1 - ward), MIN_DURABILITY, MAX_DURABILITY);
    },
    refHit: chance(BALANCE_REF_TARGET, BALANCE_REF_TARGET),
});

export const wfrpHitModel = hitModelOf(winChance);

const canonProfile = EDITION_PROFILES.canon5e;

const canonModel = hitModelOf(
    canonProfile.advantageModel === 'reverse' &&
        canonProfile.momentumModel === 'participant'
        ? momentumWinChance(canonProfile)
        : winChanceFor(canonProfile),
    canonProfile.sizeModel === 'canon'
);

export const wfrpHitModelFor = (
    rules: Pick<Ruleset, 'system'>
): RuleSystemHitModel =>
    editionOf(rules).opposedModel === 'higherSl' ? canonModel : wfrpHitModel;
