import { AttackType } from '@/lib/constants/battle';
import {
    attackKindOf,
    collectModifiers,
    textRef,
    withSelf,
} from '@/lib/utils/battle/kit';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { collectAttackMods } from '@/systems/wfrp/rules/combat/attack-mods';
import { OFFHAND_SL_PENALTY } from '@/systems/wfrp/rules/combat/constants';
import { fumbleModelOf } from '@/systems/wfrp/rules/combat/crit/fumble';
import { asLocation } from '@/systems/wfrp/rules/combat/damage/location';
import { sumOf } from '@/systems/wfrp/rules/combat/extension-types';
import { deniesAdvantage } from '@/systems/wfrp/rules/combat/maneuvers/deny-advantage';
import { isDistracted } from '@/systems/wfrp/rules/combat/maneuvers/trade-markers';
import { refsOf } from '@/systems/wfrp/rules/combat/resolve-attack/result';
import { attackTestRef } from '@/systems/wfrp/rules/combat/resolve-attack/targets';
import { ignoresDangerous } from '@/systems/wfrp/rules/combat/weapons/flaws';
import {
    canonWeaponUse,
    type WeaponUse,
} from '@/systems/wfrp/rules/combat/weapons/use';
import { editionOf, type EditionProfile } from '@/systems/wfrp/rules/edition';
import {
    qualityAttackSl,
    qualityDangerousFumble,
    qualityFumbleFrom,
    qualityToHit,
} from '@/systems/wfrp/rules/equipment/quality-effects';
import { wfrpExt } from '@/systems/wfrp/rules/extensions';
import type { PercentileAttackDetails } from '@/systems/wfrp/rules/percentile/details';
import {
    applyFortune,
    forcedOf,
    FORTUNE_INPUT,
    spentFor,
} from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { withoutFreeReroll } from '@/systems/wfrp/rules/percentile/fortune/free-reroll';
import {
    bonusSlOf,
    type WfrpTestBonus,
    wfrpTestBonus,
} from '@/systems/wfrp/rules/percentile/test-bonus';
import { ACTION_SLOT, ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { sizeHitMod } from '@/systems/wfrp/rules/traits/size';
import { hasTalent } from '@/systems/wfrp/rules/traits/talents';

type FortuneInput = ReturnType<typeof FORTUNE_INPUT.read>;

export interface AttackSetup {
    ctx: ResolveAttackCtx;
    edition: EditionProfile;
    gear: EditionProfile['gearModel'];
    use?: WeaponUse;
    refs: ReturnType<typeof refsOf>;
    toHit: ReturnType<typeof qualityToHit>;
    attackSl: ReturnType<typeof qualityAttackSl>;
    fumbles: boolean;
    fortuneInput: FortuneInput;
    forced: ReturnType<typeof forcedOf>;
    split: boolean;
    canonMods: boolean;
    calledLocation?: string;
    slBonus: number;
    /** What test modifiers give the attacker's own test beyond the SL in `slBonus` */
    testBonus: WfrpTestBonus;
    advantageDenied: boolean;
    fortuneAdvantage: number;
    reverse: boolean;
    attackMods?: ReturnType<typeof collectAttackMods>;
    modsDetail: { mods?: { key: string; sl: number }[] };
    sizeHit: number;
    locationOf: (
        hit?: boolean
    ) => Pick<Partial<PercentileAttackDetails>, 'location'>;
    fumbled: (roll: number) => boolean;
    dangerous: (roll: number, passed: boolean) => boolean;
}

function locationRules(
    edition: EditionProfile,
    fortuneInput: FortuneInput,
    forced: ReturnType<typeof forcedOf>,
    split: boolean
) {
    const pickedLocation =
        forced?.outcome === 'critical' ? fortuneInput?.location : undefined;

    const chosenLocation =
        pickedLocation && !split ? asLocation(pickedLocation) : pickedLocation;

    const calledShot = fortuneInput?.mods?.calledShot;

    const calledLocation =
        calledShot && !split ? asLocation(calledShot) : calledShot;

    const locationOf = (hit = false) => {
        if (chosenLocation) return { location: chosenLocation };

        return hit && edition.combatModsModel === 'canon' && calledLocation
            ? { location: calledLocation }
            : {};
    };

    return { calledLocation, locationOf };
}

function slBonusOf(
    ctx: ResolveAttackCtx,
    edition: EditionProfile,
    fortuneEdge: boolean,
    attackSl: AttackSetup['attackSl'],
    testBonus: WfrpTestBonus
) {
    const { attacker, target, attack, participants } = ctx;

    const talentSl = collectModifiers(
        withSelf(participants, attacker),
        attacker.basicInfo.id,
        { stat: 'attackBonus', attackKind: attackKindOf(attack.type) }
    ).flat;

    const reverse = edition.advantageModel === 'reverse';

    const offHandPenalty =
        edition.momentumModel === 'participant' &&
        ATTACK_SLOT.read(attack.system)?.hand === 'off' &&
        !hasTalent(attacker, 'ambidextrous')
            ? OFFHAND_SL_PENALTY
            : 0;

    return (
        (fortuneEdge && !reverse ? 1 : 0) +
        talentSl +
        bonusSlOf(testBonus) +
        sumOf(wfrpExt(ctx.rules).combat?.attackSl, ctx) -
        offHandPenalty +
        attackSl.penalty
    );
}

export function buildAttackSetup(ctx: ResolveAttackCtx): AttackSetup {
    const { attacker, target, attack } = ctx;

    const edition = editionOf(ctx.rules);

    const gear = edition.gearModel;

    const use = gear === 'canon' ? canonWeaponUse(attacker, attack) : undefined;

    const refs = refsOf(attacker, attack, use);

    const fumbleFrom = qualityFumbleFrom(refs, gear);

    const attackSl = qualityAttackSl(refs, gear);

    const fumbles = fumbleModelOf(edition, ctx.rules) !== 'none';

    const fortuneInput = FORTUNE_INPUT.read(ctx.system);

    const forced = forcedOf(fortuneInput);

    const split = edition.hitLocationModel === 'side';

    const { calledLocation, locationOf } = locationRules(
        edition,
        fortuneInput,
        forced,
        split
    );

    const reverse = edition.advantageModel === 'reverse';

    const fortuneEdge = fortuneInput?.kind === 'sl';

    const canonMods = edition.combatModsModel === 'canon';

    const testBonus = wfrpTestBonus(
        withSelf(ctx.participants, attacker),
        attacker.basicInfo.id,
        { ...attackTestRef(attack), opponentId: target.basicInfo.id },
        { map: ctx.map, rules: ctx.rules }
    );

    const attackMods = canonMods
        ? collectAttackMods({
              ctx,
              edition,
              kind:
                  attackKindOf(attack.type) === AttackType.RANGED
                      ? 'ranged'
                      : 'melee',
              input: fortuneInput?.mods,
          })
        : undefined;

    return {
        ctx,
        edition,
        gear,
        use,
        refs,
        toHit: qualityToHit(refs, gear),
        attackSl,
        fumbles,
        fortuneInput,
        forced,
        split,
        canonMods,
        calledLocation,
        slBonus: slBonusOf(ctx, edition, fortuneEdge, attackSl, testBonus),
        testBonus,
        advantageDenied:
            deniesAdvantage(ctx.target, ctx.attacker) ||
            isDistracted(ctx.attacker),
        fortuneAdvantage: fortuneEdge && reverse ? 1 : 0,
        reverse,
        attackMods,
        modsDetail: attackMods?.mods.length
            ? { mods: attackMods.mods.map(({ key, sl }) => ({ key, sl })) }
            : {},
        sizeHit:
            edition.sizeModel === 'legacy' ? sizeHitMod(attacker, target) : 0,
        locationOf,
        fumbled: (roll) =>
            !forced && fumbleFrom !== undefined && roll >= fumbleFrom,
        dangerous: (roll, passed) =>
            fumbles &&
            !passed &&
            qualityDangerousFumble(refs, roll, gear) &&
            !ignoresDangerous(attacker, attack),
    };
}

export function markFree(
    s: AttackSetup,
    r: ResolvedAttack,
    free?: ReturnType<typeof applyFortune>['free']
): ResolvedAttack {
    if (!free) return r;

    return {
        ...r,
        lines: [
            ...r.lines,
            textRef('battleWfrp.log.freeReroll', {
                name: s.ctx.attacker.basicInfo.name,
                first: free.firstRoll,
            }),
        ],
        attackerUpdate: (p) =>
            withoutFreeReroll(r.attackerUpdate?.(p) ?? p, 'failedTest'),
    };
}

export function markFortune(
    s: AttackSetup,
    r: ResolvedAttack,
    fortune?: ReturnType<typeof applyFortune>['fortune']
): ResolvedAttack {
    if (!fortune) return r;

    const shown =
        fortune.kind === 'sl' && s.reverse
            ? ({ ...fortune, kind: 'advantage' } as const)
            : fortune;

    const fortuneLine = textRef(
        shown.kind === 'reroll' && fortune.spent > 1
            ? 'battleWfrp.log.fortuneRerolls'
            : shown.kind === 'reroll'
              ? 'battleWfrp.log.fortuneReroll'
              : shown.kind === 'advantage'
                ? 'battleWfrp.log.fortuneAdvantage'
                : shown.kind === 'notFail'
                  ? 'battleWfrp.log.fateNotFail'
                  : 'battleWfrp.log.fortuneSl',
        {
            name: s.ctx.attacker.basicInfo.name,
            first: shown.firstRoll ?? 0,
            rolls: fortune.spent,
        }
    );

    const attack = ACTION_SLOT.read(r.attackRoll.system)?.attack;

    return {
        ...r,
        lines: [...r.lines, fortuneLine],
        attackerUpdate: (p) =>
            withWfrpState(
                r.attackerUpdate?.(p) ?? p,
                spentFor(p, fortune.kind, fortune.spent)
            ),
        attackRoll: {
            ...r.attackRoll,
            ...(attack && {
                system: ACTION_SLOT.write(
                    { attack: { ...attack, fortune: shown } },
                    r.attackRoll.system
                ),
            }),
        },
    };
}
