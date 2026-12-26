import { projectFields } from './field-rules';
import { healthState } from './health';
import { HP_BUCKET, PROJECTED_MAX_HP } from './hp-bucket';
import {
    ABILITY_FIELDS,
    ACTION_FLAG_FIELDS,
    ATTACK_FIELDS,
    BASIC_INFO_FIELDS,
    BATTLE_DATA_FIELDS,
    COMBAT_STAT_FIELDS,
    EFFECT_FIELDS,
    GRANTED_FIELDS,
    PATCH_FIELDS,
} from './player-fields';
import { canSeeExactStats, type Viewer } from './visibility';

import { NEUTRAL_HIDDEN_STATS } from '@/lib/utils/battle/combat-stats';
import { withoutPosition } from '@/lib/utils/battle/fog/place';
import { stubReserve } from '@/lib/utils/battle/participant/reserve';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    SlotScope,
    StateUpgrade,
} from '@/lib/utils/rules/systems/types-participant';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipantPatch } from '@/types/api';
import type {
    ActiveEffect,
    BattleAttack,
    BattleParticipant,
} from '@/types/battle';

export const NEUTRAL_SCORES = {
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
    modifiers: {
        strength: 0,
        dexterity: 0,
        constitution: 0,
        intelligence: 0,
        wisdom: 0,
        charisma: 0,
    },
    proficiencyBonus: 0,
} as const;

const isExact = (p: BattleParticipant, viewer: Viewer): boolean =>
    viewer.userId !== null && p.basicInfo.controlledBy === viewer.userId
        ? true
        : canSeeExactStats(p, viewer);

function stripExt(slot: SystemSlot | undefined): SystemSlot | undefined {
    if (!slot || typeof slot.data !== 'object' || slot.data === null)
        return slot;

    if (!('ext' in slot.data)) return slot;

    const { ext: _ext, ...data } = slot.data as Record<string, unknown>;

    return { ...slot, data };
}

type BattleData = BattleParticipant['battleData'];

/** Old battles keep module state outside `ext`: moved there first, it is stripped and shown by the same rules as in a new battle */
function currentSlot(
    data: BattleData,
    upgrades: readonly StateUpgrade[]
): SystemSlot | undefined {
    const { system } = upgrades.reduce((acc, upgrade) => upgrade(acc), data);

    return jsonEqual(system, data.system) ? data.system : system;
}

interface SlotRedact {
    abilities(slot: SystemSlot | undefined): SystemSlot | undefined;
    battle(data: BattleData): SystemSlot | undefined;
}

function slotRedactor(rules: Ruleset): SlotRedact {
    const { redactSlot: hooks = [], upgradeState: upgrades = [] } =
        ruleSystemOf(rules).participant ?? {};

    const redact = (slot: SystemSlot | undefined, scope: SlotScope) => {
        const open = stripExt(slot);

        return (
            open &&
            hooks.reduce(
                (acc, hook) => hook(acc, scope, slot as SystemSlot),
                open
            )
        );
    };

    return {
        abilities: (slot) => redact(slot, 'abilities'),
        battle: (data) =>
            redact(
                upgrades.length ? currentSlot(data, upgrades) : data.system,
                'battle'
            ),
    };
}

const DC_KEY = /^dc$|Dc$/;

/** Every number under a DC key becomes 0, at any depth; the same value when there is none */
function zeroDcs<T>(value: T): T {
    if (Array.isArray(value)) {
        const next = value.map(zeroDcs);

        return next.some((v, i) => v !== value[i]) ? (next as T) : value;
    }

    if (typeof value !== 'object' || value === null) return value;

    let same = true;

    const out = Object.fromEntries(
        Object.entries(value).map(([key, v]) => {
            const next = DC_KEY.test(key) && v ? 0 : zeroDcs(v);

            if (next !== v) same = false;

            return [key, next];
        })
    );

    return same ? value : (out as T);
}

