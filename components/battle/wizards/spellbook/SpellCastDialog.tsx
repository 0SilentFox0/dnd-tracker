import { useTranslations } from 'next-intl';
import { Loader2, Sparkles } from 'lucide-react';

import { btn, primaryBtn } from '../attack/shared';
import { TargetButton } from '../TargetButton';
import { CastSource } from './CastSource';
import { IngredientsLine } from './IngredientsLine';
import { SaveRolls } from './SaveRolls';
import {
    type Book,
    ChoicePicker,
    OptionPicker,
    PassengerPicker,
} from './SpellCastPickers';
import { SpellSummary } from './SpellSummary';

import { AiRollButton, DamageDice } from '@/components/battle/hud/DiceInput';
import { LayerRollField } from '@/components/battle/magic/LayerRollField';
import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import { HUD_SURFACE, HudButton } from '@/components/hud';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import {
    canGoBack,
    choiceMissing,
    optionMissing,
    reaimDue,
    rollsComplete,
} from '@/lib/utils/battle/flows';
import type { BattleParticipant } from '@/types/battle';

const ghost = cn(btn, 'border-hud-line');

const primary = cn(btn, primaryBtn, 'disabled:opacity-50');

function BackCancel({ book, disabled }: { book: Book; disabled?: boolean }) {
    const tc = useTranslations('common.actions');

    const { state, actions } = book;

    return (
        <div className="mt-3 grid grid-cols-2 gap-2">
            <HudButton
                type="button"
                disabled={disabled || !canGoBack(state)}
                onClick={actions.back}
                className={cn(ghost, 'disabled:opacity-50')}
            >
                ← {tc('back')}
            </HudButton>
            <HudButton
                type="button"
                disabled={disabled}
                onClick={actions.close}
                className={ghost}
            >
                {tc('cancel')}
            </HudButton>
        </div>
    );
}

function TargetsStep({ book }: { book: Book }) {
    const tw = useTranslations('battleWizards.spell.cast');

    const ta = useTranslations('battleWizards.spell.aim');

    const text = useText();

    const { state, view, actions } = book;

    const blockReason = (t: BattleParticipant) => {
        if (view.filteredOut(t)) return tw('notSuitable');

        const unseen = view.unseenPlace(t);

        return unseen ? text(unseen) : tw('outOfRange');
    };

    const max = state.pick?.maxTargets;

    return (
        <>
            {max !== undefined && (
                <p className="mb-2 text-sm text-hud-soft">
                    {ta('chosen')} · {state.targetIds.length}/{max}
                </p>
            )}
            <div className="space-y-2">
                {view.targets.map((t) => {
                    const reachable = view.inRange(t);

                    return (
                        <TargetButton
                            key={t.basicInfo.id}
                            participant={t}
                            tone="enemy"
                            selected={state.targetIds.includes(t.basicInfo.id)}
                            disabled={!reachable}
                            onClick={() => actions.toggleTarget(t.basicInfo.id)}
                            trailing={
                                !reachable && (
                                    <span className="ml-auto text-sm italic">
                                        {blockReason(t)}
                                    </span>
                                )
                            }
                        />
                    );
                })}
            </div>
            {view.chain.length > 0 && (
                <div className="hud-sc mt-3 text-sm">
                    {tw('chain', {
                        chain: view.chain
                            .map((p, i) => `${i + 1}. ${p.basicInfo.name}`)
                            .join(', '),
                    })}
                </div>
            )}
            <HudButton
                type="button"
                disabled={state.targetIds.length === 0}
                onClick={actions.confirmTargets}
                className={cn(primary, 'mt-3 w-full')}
            >
                {state.reaiming ? tw('nextSummary') : tw('next')}
            </HudButton>
            <BackCancel book={book} />
        </>
    );
}

