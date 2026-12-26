'use client';

import { useMemo, useReducer, useState } from 'react';

import { useBattleRules } from '@/lib/hooks/battle/scene/useBattleRules';
import {
    useBattleSceneActions,
    useBattleSceneData,
} from '@/lib/hooks/battle/scene/useBattleScene';
import { spellPickBuilder } from '@/lib/hooks/battle/spells/spell-pick-builder';
import { spellBookActions } from '@/lib/hooks/battle/spells/spellBookActions';
import { buildSpellBookView } from '@/lib/hooks/battle/spells/spellBookView';
import { useBattleSpellLibrary } from '@/lib/hooks/battle/spells/useBattleSpellLibrary';
import { useCastChoices } from '@/lib/hooks/battle/spells/useCastChoices';
import { useIngredientPlan } from '@/lib/hooks/battle/spells/useIngredientPlan';
import { useSpellAutoPick } from '@/lib/hooks/battle/spells/useSpellAutoPick';
import { useSpellBookTargets } from '@/lib/hooks/battle/spells/useSpellBookTargets';
import { useSubmitTicket } from '@/lib/hooks/battle/attack/useSubmitTicket';
import { useSpellCastSubmit } from '@/lib/hooks/battle/spells/useSpellCastSubmit';
import { useText } from '@/lib/i18n/use-text';
import {
    casterUsesUniversalSlot,
    initialSpellFlow,
    spellFlow,
    spellSaveTargets,
    spellSourceModel,
    spellWidening,
} from '@/lib/utils/battle/flows';
import {
    groupSpellsByLevel,
    levelsWithSpells,
} from '@/lib/utils/spells/group-by-level';
import type { BattleParticipant } from '@/types/battle';
import type { BookSpell } from '@/types/spells';

export {
    useBonusSpells,
    useReactionSpells,
    useSpellBookPrefetch,
} from '@/lib/hooks/battle/spells/useBattleSpellLibrary';

export type { BookSpell };

export function useSpellBook(
    caster: BattleParticipant | null,
    options: {
        reactionsOnly?: boolean;
        allSpells?: boolean;
        onDone?: () => void;
        legendary?: { abilityKey: string; spellId: string };
    } = {}
) {
    const scene = useBattleSceneData();

    const { actions: ops } = useBattleSceneActions();

    const { tested: magic, attackDice, saveDice } = useBattleRules();

    const text = useText();

    const [finishLong, setFinishLong] = useState(false);

    const [flow, dispatch] = useReducer(spellFlow, initialSpellFlow);

    const isOpen = flow.step !== 'closed' && !!caster;

    const free = !!options.allSpells;

    const special = options.legendary;

    const costFree = free || !!special;

    const bypassCost = costFree || magic;

    const spells = useBattleSpellLibrary(caster, {
        isOpen,
        free,
        specialSpellId: special?.spellId,
        reactionsOnly: options.reactionsOnly,
    });

    const byLevel = useMemo(() => groupSpellsByLevel(spells), [spells]);

    const levels = useMemo(() => levelsWithSpells(byLevel), [byLevel]);

    if (
        flow.step === 'book' &&
        !flow.levelPinned &&
        levels.length > 0 &&
        !levels.includes(flow.level)
    ) {
        dispatch({ type: 'SPELLS_LOADED', levels });
    }

    const selected = useMemo(
        () => spells.find((s) => s.id === flow.pick?.spellId) ?? null,
        [spells, flow.pick?.spellId]
    );

    const order = scene.battle.initiativeOrder;

    const build = spellPickBuilder(caster, scene.battle, magic && !costFree);

    if (flow.step === 'book' && special && spells[0]) {
        dispatch({
            type: 'PICK',
            pick: build(spells[0], {
                castLevel: caster?.spellcasting.grants?.find(
                    (g) => g.spellId === special.spellId
                )?.castLevel,
            }),
        });
    }

    const targeting = useSpellBookTargets(caster, flow, dispatch);

    const {
        state,
        onMap,
        view: { targets, inRange },
    } = targeting;

    const saveTargets = spellSaveTargets(targets, state, scene.viewer);

    const universalSlot = casterUsesUniversalSlot(caster);

    const wideningOf = (s: BookSpell) => spellWidening(order, caster, s, onMap);

    const source = spellSourceModel(
        caster,
        flow,
        selected,
        bypassCost,
        scene.battle.rules
    );

    const { grantsOf, canSlot, slotChoices, selectedGrant } = source;

    const ingredients = useIngredientPlan(
        caster,
        selected,
        costFree || !!selectedGrant || !!selected?.grantKey,
        state.useIngredient ?? false
    );

    const ticket = useSubmitTicket(state.step);

    useSpellCastSubmit({
        caster,
        selected,
        flow: { state, dispatch },
        cast: { free, legendaryKey: special?.abilityKey, finishLong },
        onDone: options.onDone,
    });

    const castChoices = useCastChoices(state, targets, caster);

    const view = buildSpellBookView({
        scene,
        text,
        caster,
        flow,
        spells,
        byLevel,
        selected,
        flags: {
            magic,
            attackDice,
            free,
            special: !!special,
            bypassCost,
            universalSlot,
        },
        targeting,
        saveTargets,
        source,
        ingredients,
        castChoices,
        wideningOf,
    });

    const actions = spellBookActions({
        ticket,
        caster,
        selected,
        levels,
        flow: { state, dispatch },
        root: flow,
        scene,
        ops,
        source: { grantsOf, canSlot, slotChoices, selectedGrant },
        build,
        inRange,
        saveTargetIds: saveTargets.map((t) => t.basicInfo.id),
        bypassCost,
        dice: { attack: attackDice, save: saveDice },
        setFinishLong,
        onDone: options.onDone,
    });

    const autoPick = useSpellAutoPick({
        flowStep: flow.step,
        spells,
        selected,
        view,
        actions,
    });

    return {
        state,
        view: { ...view, autoPicking: autoPick.active },
        actions: { ...actions, openSpell: autoPick.openSpell },
    };
}
