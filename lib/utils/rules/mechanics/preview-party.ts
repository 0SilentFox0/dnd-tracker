import {
    AttackType,
    CombatStatus,
    ParticipantSide,
} from '@/lib/constants/battle';
import type { Trigger } from '@/lib/utils/abilities/schema';
import type { AbilityEvent, ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export const PREVIEW_IDS = {
    owner: 'owner',
    ally: 'ally',
    foe: 'foe',
} as const;

function participant(
    id: string,
    name: string,
    side: ParticipantSide,
    abilities: ResolvedAbility[]
): BattleParticipant {
    const score = { strength: 14, dexterity: 12, constitution: 12 };

    const mind = { intelligence: 10, wisdom: 14, charisma: 10 };

    return {
        basicInfo: {
            id,
            battleId: 'preview',
            sourceId: id,
            sourceType: side === ParticipantSide.ALLY ? 'character' : 'unit',
            name,
            side,
            controlledBy: 'dm',
        },
        abilities: {
            level: 5,
            initiative: 10,
            baseInitiative: 10,
            ...score,
            ...mind,
            modifiers: {
                strength: 2,
                dexterity: 1,
                constitution: 1,
                intelligence: 0,
                wisdom: 2,
                charisma: 0,
            },
            proficiencyBonus: 3,
            race: '',
        },
        combatStats: {
            maxHp: 30,
            currentHp: 20,
            tempHp: 0,
            armorClass: 14,
            speed: 30,
            status: CombatStatus.ACTIVE,
            minTargets: 1,
            maxTargets: 1,
        },
        spellcasting: { spellSlots: {}, knownSpells: [] },
        battleData: {
            attacks: [],
            activeEffects: [],
            equippedArtifacts: [],
            resolvedAbilities: abilities,
        },
        actionFlags: {
            hasUsedAction: false,
            hasUsedBonusAction: false,
            hasUsedReaction: false,
            hasExtraTurn: false,
        },
    };
}

/** The owner of the previewed ability, one of its side and one foe */
export function previewParty(
    who: 'heroes' | 'units',
    abilities: ResolvedAbility[]
): BattleParticipant[] {
    const [own, other] =
        who === 'heroes'
            ? [ParticipantSide.ALLY, ParticipantSide.ENEMY]
            : [ParticipantSide.ENEMY, ParticipantSide.ALLY];

    const { owner, ally, foe } = PREVIEW_IDS;

    return [
        participant(owner, 'A', own, abilities),
        participant(ally, 'B', own, []),
        participant(foe, 'C', other, []),
    ];
}

type ExchangeTrigger = Extract<Trigger, { event: 'attack' | 'hit' | 'miss' }>;

/** An attack and how it landed */
function exchangeEvent(
    trigger: ExchangeTrigger,
    attackKind: AttackType,
    sides: { actorId: string; targetId: string }
): AbilityEvent {
    switch (trigger.event) {
        case 'attack':
            return {
                type: 'attack',
                phase: trigger.phase,
                attackKind,
                ...sides,
            };
        case 'hit':
            return {
                type: 'hit',
                attackKind,
                damage: 5,
                ...(trigger.source === 'spell' && { spellId: 'preview' }),
                ...sides,
            };
        case 'miss':
            return {
                type: 'miss',
                attackKind,
                ...(trigger.source === 'spell' && { spellId: 'preview' }),
                ...sides,
            };
    }
}

type OutcomeTrigger = Extract<
    Trigger,
    { event: 'damageTaken' | 'healed' | 'saveResolved' }
>;

/** What happened to someone: damage, healing or a save */
function outcomeEvent(
    trigger: OutcomeTrigger,
    sides: { actorId: string; targetId: string }
): AbilityEvent {
    const { owner, ally, foe } = PREVIEW_IDS;

    switch (trigger.event) {
        case 'damageTaken':
            return {
                type: 'damageTaken',
                amount: Math.max(trigger.minAmount ?? 0, 5),
                damageType: trigger.damageKinds?.[0] ?? 'slashing',
                ...sides,
            };
        case 'healed':
            return {
                type: 'healed',
                amount: 5,
                ...(trigger.fromSpell && { fromSpell: true }),
                ...(trigger.role === 'healer'
                    ? { actorId: owner, targetId: ally }
                    : { actorId: ally, targetId: owner }),
            };
        case 'saveResolved':
            return {
                type: 'saveResolved',
                ability: trigger.ability ?? 'wisdom',
                success: trigger.result !== 'fail',
                ...(trigger.role === 'caster'
                    ? { actorId: owner, targetId: foe }
                    : { actorId: foe, targetId: owner }),
            };
    }
}

function spellCastEvent(
    trigger: Extract<Trigger, { event: 'spellCast' }>,
    cast: boolean,
    subject: string,
    foe: string
): AbilityEvent {
    return {
        type: 'spellCast',
        phase: trigger.phase,
        actorId: cast ? subject : foe,
        targetIds: [cast ? foe : subject],
        spellId: trigger.spellIds?.[0] ?? 'preview',
        school: trigger.school ?? null,
        level: trigger.spellLevels?.[0] ?? 1,
    };
}

/** An event that the trigger of the owner's ability answers */
export function previewEvent(
    trigger: Exclude<Trigger, { event: 'passive' }>,
    ability: ResolvedAbility
): AbilityEvent {
    const { owner, ally, foe } = PREVIEW_IDS;

    const t = trigger as Partial<{
        role: string;
        whose: string;
        phase: 'before' | 'after';
        attackKind: AttackType;
    }>;

    const subject = t.whose === 'ally' ? ally : owner;

    const attackKind = t.attackKind ?? AttackType.MELEE;

    /** the subject stands on the side of the roll the role names */
    const sides = (asActor: boolean) =>
        asActor
            ? { actorId: subject, targetId: foe }
            : { actorId: foe, targetId: subject };

    switch (trigger.event) {
        case 'battleStart':
        case 'roundStart':
        case 'roundEnd':
            return { type: trigger.event };
        case 'turnStart':
        case 'turnEnd':
            return { type: trigger.event, actorId: owner };
        case 'attack':
        case 'hit':
        case 'miss':
            return exchangeEvent(
                trigger,
                attackKind,
                sides(t.role === 'attacker')
            );
        case 'damageTaken':
        case 'healed':
        case 'saveResolved':
            return outcomeEvent(trigger, sides(t.role === 'source'));
        case 'moved':
            return {
                type: 'moved',
                actorId: trigger.cause === 'forced' ? foe : owner,
                targetId: owner,
                forced: trigger.cause === 'forced',
            };
        case 'kill':
            return trigger.role === 'victimSide'
                ? { type: 'kill', actorId: foe, targetId: ally }
                : {
                      type: 'kill',
                      actorId: trigger.role === 'killer' ? owner : ally,
                      targetId: foe,
                  };
        case 'checkResolved':
            return {
                type: 'checkResolved',
                actorId: subject,
                scale: trigger.scale,
                result: trigger.result === 'success' ? 'success' : 'fail',
            };
        case 'lethalDamage':
            return { type: 'lethalDamage', actorId: foe, targetId: owner };
        case 'opportunity':
            return {
                type: 'opportunity',
                on: trigger.on === 'critical' ? 'critical' : 'leaveReach',
                actorId: owner,
                targetId: foe,
            };
        case 'effectExpired':
            return {
                type: 'effectExpired',
                actorId: owner,
                effectId: 'preview',
            };
        case 'spellCast':
            return spellCastEvent(trigger, t.role === 'caster', subject, foe);
        case 'reaction':
            return {
                type: 'reaction',
                on: trigger.on,
                reactorId: owner,
                actorId: foe,
                targetId: subject,
                attackKind,
                damage: 5,
            };
        case 'action':
        case 'bonusAction':
            return {
                type: trigger.event,
                actorId: owner,
                abilityKey: ability.key,
                targetIds: [ability.targetSide === 'ally' ? ally : foe],
            };
        default:
            return {
                type: trigger.event,
                kind:
                    'kind' in trigger && trigger.kind === 'long'
                        ? 'long'
                        : 'short',
                actorId: subject,
                targetId: foe,
                targetIds: [foe],
            } as AbilityEvent;
    }
}