// no screen of a player shows these, and the log hides who set them
function withoutDcs({
    dotDamage,
    saveEnds,
    cureSave,
    hitRider,
    offMap,
    anchoredZone,
    effects,
    abilityEffects,
}: ActiveEffect): Partial<ActiveEffect> {
    return {
        effects: zeroDcs(effects),
        abilityEffects: zeroDcs(abilityEffects),
        anchoredZone: anchoredZone && { ...anchoredZone, dc: undefined },
        dotDamage: dotDamage && {
            ...dotDamage,
            studyDc: undefined,
            endCheck: dotDamage.endCheck && { ...dotDamage.endCheck, dc: 0 },
        },
        saveEnds: saveEnds && { ...saveEnds, dc: 0 },
        cureSave: cureSave && { ...cureSave, dc: 0 },
        hitRider: hitRider && {
            ...hitRider,
            ...(hitRider.save && {
                save: { ...hitRider.save, dc: undefined },
            }),
        },
        offMap: offMap && {
            ...offMap,
            ...(offMap.escape && { escape: { ...offMap.escape, dc: 0 } }),
            ...(offMap.regurgitate && {
                regurgitate: { ...offMap.regurgitate, dc: 0 },
            }),
        },
    };
}

const hasDcs = (e: ActiveEffect): boolean =>
    !!(
        e.dotDamage?.studyDc ||
        e.dotDamage?.endCheck?.dc ||
        e.saveEnds?.dc ||
        e.cureSave?.dc ||
        e.escapeDc ||
        e.hitRider?.save?.dc ||
        e.offMap?.escape?.dc ||
        e.offMap?.regurgitate?.dc ||
        e.anchoredZone?.dc ||
        zeroDcs(e.effects) !== e.effects ||
        zeroDcs(e.abilityEffects) !== e.abilityEffects
    );

/** Actions are offered by the presence of a DC: the player's own keep it as 0 */
function withoutDcsButOffers(e: ActiveEffect): ActiveEffect {
    const hidden = Object.fromEntries(
        Object.entries(withoutDcs(e)).filter(([, v]) => v)
    ) as Partial<ActiveEffect>;

    return {
        ...e,
        ...hidden,
        ...(e.escapeDc !== undefined && { escapeDc: 0 }),
        ...(e.dotDamage?.studyDc !== undefined && {
            dotDamage: { ...e.dotDamage, ...hidden.dotDamage, studyDc: 0 },
        }),
    };
}

/** An own or ally participant is told whole but for the DCs: what an enemy rolled them from is a secret */
function hideDcs(effects: ActiveEffect[]): ActiveEffect[] {
    if (!effects.some(hasDcs)) return effects;

    return effects.map((e) => (hasDcs(e) ? withoutDcsButOffers(e) : e));
}

function withHiddenDcs<T extends { battleData?: Partial<BattleData> }>(
    value: T
): T {
    const effects = value.battleData?.activeEffects;

    const hidden = effects && hideDcs(effects);

    return hidden === effects
        ? value
        : {
              ...value,
              battleData: { ...value.battleData, activeEffects: hidden },
          };
}

function redactEffect(e: ActiveEffect): ActiveEffect {
    const { granted, grantedAttacks, weaponOverride } = e;

    return projectFields(e, EFFECT_FIELDS, {
        ...withoutDcs(e),
        granted:
            granted &&
            projectFields(granted, GRANTED_FIELDS, {
                abilities: redactAbilities(granted.abilities),
            }),
        grantedAttacks: grantedAttacks?.map(redactAttack),
        weaponOverride: weaponOverride && {
            appliesTo: weaponOverride.appliesTo,
            magical: weaponOverride.magical,
        },
    });
}

const redactEffects = (effects: ActiveEffect[]) =>
    effects.filter((e) => !e.concealed).map(redactEffect);

