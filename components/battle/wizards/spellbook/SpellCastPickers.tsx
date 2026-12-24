import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { Radio } from '@/components/ui/radio';
import { SelectField } from '@/components/ui/select-field';
import { BATTLE_SELECT_TRIGGER_CLASS } from '@/lib/constants/battle';
import { useAbilityText } from '@/lib/hooks/abilities';
import type { useSpellBook } from '@/lib/hooks/battle';

export type Book = ReturnType<typeof useSpellBook>;

export function OptionPicker({ book }: { book: Book }) {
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

export function ChoicePicker({ book }: { book: Book }) {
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

export function PassengerPicker({ book }: { book: Book }) {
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
