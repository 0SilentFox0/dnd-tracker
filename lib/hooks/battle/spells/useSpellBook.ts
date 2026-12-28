'use client';

import { useReducer, useState } from 'react';

import {
    useBattleSceneActions,
    useBattleSceneData,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useBattleRules } from '@/lib/hooks/battle/scene/useBattleRules';
import { spellPickBuilder } from '@/lib/hooks/battle/spells/spell-pick-builder';
import { spellBookActions } from '@/lib/hooks/battle/spells/spellBookActions';
import { buildSpellBookView } from '@/lib/hooks/battle/spells/spellBookView';
import { useBookSpells } from '@/lib/hooks/battle/spells/useBookSpells';
import { useCastChoices } from '@/lib/hooks/battle/spells/useCastChoices';
import { useIngredientPlan } from '@/lib/hooks/battle/spells/useIngredientPlan';
import { useSpellAutoPick } from '@/lib/hooks/battle/spells/useSpellAutoPick';
import { useSpellBookTargets } from '@/lib/hooks/battle/spells/useSpellBookTargets';
import { useSpellCastSubmit } from '@/lib/hooks/battle/spells/useSpellCastSubmit';
import { useSubmitTicket } from '@/lib/hooks/common/useSubmitTicket';
import { useText } from '@/lib/i18n/react/use-text';
import {
    casterUsesUniversalSlot,
    initialSpellFlow,
    spellFlow,
    spellSaveTargets,
    spellSourceModel,
    spellWidening,
} from '@/lib/utils/battle/flows';
import { layerOf } from '@/lib/utils/battle/spell/pay/reader';
import type { BattleParticipant } from '@/types/battle';
import type { BookSpell } from '@/types/content/spells';

export {
    useBonusSpells,
    useReactionSpells,
    useSpellBookPrefetch,
} from '@/lib/hooks/battle/spells/useBattleSpellLibrary';

export type { BookSpell };

const grantedLevel = (caster: BattleParticipant | null, spellId: string) =>
    caster?.spellcasting.grants?.find((g) => g.spellId === spellId)?.castLevel;

/** What the book leaves uncounted; a base with a casting test has no price of its own, but the campaign may set one */
const bypassOf = (
    caster: BattleParticipant | null,
    costFree: boolean,
    magic: boolean
) => ({
    bypassCost: costFree || magic,
    bypassReserve: costFree || (magic && !(caster && layerOf(caster))),
});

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

    const bypass = bypassOf(caster, costFree, magic);

    const { spells, byLevel, levels, selected } = useBookSpells(
        caster,
        {
            isOpen,
            free,
            specialSpellId: special?.spellId,
            reactionsOnly: options.reactionsOnly,
        },
        { flow, dispatch }
    );

    const order = scene.battle.initiativeOrder;

    const build = spellPickBuilder(caster, scene.battle, {
        tested: magic && !costFree,
        costFree,
    });

    if (flow.step === 'book' && special && spells[0])
        dispatch({
            type: 'PICK',
            pick: build(spells[0], {
                castLevel: grantedLevel(caster, special.spellId),
            }),
        });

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
        bypass.bypassReserve,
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
            ...bypass,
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
        bypassReserve: bypass.bypassReserve,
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