function RollsStep({ book }: { book: Book }) {
    const tw = useTranslations('battleWizards.spell.cast');

    const tt = useTranslations('battleWizards.spell.book.targets');

    const CastTest = useSystemBattleUi().CastTest;

    const text = useText();

    const { state, view, actions } = book;

    const { selected } = view;

    return (
        <>
            {view.cast && CastTest ? (
                <>
                    <CastTest book={book} />
                    {view.failPrice && (
                        <p className="mt-2 text-sm text-hud-muted">
                            {text(view.failPrice)}
                        </p>
                    )}
                </>
            ) : (
                <>
                    <SaveRolls
                        targets={view.saveTargets}
                        saves={state.saves}
                        onChange={actions.setSave}
                    />
                    <SaveRolls
                        targets={view.attackTargets}
                        saves={state.attacks}
                        onChange={actions.setAttack}
                        title={tw('attackRoll')}
                    />
                </>
            )}
            {!view.cast && view.attackTargets.length > 0 && (
                <p className="mt-1 text-xs text-hud-muted italic">
                    {tw('serverD20')}
                </p>
            )}
            {state.pick?.layerRoll && <LayerRollField book={book} />}
            {state.pick?.inputDice && (
                <Label
                    variant="plain"
                    className="mt-3 flex items-center justify-between gap-3 text-sm"
                >
                    <span className="hud-sc font-bold">
                        {state.pick.inputDice.label}
                    </span>
                    <NumberInput
                        min={1}
                        max={state.pick.inputDice.max}
                        emptyValue={1}
                        value={state.inputCount ?? 1}
                        onChange={actions.setInputCount}
                        className="w-20 rounded-sm border border-hud-line bg-transparent px-2 py-1 text-right"
                    />
                </Label>
            )}
            {state.pick && state.pick.diceSlots.length > 0 && (
                <>
                    <div className="hud-sc mt-4 text-lg font-bold">
                        {tw('dice')}
                        {selected ? ` · ${view.formulaOf(selected)}` : ''}
                    </div>
                    <DamageDice
                        slots={state.pick.diceSlots}
                        values={state.damage}
                        onChange={actions.setDamage}
                    />
                </>
            )}
            <div className="mt-3 grid grid-cols-[1.25fr_1fr] gap-2">
                <AiRollButton onClick={actions.aiDamage} />
                <HudButton
                    type="button"
                    disabled={!rollsComplete(state)}
                    onClick={actions.toSummary}
                    className={primary}
                >
                    {reaimDue(state)
                        ? tt(
                              state.pick?.targetMode === 'template'
                                  ? 'template'
                                  : 'pick'
                          )
                        : tw('nextSummary')}
                </HudButton>
            </div>
            <BackCancel book={book} />
        </>
    );
}

function SummaryStep({ book }: { book: Book }) {
    const tw = useTranslations('battleWizards.spell.cast');

    const { state, view, actions } = book;

    const { selected } = view;

    const submitting = state.step === 'submitting';

    return (
        <>
            {selected && (
                <SpellSummary
                    spell={selected}
                    state={state}
                    targets={view.namedTargets}
                    formula={view.formulaOf(selected)}
                    targeting={view.definitionOf(selected).targeting}
                    slotCost={
                        view.magic && !view.layered
                            ? null
                            : view.slotCostLabel(selected)
                    }
                    health={view.healthChosen}
                />
            )}
            <IngredientsLine
                line={view.ingredients}
                onUse={actions.setUseIngredient}
            />
            <OptionPicker book={book} />
            <ChoicePicker book={book} />
            <PassengerPicker book={book} />
            <HudButton
                type="button"
                disabled={
                    submitting ||
                    optionMissing(state) ||
                    choiceMissing(state) ||
                    !!view.ingredients?.blocked
                }
                onClick={actions.submit}
                className={cn(primary, 'mt-3 w-full')}
            >
                {submitting ? (
                    <Loader2 className="size-5 animate-spin" />
                ) : (
                    <>
                        <Sparkles className="size-5" />
                        {tw('apply')}
                    </>
                )}
            </HudButton>
            <BackCancel book={book} disabled={submitting} />
        </>
    );
}

export function SpellCastDialog({ book }: { book: Book }) {
    const tw = useTranslations('battleWizards.spell');

    const { state, view, actions } = book;

    const { step } = state;

    const open =
        (step === 'targets' && !view.mapTargeting) ||
        step === 'rolls' ||
        step === 'summary' ||
        step === 'submitting';

    return (
        <ResponsiveDialog
            open={open}
            onOpenChange={(o) => !o && actions.close()}
            title={view.selected?.name ?? tw('fallbackName')}
            className={HUD_SURFACE}
        >
            {step !== 'submitting' &&
                (!view.cast || view.layered) &&
                view.slot.options.length > 0 && <CastSource book={book} />}
            {step === 'targets' && <TargetsStep book={book} />}
            {step === 'rolls' && <RollsStep book={book} />}
            {(step === 'summary' || step === 'submitting') && (
                <SummaryStep book={book} />
            )}
        </ResponsiveDialog>
    );
}
