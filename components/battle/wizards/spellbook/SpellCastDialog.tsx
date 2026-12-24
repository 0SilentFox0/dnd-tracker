import { useTranslations } from 'next-intl';
import { Loader2, Sparkles } from 'lucide-react';

import { btn, primaryBtn } from '../attack/shared';
import { TargetButton } from '../TargetButton';
import { CastSource } from './CastSource';
import { IngredientsLine } from './IngredientsLine';
import { SaveRolls } from './SaveRolls';
import { SpellSummary } from './SpellSummary';

import { AiRollButton, DamageDice } from '@/components/battle/hud/DiceInput';
import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import { HUD_SURFACE, HudButton } from '@/components/hud';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Radio } from '@/components/ui/radio';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { SelectField } from '@/components/ui/select-field';
import { BATTLE_SELECT_TRIGGER_CLASS } from '@/lib/constants/battle';
import { useAbilityText } from '@/lib/hooks/abilities';
import type { useSpellBook } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';
import {
    canGoBack,
    choiceMissing,
    optionMissing,
    rollsComplete,
} from '@/lib/utils/battle/flows';
import type { BattleParticipant } from '@/types/battle';

type Book = ReturnType<typeof useSpellBook>;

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

function blockReason(view: Book['view'], t: BattleParticipant) {
    if (view.filteredOut(t)) return 'notSuitable';

    return view.inFog(t) ? 'inFog' : 'outOfRange';
}

function TargetsStep({ book }: { book: Book }) {
    const tw = useTranslations('battleWizards.spell.cast');

    const { state, view, actions } = book;

    return (
        <>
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
                                        {tw(blockReason(view, t))}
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
                {tw('next')}
            </HudButton>
            <BackCancel book={book} />
        </>
    );
}

function RollsStep({ book }: { book: Book }) {
    const tw = useTranslations('battleWizards.spell.cast');

    const CastTest = useSystemBattleUi().CastTest;

    const { state, view, actions } = book;

    const { selected } = view;

    return (
        <>
            {view.cast && CastTest ? (
                <CastTest book={book} />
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
            {state.pick?.inputDice && (
                <Label
                    variant="plain"
                    className="mt-3 flex items-center justify-between gap-3 text-sm"
                >
                    <span className="hud-sc font-bold">
                        {state.pick.inputDice.label}
                    </span>
                    <Input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={state.pick.inputDice.max}
                        value={state.inputCount ?? 1}
                        onChange={(e) =>
                            actions.setInputCount(Number(e.target.value))
                        }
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
                    {tw('nextSummary')}
                </HudButton>
            </div>
            <BackCancel book={book} />
        </>
    );
}

function OptionPicker({ book }: { book: Book }) {
    const tw = useTranslations('battleWizards.spell.cast');

    const text = useAbilityText();

    const { state, actions } = book;

    if (!state.pick?.options) return null;

    return (
        <fieldset className="mt-3 space-y-1 text-sm">
            <legend className="hud-sc mb-1 font-bold">
                {tw('pickOption')}
            </legend>
            {text.lines(state.pick.options).map((label, i) => (
                <Label
                    variant="plain"
                    key={i}
                    className="flex items-start gap-2"
                >
                    <Radio
                        name="spell-option"
                        checked={state.optionIndex === i}
                        onChange={() => actions.setOption(i)}
                        className="mt-1"
                    />
                    {label}
                </Label>
            ))}
        </fieldset>
    );
}

function ChoicePicker({ book }: { book: Book }) {
    const tw = useTranslations('battleWizards.spell.cast');

    const { castChoices } = book.view;

    if (!castChoices) return null;

    const label = tw(castChoices.kind === 'unit' ? 'pickForm' : 'pickSpell');

    const select = (
        options: { id: string; label: string }[],
        value: string | undefined,
        onChange: (id: string) => void,
        aria: string
    ) => (
        <SelectField
            aria-label={aria}
            value={value ?? ''}
            onValueChange={onChange}
            triggerClassName={`${BATTLE_SELECT_TRIGGER_CLASS} w-auto`}
            options={options.map((o) => ({ value: o.id, label: o.label }))}
        />
    );

    if (castChoices.perTarget)
        return (
            <div className="mt-3 space-y-2 text-sm">
                {castChoices.perTarget.map((row) => (
                    <Label
                        variant="plain"
                        key={row.targetId}
                        className="flex items-center justify-between gap-3"
                    >
                        {row.name}
                        {select(
                            row.options,
                            book.state.pickedIds?.[row.targetId],
                            (id) => book.actions.setPickedFor(row.targetId, id),
                            `${label}: ${row.name}`
                        )}
                    </Label>
                ))}
            </div>
        );

    return (
        <Label
            variant="plain"
            className="mt-3 flex items-center justify-between gap-3 text-sm"
        >
            {label}
            {select(
                castChoices.options,
                book.state.pickedId,
                book.actions.setPicked,
                label
            )}
        </Label>
    );
}

function PassengerPicker({ book }: { book: Book }) {
    const tw = useTranslations('battleWizards.spell.cast');

    const options = book.view.passengerOptions;

    if (!options) return null;

    return (
        <Label
            variant="plain"
            className="mt-3 flex items-center justify-between gap-3 text-sm"
        >
            {tw('pickPassenger')}
            <SelectField
                aria-label={tw('pickPassenger')}
                value={book.state.passengerId ?? NO_PASSENGER}
                onValueChange={(id) =>
                    book.actions.setPassenger(
                        id === NO_PASSENGER ? undefined : id
                    )
                }
                triggerClassName={`${BATTLE_SELECT_TRIGGER_CLASS} w-auto`}
                options={[
                    { value: NO_PASSENGER, label: tw('noPassenger') },
                    ...options.map((o) => ({ value: o.id, label: o.label })),
                ]}
            />
        </Label>
    );
}

const NO_PASSENGER = '__none';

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
                    targets={view.targets}
                    formula={view.formulaOf(selected)}
                    targeting={view.definitionOf(selected).targeting}
                    slotCost={view.magic ? null : view.slotCostLabel(selected)}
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
                !view.cast &&
                view.slot.options.length > 0 && <CastSource book={book} />}
            {step === 'targets' && <TargetsStep book={book} />}
            {step === 'rolls' && <RollsStep book={book} />}
            {(step === 'summary' || step === 'submitting') && (
                <SummaryStep book={book} />
            )}
        </ResponsiveDialog>
    );
}
