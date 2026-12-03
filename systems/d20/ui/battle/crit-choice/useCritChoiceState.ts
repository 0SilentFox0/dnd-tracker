import { useState } from 'react';

import type { useCritChoiceDialog } from '@/systems/d20/hooks/battle/useCritChoiceDialog';

type Dialog = ReturnType<typeof useCritChoiceDialog>;

export type CritChoice = number | 'random';

export function useCritChoiceState({
    rows,
    submit,
}: Pick<Dialog, 'rows' | 'submit'>) {
    const [choices, setChoices] = useState<Record<string, CritChoice>>({});

    const [spend, setSpend] = useState<Record<string, boolean>>({});

    const complete = rows.every((r) => choices[r.trigger.key] !== undefined);

    const randomAll = () =>
        submit(
            Object.fromEntries(
                rows.map((r) => [r.trigger.key, 'random' as const])
            ),
            spend
        );

    return { choices, setChoices, spend, setSpend, complete, randomAll };
}
