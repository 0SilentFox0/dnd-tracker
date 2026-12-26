'use client';

import { useMemo, useState } from 'react';

import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import { defaultSpellForm, spellToForm } from '@/lib/utils/spells/model/form';
import type { Spell, SpellFormData } from '@/types/spells';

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

    /** Brings the form to the shape its rule system needs; the seed goes along, so this is no edit */
    const normalise = (fit: (form: SpellFormData) => SpellFormData) => {
        setSeed(fit);
        set(fit);
    };

    return {
        data,
        set,
        dirty,
        normalise,
        /** the form as it was seeded, and the stored spell it came from */
        seed,
        stored: synced,
    };
}
