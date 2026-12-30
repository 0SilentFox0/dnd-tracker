import type { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import { slotCostLabelOf } from '@/lib/hooks/battle/spells/spell-book-labels';
import { outOfSlots } from '@/lib/hooks/battle/spells/spell-slot-gate';
import type { useCastChoices } from '@/lib/hooks/battle/spells/useCastChoices';
import type { useIngredientPlan } from '@/lib/hooks/battle/spells/useIngredientPlan';
import type { useSpellBookTargets } from '@/lib/hooks/battle/spells/useSpellBookTargets';
import type { useText } from '@/lib/i18n/react/use-text';
import { joinLines, textRef } from '@/lib/i18n/translate/text-ref';
import { reactionBlockerOf } from '@/lib/utils/battle/actions/access';
import { costOfSpell } from '@/lib/utils/battle/economy/costs';
import {
    costBlocked,
    grantLabel as grantLabelOf,
    grantOptionValue,
    inlineGrantLabel,
    inlineGrantOf,
    spellBlockedBySlots,
    spellDefinition,
    type SpellFlowState,
    type spellSaveTargets,
    spellSlotsLeft,
    type spellSourceModel,
    type spellWidening,
} from '@/lib/utils/battle/flows';
import { passengerCandidates } from '@/lib/utils/battle/spell/cast/movement/move-self';
import { verbalCastBlocked } from '@/lib/utils/battle/spell/cast/steps/spell-failure';
import { creatureMana } from '@/lib/utils/battle/spell/pay/creature-mana';
import { ownPayOf } from '@/lib/utils/battle/spell/pay/own-pay';
import {
    isFallbackHealth,
    layerOf,
    payOptions,
} from '@/lib/utils/battle/spell/pay/reader';
import { replacesSlots } from '@/lib/utils/battle/spell/pay/units';
import {
    spellLimitBlock,
    spellLimitLine,
} from '@/lib/utils/battle/spell/source/limits';
import { slotLevels } from '@/lib/utils/battle/view';
import {
    actionPriceText,
    shortReason,
} from '@/lib/utils/battle/view/dock/action-price';
import {
    layerRollHint,
    payBlockReason,
    spellPriceTag,
    testFailLine,
} from '@/lib/utils/battle/view/magic';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { groupSpellsByLevel } from '@/lib/utils/spells/group-by-level';
import type { BattleParticipant } from '@/types/battle';
import type { BookSpell } from '@/types/content/spells';
import type { LogLine } from '@/types/text';

type Targeting = ReturnType<typeof useSpellBookTargets>;

interface SpellBookViewInput {
    scene: ReturnType<typeof useBattleSceneData>;
    text: ReturnType<typeof useText>;
    caster: BattleParticipant | null;
    flow: SpellFlowState;
    spells: BookSpell[];
    byLevel: ReturnType<typeof groupSpellsByLevel>;
    selected: BookSpell | null;
    flags: {
        magic: boolean;
        attackDice: number | null | undefined;
        free: boolean;
        special: boolean;
        /** Actions are not counted by the book */
        bypassCost: boolean;
        /** Nothing is taken from a slot or a reserve */
        bypassReserve: boolean;
        universalSlot: boolean;
    };
    targeting: Targeting;
    saveTargets: ReturnType<typeof spellSaveTargets>;
    source: ReturnType<typeof spellSourceModel>;
    ingredients: ReturnType<typeof useIngredientPlan>;
    castChoices: ReturnType<typeof useCastChoices>;
    wideningOf: (s: BookSpell) => ReturnType<typeof spellWidening>;
}

/** `all` names every grant of the spell, `used` only the one this cast takes */
function grantLabelsOf(
    caster: BattleParticipant | null,
    {
        grantsOf,
        grantOf,
        paidOtherwise,
    }: Pick<SpellBookViewInput['source'], 'grantsOf' | 'grantOf'> & {
        paidOtherwise: boolean;
    }
) {
    const all = (s: BookSpell) =>
        s.grantKey
            ? inlineGrantLabel(caster, inlineGrantOf(caster, s))
            : grantLabelOf(caster, grantsOf(s));

    const used = (s: BookSpell) => {
        if (paidOtherwise) return undefined;

        const grant = s.grantKey ? undefined : grantOf(s);

        return grant ? grantLabelOf(caster, [grant]) : all(s);
    };

    return { all, used };
}

function paidCaption(
    rules: Parameters<typeof payOptions>[0],
    caster: BattleParticipant | null,
    spell: BookSpell,
    slotKey: string | undefined
) {
    if (!caster || !layerOf(caster) || ownPayOf(rules, spell)) return undefined;

    const options = payOptions(rules, caster, spell);

    return (
        options.find((o) => o.key === slotKey) ??
        options.find((o) => !isFallbackHealth(caster, o.key))
    )?.label;
}

export function creatureCaption(
    rules: Parameters<typeof creatureMana>[1],
    caster: BattleParticipant | null
) {
    const share = caster && creatureMana(caster, rules);

    return share
        ? textRef('battleWizards.spell.pay.creature', share)
        : undefined;
}

const sourceValueOf = (
    grant: SpellBookViewInput['source']['selectedGrant'],
    slotKey: SpellFlowState['slotKey']
) => {
    if (grant) return grantOptionValue(grant);

    return slotKey ? `slot:${slotKey}` : '';
};

const passengersOf = (...scene: Parameters<typeof passengerCandidates>) =>
    passengerCandidates(...scene).map((p) => ({
        id: p.basicInfo.id,
        label: p.basicInfo.name,
    }));

/** What the book asks about one spell before it can be cast */
function spellChecks({
    scene,
    caster,
    spells,
    selected,
    state,
    flags: { free, special, bypassCost, bypassReserve },
    source: { grantsOf, grantOf, canSlot, slotChoices, selectedGrant },
    layer,
}: Pick<SpellBookViewInput, 'scene' | 'caster' | 'spells' | 'selected'> & {
    state: Targeting['state'];
    flags: Pick<
        SpellBookViewInput['flags'],
        'free' | 'special' | 'bypassCost' | 'bypassReserve'
    >;
    source: Pick<
        SpellBookViewInput['source'],
        'grantsOf' | 'grantOf' | 'canSlot' | 'slotChoices' | 'selectedGrant'
    >;
    layer: ReturnType<typeof layerOf>;
}) {
    const order = scene.battle.initiativeOrder;

    const actionPrice = (s: BookSpell) =>
        free ? undefined : actionPriceText(costOfSpell(s), scene.battle.rules);

    return {
        actionPrice,
        /** the actions it lacks, when the turn has some left but not enough */
        actionReason: (s: BookSpell) =>
            caster && !free && !bypassCost
                ? shortReason(caster, [costOfSpell(s)], scene.battle.rules)
                : undefined,
        priceTag: (s: BookSpell) => {
            const own =
                caster && !free && !grantOf(s)
                    ? spellPriceTag(scene.battle.rules, caster, s)
                    : undefined;

            const parts = [actionPrice(s), own].filter(
                (l): l is LogLine => !!l
            );

            return parts.length ? joinLines(parts, ' · ') : undefined;
        },
        payBlock: (s: BookSpell) =>
            caster && !bypassReserve && !grantOf(s)
                ? payBlockReason(scene.battle.rules, caster, s)
                : undefined,
        /** Only health could pay: the player has to pick it themselves */
        unpicked: (s: BookSpell) =>
            !!layer &&
            s.id === selected?.id &&
            !selectedGrant &&
            !state.slotKey &&
            slotChoices.length > 0 &&
            slotChoices.every((o) => o.explicit),
        slotLeft: (level: number) =>
            spellSlotsLeft(
                caster,
                level,
                bypassCost ||
                    spells.some((s) => s.level === level && !!grantOf(s))
            ),
        ownPaid: (s: BookSpell) => !!ownPayOf(scene.battle.rules, s),
        noSlot: (s: BookSpell) =>
            (!canSlot(s) ||
                (!!caster && !!layerOf(caster)) ||
                !!ownPayOf(scene.battle.rules, s)) &&
            spellBlockedBySlots(
                caster,
                s.level,
                bypassReserve,
                scene.battle.rules,
                s.id,
                s.casting
            ),
        verbalBlocked: (s: BookSpell) =>
            !!caster &&
            !free &&
            verbalCastBlocked(caster, order, {
                components: { v: !!s.componentFlags?.v },
            }),
        limitBlock: (s: BookSpell) => {
            const block =
                caster && !free
                    ? spellLimitBlock(
                          caster,
                          s.id,
                          s.casting?.limits,
                          scene.battle.currentRound
                      )
                    : null;

            return block ? spellLimitLine(block) : null;
        },
        costUsed: (s: BookSpell) =>
            costBlocked({
                caster,
                spell: s,
                definitionCost: spellDefinition(s).cost,
                grants: s.grantKey
                    ? [inlineGrantOf(caster, s)].filter((g) => !!g)
                    : grantsOf(s),
                grant: s.grantKey ? inlineGrantOf(caster, s) : grantOf(s),
                slotKey: state.slotKey,
                free,
                bypassCost,
                special: !!special,
                isDM: scene.viewer.isDM,
                isMyTurn:
                    order[scene.battle.currentTurnIndex]?.basicInfo.id ===
                    caster?.basicInfo.id,
                reactionBlocked:
                    !!caster && !!reactionBlockerOf(scene.battle.rules, caster),
                rules: scene.battle.rules,
            }),
    };
}

type Scene = SpellBookViewInput['scene'];

function castPreviewOf(
    scene: Scene,
    caster: BattleParticipant | null,
    selected: BookSpell | null,
    state: SpellFlowState
) {
    if (!caster || !selected || !state.pick?.castTest) return null;

    const { tested } = ruleSystemOf(scene.battle.rules).magic;

    return (
        tested?.castPreview(
            caster,
            selected.casting?.magic,
            scene.battle.rules
        ) ?? null
    );
}

/** The roll a campaign payment asks for, at the level the spell goes out */
function rollHintOf(
    scene: Scene,
    caster: BattleParticipant | null,
    selected: BookSpell | null,
    state: SpellFlowState,
    slotChoices: SpellBookViewInput['source']['slotChoices']
) {
    if (!state.pick?.layerRoll || !caster || !selected) return null;

    const chosen = slotChoices.find((o) => o.key === state.slotKey);

    const level = Math.max(
        chosen?.castLevel ?? state.castLevel ?? 0,
        selected.level
    );

    return layerRollHint(scene.battle.rules, caster, level);
}

/** What a failed test of the base would take; `own` is a spell the hero pays for */
function failPriceOf(
    scene: Scene,
    caster: BattleParticipant | null,
    own: BookSpell | null,
    slotKey: string | undefined
) {
    return caster && own
        ? testFailLine(scene.battle.rules, caster, own, slotKey)
        : undefined;
}

export function buildSpellBookView({
    scene,
    text,
    caster,
    flow,
    spells,
    byLevel,
    selected,
    flags,
    targeting: { state, view: aiming },
    saveTargets,
    source: {
        grantsOf,
        grantOf,
        canSlot,
        slotChoices,
        selectedGrant,
        sourceOptions,
        castLevelOptions,
        formulaOf,
    },
    ingredients,
    castChoices,
    wideningOf,
}: SpellBookViewInput) {
    const { magic, attackDice, free, special, universalSlot } = flags;

    const order = scene.battle.initiativeOrder;

    const map = scene.battle.map ?? null;

    const grantLabels = grantLabelsOf(caster, {
        grantsOf,
        grantOf,
        paidOtherwise: free || !!state.slotKey,
    });

    const layer = caster ? layerOf(caster) : undefined;

    const own = free || selectedGrant ? null : selected;

    const checks = spellChecks({
        scene,
        caster,
        spells,
        selected,
        state,
        flags,
        source: { grantsOf, grantOf, canSlot, slotChoices, selectedGrant },
        layer,
    });

    return {
        rules: scene.battle.rules,
        castChoices,
        passengerOptions:
            state.pick?.passenger && caster
                ? passengersOf(map, order, caster)
                : null,
        cast: magic ? castPreviewOf(scene, caster, selected, state) : null,
        caster,
        spells,
        byLevel,
        selected,
        ...aiming,
        saveTargets,
        formulaOf: (s: BookSpell) => text(formulaOf(s)),
        wideningOf,
        definitionOf: spellDefinition,
        slots: caster ? slotLevels(caster) : [],
        universalSlot,
        free,
        timing: selected?.casting,
        ingredients,
        pendingCast: caster?.battleData.pendingCast,
        canFastForward: scene.viewer.isDM,
        grantLabel: grantLabels.all,
        sourceOptions,
        sourceValue: sourceValueOf(selectedGrant, flow.slotKey),
        castLevelOptions,
        castLevelValue: flow.castLevel ?? selectedGrant?.castLevel,
        magic,
        /** The campaign decides what pays for this hero's spells */
        layered: !!layer,
        slotsHidden: magic || replacesSlots(layer?.pay),
        healthChosen: !!layer && !!state.slotKey?.startsWith('hp:'),
        rollHint: rollHintOf(scene, caster, selected, state, slotChoices),
        failPrice: failPriceOf(scene, caster, own, state.slotKey),
        slotCostLabel: (s: BookSpell) =>
            slotCostLabelOf(s, {
                price: checks.actionPrice(s),
                special: !!special,
                grantLabel: grantLabels.used(s),
                fallback: {
                    free,
                    universal: universalSlot,
                    weighed: !!layer?.weight,
                    chosen: slotChoices.find((o) => o.key === state.slotKey)
                        ?.label,
                    paid:
                        paidCaption(
                            scene.battle.rules,
                            caster,
                            s,
                            state.slotKey
                        ) ?? creatureCaption(scene.battle.rules, caster),
                },
            }),
        slot: { options: slotChoices, value: state.slotKey },
        attackTargets:
            state.pick?.needsAttackRolls && attackDice
                ? aiming.targets.filter((t) =>
                      state.targetIds.includes(t.basicInfo.id)
                  )
                : [],
        ...checks,
    };
}

type SpellBookView = ReturnType<typeof buildSpellBookView>;

/** The spell cannot be cast now: cast by hand, out of slots or actions, silenced, or over a limit */
export const castBlocked = (view: SpellBookView, spell: BookSpell) =>
    spell.executionMode === 'manual' ||
    outOfSlots(view, spell) ||
    view.unpicked(spell) ||
    view.costUsed(spell) ||
    view.verbalBlocked(spell) ||
    !!view.limitBlock(spell);

/** A long cast with rounds still to go: the button prepares instead of casting */
export const preparingCast = (
    view: SpellBookView,
    spell: BookSpell,
    pendingRounds: number | undefined
) =>
    !view.free &&
    spell.cost === 'long' &&
    (pendingRounds ?? view.timing?.rounds ?? 0) > 1;
