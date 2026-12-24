'use client';

import { useMemo, useState } from 'react';

import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import { defaultSpellForm, spellToForm } from '@/lib/utils/spells/model/form';
import type { Spell } from '@/types/spells';

/** Form of a new spell, or of a stored one: it follows the server until the first edit */
export function useSpellFormState(spell?: Spell) {
    const [seed, setSeed] = useState(defaultSpellForm);

    const [data, set] = useState(seed);

    const [synced, setSynced] = useState<Spell>();

    const dirty = useMemo(() => !jsonEqual(seed, data), [seed, data]);

    if (spell && spell !== synced && !dirty) {
        const next = spellToForm(spell);

        setSynced(spell);
        setSeed(next);
        set(next);
    }

    return { data, set, dirty };
}
