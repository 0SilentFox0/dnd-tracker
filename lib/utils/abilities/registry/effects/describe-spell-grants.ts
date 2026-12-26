import { list, type SpellDescribers, yn } from './describe-spell-kit';

import { describeTrigger } from '@/lib/utils/abilities/registry/triggers';
import { durationSeg, seg } from '@/lib/utils/abilities/segments';

/** Effects that give the target or the field something that acts later: casts, riders, weapons, summons, zones. */
export const GRANT_DESCRIBERS: SpellDescribers<
    | 'grantCast'
    | 'hitRider'
    | 'grantAbility'
    | 'naturalWeapon'
    | 'weaponOverride'
    | 'grantSpell'
    | 'transform'
    | 'summonInline'
    | 'anchoredZone'
    | 'burst'
> = {
    grantCast: (effect) => [
        seg('summary.spellOnly.grantCast', {
            label: effect.label,
            cost: seg(`summary.spellOnly.cost.${effect.cost}`),
            hasUses: yn(effect.uses),
            uses: effect.uses ?? 0,
            hasMove: yn(effect.moveFeet),
            moveFeet: effect.moveFeet ?? 0,
            rounds: durationSeg(effect.duration.rounds),
        }),
    ],

    hitRider: (effect, describe) => [
        seg('summary.spellOnly.hitRider', {
            charges: effect.charges,
            dice: effect.extraDice,
            type: effect.damageType,
            attack: seg(
                `summary.spellOnly.attack.${effect.attackKind}`
            ),
            consumeOnMiss: yn(effect.consumeOnMiss),
            hasSave: yn(effect.save),
            ability: effect.save?.ability ?? '',
            onFail: effect.save
                ? list(effect.save.onFail, describe)
                : '',
        }),
    ],

    grantAbility: (effect, describe) => [
        seg('summary.spellOnly.grantAbility', {
            name: effect.ability.name,
            rounds: durationSeg(effect.duration.rounds),
            target: seg(
                `summary.spellOnly.grantTarget.${effect.target}`
            ),
            when: {
                join: ' ',
                items: describeTrigger(effect.ability.trigger),
            },
            effects: list(effect.ability.effects, describe),
        }),
    ],

    naturalWeapon: (effect) => [
        seg('summary.spellOnly.naturalWeapon', {
            name: effect.attack.name,
            dice: effect.attack.damageDice,
            type: effect.attack.damageType,
            rounds: durationSeg(effect.duration.rounds),
            target: seg(
                `summary.spellOnly.grantTarget.${effect.target}`
            ),
        }),
    ],

    weaponOverride: (effect) => [
        seg('summary.spellOnly.weaponOverride', {
            applies: seg(
                `summary.spellOnly.weaponAppliesTo.${effect.appliesTo}`
            ),
            rounds: durationSeg(effect.duration.rounds),
            target: seg(
                `summary.spellOnly.grantTarget.${effect.target}`
            ),
        }),
    ],

    grantSpell: (effect) => [
        seg('summary.spellOnly.grantSpell', {
            maxLevel: effect.maxLevel,
            rounds: durationSeg(effect.duration.rounds),
        }),
    ],

    transform: (effect) => [
        seg('summary.spellOnly.transform', {
            rounds: durationSeg(effect.duration.rounds),
            hasMenu: yn(effect.options),
            count: effect.options?.length ?? 0,
            picks: yn(effect.pick),
            type: effect.pick?.creatureType ?? '',
            capKind:
                typeof effect.pick?.maxCr === 'number'
                    ? 'fixed'
                    : (effect.pick?.maxCr ?? 'targetLevel'),
            cap:
                typeof effect.pick?.maxCr === 'number'
                    ? effect.pick.maxCr
                    : 0,
            perTarget: yn(effect.perTarget),
            tempHp: yn(effect.hpMode === 'tempHp'),
        }),
    ],

    summonInline: (effect) => [
        seg('summary.spellOnly.summonInline', {
            count:
                typeof effect.count === 'number'
                    ? effect.count
                    : seg('summary.spellOnly.abilityMod', {
                          ability: effect.count.ability,
                      }),
            name: effect.name,
            hp:
                effect.hp === null
                    ? seg('summary.spellOnly.item')
                    : seg('summary.spellOnly.hp', { hp: effect.hp }),
            ac:
                effect.ac === 'spellDc'
                    ? seg('summary.spellOnly.acSpellDc')
                    : seg('summary.text', { value: effect.ac }),
            rounds: durationSeg(effect.duration.rounds),
            multiattack: effect.multiattack ?? 0,
            abilityCount: effect.abilities?.length ?? 0,
            hasScaling: yn(
                effect.scaling && Object.keys(effect.scaling).length
            ),
            hasUpcast: yn(effect.upcastEvery),
            upcastEvery: effect.upcastEvery ?? 0,
            upcastCount: effect.upcastCount ?? 1,
            hasAura: yn(effect.aura),
            auraRadius: effect.aura?.radiusFeet ?? 0,
            auraAttack: yn(
                effect.aura?.onEnter?.attack ||
                    effect.aura?.onTurnStart?.attack ||
                    effect.aura?.onTurnEnd?.attack
            ),
        }),
    ],

    anchoredZone: (effect, describe) => [
        seg('summary.spellOnly.anchoredZone', {
            radius:
                typeof effect.radiusFeet === 'number'
                    ? effect.radiusFeet
                    : `{${effect.radiusFeet.cast}}`,
            side: seg(`summary.spellOnly.side.${effect.side}`),
            excludeBearer: yn(effect.excludeBearer),
            rounds: durationSeg(effect.duration.rounds),
            hasEnter: yn(effect.onEnter),
            enter: effect.onEnter
                ? list(effect.onEnter.effects, describe)
                : '',
            hasTurnStart: yn(effect.onTurnStart),
            turnStart: effect.onTurnStart
                ? list(effect.onTurnStart.effects, describe)
                : '',
            hasTurnEnd: yn(effect.onTurnEnd),
            turnEnd: effect.onTurnEnd
                ? list(effect.onTurnEnd.effects, describe)
                : '',
            endsOutside: yn(effect.endsWhenStartOutside),
            suppress: yn(effect.suppress),
        }),
    ],

    burst: (effect, describe) => [
        seg('summary.spellOnly.burst', {
            centre: effect.centre ?? 'target',
            radius: effect.radiusFeet,
            dice: effect.dice,
            hasSave: yn(effect.trigger.save),
            ability: effect.trigger.save?.ability ?? '',
            effects: list(effect.trigger.effects, describe),
        }),
    ],
};