const SECRET_EFFECT_FLAGS = new Set(['resistance', 'spellAbsorb']);

const redactAttack = (a: BattleAttack): BattleAttack => ({
    ...projectFields(a, ATTACK_FIELDS),
    attackBonus: 0,
    damageDice: '',
});

function redactAbilities(abilities: ResolvedAbility[]): ResolvedAbility[] {
    return abilities.flatMap((a) => {
        const effects = a.effects.filter(
            (e) =>
                !(
                    'flag' in e &&
                    typeof e.flag === 'string' &&
                    SECRET_EFFECT_FLAGS.has(e.flag)
                )
        );

        if (!effects.length && a.effects.length) return [];

        const { key, name, label, source, trigger } = a;

        const allPublic = effects.length === a.effects.length;

        // collectModifiers/auraKey read id, condition and params; they stay only when nothing secret was cut
        const readable = allPublic
            ? { id: a.id, condition: a.condition, params: zeroDcs(a.params) }
            : {};

        return [
            {
                key,
                name,
                label,
                source,
                trigger,
                effects: zeroDcs(effects),
                ...readable,
            } as ResolvedAbility,
        ];
    });
}

function projectHp(p: BattleParticipant) {
    const state = healthState(p);

    return {
        currentHp: HP_BUCKET[state],
        maxHp: PROJECTED_MAX_HP,
    };
}

function redactOne(
    p: BattleParticipant,
    redact: SlotRedact
): BattleParticipant {
    const { attacks, activeEffects, resolvedAbilities } = p.battleData;

    const abilitySlot = redact.abilities(p.abilities.system);

    const battleSlot = redact.battle(p.battleData);

    return {
        basicInfo: projectFields(p.basicInfo, BASIC_INFO_FIELDS),
        abilities: {
            ...NEUTRAL_SCORES,
            ...projectFields(p.abilities, ABILITY_FIELDS),
            ...(abilitySlot && { system: abilitySlot }),
        },
        combatStats: {
            ...projectFields(p.combatStats, COMBAT_STAT_FIELDS),
            ...projectHp(p),
            tempHp: 0,
            armorClass: 0,
            ...NEUTRAL_HIDDEN_STATS,
        },
        spellcasting: { spellSlots: {}, knownSpells: [] },
        battleData: {
            ...projectFields(p.battleData, BATTLE_DATA_FIELDS),
            activeEffects: redactEffects(activeEffects),
            attacks: (attacks ?? []).map(redactAttack),
            equippedArtifacts: [],
            resolvedAbilities: redactAbilities(resolvedAbilities ?? []),
            ...(battleSlot && { system: battleSlot }),
        },
        actionFlags: projectFields(p.actionFlags, ACTION_FLAG_FIELDS),
    };
}

/** Server-side: what `viewer` may learn about each participant; own and ally participants stay whole but for effect DCs, the rest is projected (HP to a health bucket, no AC/scores/ext). */
export function redactParticipantsForViewer(
    viewer: Viewer,
    participants: BattleParticipant[],
    rules: Ruleset
): BattleParticipant[] {
    if (viewer.isDM) return participants;

    const redact = slotRedactor(rules);

    const redacted = participants.map((p) =>
        isExact(p, viewer) ? withHiddenDcs(p) : redactOne(p, redact)
    );

    return redacted.some((p, i) => p !== participants[i])
        ? redacted
        : participants;
}

export const redactPendingForViewer = (
    viewer: Viewer,
    pending: BattleParticipant[],
    rules: Ruleset
): BattleParticipant[] =>
    viewer.isDM
        ? pending
        : stubReserve(
              redactParticipantsForViewer(
                  viewer,
                  pending.map((p) =>
                      isExact(p, viewer) ? p : withoutPosition(p)
                  ),
                  rules
              )
          );

const filled = <T extends object>(value: T | undefined): T | undefined =>
    value && Object.keys(value).length ? value : undefined;

