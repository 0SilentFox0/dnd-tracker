import type { SpellBookActionsContext } from '@/lib/hooks/battle/spells/spell-actions-types';
import { spellSourceActions } from '@/lib/hooks/battle/spells/spell-source-actions';
import { textRef } from '@/lib/i18n/text-ref';
import { spellPayload } from '@/lib/utils/battle/flows';
import { slotLevels } from '@/lib/utils/battle/view';
import { cryptoRandom, rollDie } from '@/lib/utils/common/dice';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';

/** Rolls the dice the caster has not entered: damage always, saves and attacks where they are missing */
function rollMissing({
    flow: { state, dispatch },
    saveTargetIds,
    dice,
}: SpellBookActionsContext) {
    state.pick?.diceSlots.forEach((sides, i) =>
        dispatch({
            type: 'SET_DAMAGE',
            index: i,
            value: rollDie(sides, cryptoRandom),
        })
    );

    const saveDice = dice.save;

    if (saveDice)
        saveTargetIds.forEach(
            (id) =>
                state.saves[id] === undefined &&
                dispatch({
                    type: 'SET_SAVE',
                    id,
                    value: rollDie(saveDice, cryptoRandom),
                })
        );

    const attackDice = dice.attack;

    if (state.pick?.needsAttackRolls && attackDice)
        state.targetIds.forEach(
            (id) =>
                state.attacks[id] === undefined &&
                dispatch({
                    type: 'SET_ATTACK',
                    id,
                    value: rollDie(attackDice, cryptoRandom),
                })
        );
}

export function spellBookActions(context: SpellBookActionsContext) {
    const {
        caster,
        selected,
        levels,
        flow: { state, dispatch },
        root: flow,
        scene,
        ops,
        inRange,
        setFinishLong,
        onDone,
    } = context;

    const order = scene.battle.initiativeOrder;

    const reachable = (id: string) => {
        const target = order.find((p) => p.basicInfo.id === id);

        return !target || inRange(target);
    };

    const firstUsable = (who: BattleParticipant) =>
        slotLevels(who).find((l) => l.current > 0)?.level ?? 0;

    return {
        ...spellSourceActions(context),
        open: (level?: number, casterOverride?: BattleParticipant) => {
            const who = casterOverride ?? caster;

            if (who)
                dispatch({
                    type: 'OPEN',
                    casterId: who.basicInfo.id,
                    level: level ?? firstUsable(who),
                    levels,
                });
        },
        setLevel: (level: number) => dispatch({ type: 'SET_LEVEL', level }),
        setOption: (index: number) => dispatch({ type: 'SET_OPTION', index }),
        setPassenger: (id: string | undefined) =>
            dispatch({ type: 'SET_PASSENGER', id }),
        setPicked: (id: string | undefined) =>
            dispatch({ type: 'SET_PICKED', id }),
        setPickedFor: (targetId: string, id: string | undefined) =>
            dispatch({ type: 'PICK_FOR', targetId, id }),
        setInputCount: (count: number) =>
            dispatch({ type: 'SET_INPUT', count }),
        setAttack: (id: string, v: number | undefined) =>
            dispatch({ type: 'SET_ATTACK', id, value: v }),
        prepareCast: async (cancel = false) => {
            if (!caster || !selected) return;

            try {
                await ops.castSpell.mutateAsync({
                    ...spellPayload(state),
                    spellId: cancel
                        ? (caster.battleData.pendingCast?.spellId ??
                          selected.id)
                        : selected.id,
                    targetIds: [],
                    diceRolls: [],
                    ...(cancel && { cancelCasting: true }),
                });
                dispatch({ type: 'CLOSE' });
                onDone?.();
            } catch (e) {
                dispatch({
                    type: 'FAIL',
                    error:
                        e instanceof Error
                            ? e.message
                            : textRef('battleWizards.spell.continueFailed'),
                });
            }
        },
        completeLong: () => {
            setFinishLong(true);
            dispatch({ type: 'TO_TARGETS' });
        },
        toTargets: () => {
            setFinishLong(false);
            dispatch({ type: 'TO_TARGETS' });
        },
        toggleTarget: (id: string) => {
            if (reachable(id)) dispatch({ type: 'TOGGLE_TARGET', id });
        },
        pickTarget: (id: string) => {
            if (reachable(id)) dispatch({ type: 'PICK_TARGET', id });
        },
        confirmTargets: () => {
            if (state !== flow && state.aim)
                dispatch({
                    type: 'SET_AIM',
                    aim: state.aim,
                    targetIds: state.targetIds,
                });

            dispatch({ type: 'CONFIRM_TARGETS' });
        },
        setSave: (id: string, v: number | undefined) =>
            dispatch({ type: 'SET_SAVE', id, value: v }),
        setDamage: (i: number, v: number | undefined) =>
            dispatch({ type: 'SET_DAMAGE', index: i, value: v }),
        aiDamage: () => rollMissing(context),
        setCastRoll: (roll?: number, second?: number) =>
            dispatch({ type: 'SET_CAST_ROLL', roll, second }),
        setUseIngredient: (value: boolean) =>
            dispatch({ type: 'SET_CAST_INGREDIENT', value }),
        setCastSystem: (value: SystemSlot | null) =>
            dispatch({ type: 'SET_CAST_SYSTEM', value }),
        toSummary: () => dispatch({ type: 'TO_SUMMARY' }),
        back: () => dispatch({ type: 'BACK' }),
        submit: () => dispatch({ type: 'SUBMIT' }),
        close: () => dispatch({ type: 'CLOSE' }),
    };
}
