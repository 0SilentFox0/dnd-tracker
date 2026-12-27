import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { SelectItem } from '@/components/ui/select';
import { SelectField } from '@/components/ui/select-field';
import { BATTLE_SELECT_TRIGGER_CLASS } from '@/lib/constants/battle';
import type { useSpellBook } from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';

type Book = ReturnType<typeof useSpellBook>;

export function SlotSelect({ book }: { book: Book }) {
    const tw = useTranslations('battleWizards.spell');

    const text = useText();

    const { options, value } = book.view.slot;

    if (options.length === 0) return null;

    const title = book.view.layered ? tw('pay.title') : tw('slot');

    // an explicit option spends health: it stands last, in the danger colour, and is never preselected
    const shown = value ?? options.find((o) => !o.explicit)?.key ?? '';

    const risky = options.some((o) => o.explicit);

    return (
        <Label
            variant="plain"
            className={cn(
                'mb-3 flex items-center justify-between gap-3 text-sm',
                book.view.layered && 'flex-wrap'
            )}
        >
            {title}
            <SelectField
                aria-label={title}
                value={shown}
                onValueChange={book.actions.setSlot}
                triggerClassName={cn(
                    BATTLE_SELECT_TRIGGER_CLASS,
                    'w-auto min-w-0',
                    options.find((o) => o.key === shown)?.explicit &&
                        'text-hud-danger'
                )}
                options={options.map((o) => ({
                    value: o.key,
                    label: text(o.label),
                }))}
            >
                {risky
                    ? options.map((o) => (
                          <SelectItem
                              key={o.key}
                              value={o.key}
                              className={cn(o.explicit && 'text-hud-danger')}
                          >
                              {text(o.label)}
                          </SelectItem>
                      ))
                    : undefined}
            </SelectField>
        </Label>
    );
}
