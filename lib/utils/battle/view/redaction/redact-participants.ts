import { projectFields } from './field-rules';
import { hiddenNamesOf, scrubHiddenNames } from './hidden-names';
import { HP_BUCKET, PROJECTED_MAX_HP } from './hp-bucket';
import {
    ABILITY_FIELDS,
    ACTION_FLAG_FIELDS,
    BASIC_INFO_FIELDS,
    BATTLE_DATA_CLEARABLE,
    BATTLE_DATA_FIELDS,
    COMBAT_STAT_FIELDS,
    PATCH_FIELDS,
} from './player-fields';
import { hideDcs } from './redact-dcs';
import {
    redactAbilities,
    redactAttack,
    redactChecks,
    redactEffects,
} from './redact-parts';
import {
    visibleLastCheck,
    visibleScales,
    withoutHiddenScaleAbilities,
    withShownScales,
} from './scales';
import { canSeeExactStats, type Viewer } from './visibility';

import { NEUTRAL_HIDDEN_STATS } from '@/lib/utils/battle/combat-stats';
import { withoutPosition } from '@/lib/utils/battle/fog/place';
import { stubReserve } from '@/lib/utils/battle/participant/presence/reserve';
import { healthState } from '@/lib/utils/battle/view/health';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    SlotScope,
    StateUpgrade,
} from '@/lib/utils/rules/systems/types/participant';
import type { BattleParticipantPatch } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';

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

const controlledBy = (p: BattleParticipant, viewer: Viewer): boolean =>
    viewer.userId !== null && p.basicInfo.controlledBy === viewer.userId;

const isExact = (p: BattleParticipant, viewer: Viewer): boolean =>
    controlledBy(p, viewer) || canSeeExactStats(p, viewer);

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

function projectHp(p: BattleParticipant) {
    const state = healthState(p);

    return {
        currentHp: HP_BUCKET[state],
        maxHp: PROJECTED_MAX_HP,
    };
}

/** What else an enemy did is not told; the bought moves size its way on the map */
function otherSideBudget(
    budget: BattleData['actionBudget']
): BattleData['actionBudget'] {
    if (!budget) return undefined;

    const { spent, extra, uses } = budget;

    return {
        ...(spent && { spent }),
        ...(extra && { extra }),
        ...(!!uses?.move && { uses: { move: uses.move } }),
    };
}

/** `undefined` when the viewer may see none: a participant without scales looks the same */
function otherSideScales(
    scales: BattleData['scales'],
    rules: Ruleset
): BattleData['scales'] {
    return scales && filled(visibleScales(scales, rules, false));
}

function redactOne(
    p: BattleParticipant,
    redact: SlotRedact,
    rules: Ruleset
): BattleParticipant {
    // never the reader's own: those are kept whole by `isExact`
    const last =
        p.battleData.lastCheck &&
        visibleLastCheck(p.battleData.lastCheck, rules, {
            ownSide: false,
            controls: false,
        });

    const { attacks, activeEffects, resolvedAbilities } = p.battleData;

    const abilitySlot = redact.abilities(p.abilities.system);

    const battleSlot = redact.battle(p.battleData);

    const scales = otherSideScales(p.battleData.scales, rules);

    const actionBudget = otherSideBudget(p.battleData.actionBudget);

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
            ...(scales && { scales }),
            ...(actionBudget && { actionBudget }),
            ...(last && { lastCheck: last }),
            attacks: (attacks ?? []).map(redactAttack),
            equippedArtifacts: [],
            resolvedAbilities: redactAbilities(
                withoutHiddenScaleAbilities(
                    resolvedAbilities ?? [],
                    rules,
                    false
                )
            ),
            ...(!!p.battleData.pendingChecks?.length && {
                pendingChecks: redactChecks(
                    p.battleData.pendingChecks,
                    resolvedAbilities ?? []
                ),
            }),
            ...(battleSlot && { system: battleSlot }),
        },
        actionFlags: projectFields(p.actionFlags, ACTION_FLAG_FIELDS),
    };
}

const namesByReader = (rules: Ruleset) => ({
    own: hiddenNamesOf(rules),
    other: hiddenNamesOf(rules, { allies: true }),
});

/** Server-side: what `viewer` may learn about each participant; own and ally participants stay whole but for effect DCs, the rest is projected (HP to a health bucket, no AC/scores/ext). */
export function redactParticipantsForViewer(
    viewer: Viewer,
    participants: BattleParticipant[],
    rules: Ruleset
): BattleParticipant[] {
    if (viewer.isDM) return participants;

    const redact = slotRedactor(rules);

    const names = namesByReader(rules);

    const redacted = participants.map((p) =>
        isExact(p, viewer)
            ? // the own check keeps its title, see `veiledCheck`
              scrubHiddenNames(
                  withShownScales(
                      withHiddenDcs(p),
                      rules,
                      controlledBy(p, viewer)
                  ),
                  names.own,
                  { skip: 'fallback' }
              )
            : scrubHiddenNames(redactOne(p, redact, rules), names.other)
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
    redact: SlotRedact,
    rules: Ruleset
): BattleParticipantPatch {
    const { basicInfo, abilities, combatStats, battleData, actionFlags } =
        patch;

    const cleared = patch.cleared?.filter((key) =>
        BATTLE_DATA_CLEARABLE.has(key)
    );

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
                    actionBudget: otherSideBudget(battleData.actionBudget),
                    scales: otherSideScales(battleData.scales, rules),
                    lastCheck:
                        battleData.lastCheck &&
                        visibleLastCheck(battleData.lastCheck, rules, {
                            ownSide: false,
                            controls: false,
                        }),
                    resolvedAbilities:
                        battleData.resolvedAbilities &&
                        redactAbilities(
                            withoutHiddenScaleAbilities(
                                battleData.resolvedAbilities,
                                rules,
                                false
                            )
                        ),
                    pendingChecks:
                        battleData.pendingChecks &&
                        redactChecks(
                            battleData.pendingChecks,
                            owner.battleData.resolvedAbilities ?? []
                        ),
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

    const names = namesByReader(rules);

    const redacted = patches.map((patch) => {
        const owner = byId.get(patch.id);

        return owner && !isExact(owner, viewer)
            ? scrubHiddenNames(
                  redactPatch(patch, owner, redact, rules),
                  names.other
              )
            : scrubHiddenNames(
                  withShownScales(
                      withHiddenDcs(patch),
                      rules,
                      !!owner && controlledBy(owner, viewer)
                  ),
                  names.own,
                  { skip: 'fallback' }
              );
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