type StatsPatch = NonNullable<BattleParticipantPatch['combatStats']>;

function redactStatsPatch(
    stats: StatsPatch,
    owner: BattleParticipant
): StatsPatch {
    const { currentHp, maxHp, status } = stats;

    const healthMoved =
        currentHp !== undefined || maxHp !== undefined || status !== undefined;

    return {
        ...projectFields(stats, COMBAT_STAT_FIELDS),
        ...(healthMoved &&
            projectHp({
                ...owner,
                combatStats: {
                    ...owner.combatStats,
                    ...(currentHp !== undefined && { currentHp }),
                    ...(maxHp !== undefined && { maxHp }),
                    ...(status !== undefined && { status }),
                },
            })),
    };
}

function redactPatch(
    patch: BattleParticipantPatch,
    owner: BattleParticipant,
    redact: SlotRedact
): BattleParticipantPatch {
    const { basicInfo, abilities, combatStats, battleData, actionFlags } =
        patch;

    const cleared = patch.cleared?.filter((key) => BATTLE_DATA_FIELDS.has(key));

    return projectFields(patch, PATCH_FIELDS, {
        cleared: filled(cleared),
        basicInfo: basicInfo && projectFields(basicInfo, BASIC_INFO_FIELDS),
        abilities: filled(
            abilities &&
                projectFields(abilities, ABILITY_FIELDS, {
                    system: redact.abilities(abilities.system),
                })
        ),
        combatStats: combatStats && redactStatsPatch(combatStats, owner),
        battleData: filled(
            battleData &&
                projectFields(battleData, BATTLE_DATA_FIELDS, {
                    attacks: battleData.attacks?.map(redactAttack),
                    activeEffects:
                        battleData.activeEffects &&
                        redactEffects(battleData.activeEffects),
                    resolvedAbilities:
                        battleData.resolvedAbilities &&
                        redactAbilities(battleData.resolvedAbilities),
                    system:
                        battleData.system &&
                        redact.battle({
                            ...owner.battleData,
                            system: battleData.system,
                        }),
                })
        ),
        actionFlags:
            actionFlags && projectFields(actionFlags, ACTION_FLAG_FIELDS),
    });
}

export function redactPatchesForViewer(
    viewer: Viewer,
    patches: BattleParticipantPatch[],
    participants: BattleParticipant[],
    rules: Ruleset
): BattleParticipantPatch[] {
    if (viewer.isDM) return patches;

    const redact = slotRedactor(rules);

    const byId = new Map(participants.map((p) => [p.basicInfo.id, p]));

    const redacted = patches.map((patch) => {
        const owner = byId.get(patch.id);

        return owner && !isExact(owner, viewer)
            ? redactPatch(patch, owner, redact)
            : withHiddenDcs(patch);
    });

    return redacted.some((p, i) => p !== patches[i]) ? redacted : patches;
}

type Effects = BattleParticipant['battleData']['activeEffects'];

const hasAura = (effects: Effects | undefined): effects is Effects =>
    !!effects?.some((e) => e.anchoredZone);

/** An aura reaches around a place: around one nobody sees it is not told */
const withoutAuras = (effects: Effects): Effects =>
    effects.map(({ anchoredZone: _aura, ...effect }) => effect);

export function withoutPlace<
    T extends { battleData?: { activeEffects?: Effects } },
>(value: T): T {
    const placeless = withoutPosition(value);

    const effects = placeless.battleData?.activeEffects;

    return hasAura(effects)
        ? {
              ...placeless,
              battleData: {
                  ...placeless.battleData,
                  activeEffects: withoutAuras(effects),
              },
          }
        : placeless;
}

/** The effects a patch carries when the auras go, or come back, with the place */
export const auraChange = (effects: Effects, hidden: boolean) =>
    hasAura(effects)
        ? { activeEffects: hidden ? withoutAuras(effects) : effects }
        : undefined;
