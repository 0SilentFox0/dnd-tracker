'use client';

import { useMemo, useState } from 'react';

import { useSpellIssueText } from '@/lib/hooks/spells/text/useSpellIssueText';
import { useSystemLimits } from '@/lib/hooks/systems';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { rebaseForm } from '@/lib/utils/content/rebase-form';
import {
    defaultSpellForm,
    spellFormIssue,
    spellToForm,
} from '@/lib/utils/spells/model/form';
import type { Spell, SpellFormData } from '@/types/content/spells';

/** Form of a new spell, or of a stored one: it follows the server until the first edit */
export function useSpellFormState(spell?: Spell) {
    const [seed, setSeed] = useState(defaultSpellForm);

    const [data, set] = useState(seed);

    const [synced, setSynced] = useState<Spell>();

    const dirty = useMemo(() => !jsonEqual(seed, data), [seed, data]);

    // the query still holds it for a render or so after a save
    const [outdated, setOutdated] = useState<Spell>();

    if (spell && spell !== synced && spell !== outdated && !dirty) {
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

    /** After a written save the edit is counted from the written row; later typing stays */
    const rebasing =
        <B>(send: (body: B) => Promise<Spell>) =>
        async (body: B) => {
            const written = await send(body);

            const next = spellToForm(written);

            setOutdated(spell);
            setSynced(written);
            setSeed(next);
            set((current) => rebaseForm(current, data, next));
        };

    return {
        data,
        set,
        dirty,
        normalise,
        rebasing,
        /** the form as it was seeded, and the stored spell it came from */
        seed,
        stored: synced,
    };
}

type CheckArgs = Parameters<typeof spellFormIssue>;

/** The first problem of the spell form as a message, within the limits of the campaign's system */
export function useSpellFormCheck(campaignId: string) {
    const issueText = useSpellIssueText();

    const limits = useSystemLimits(campaignId);

    return (data: CheckArgs[0], stored?: CheckArgs[2]) => {
        const problem = spellFormIssue(data, limits, stored);

        return problem ? issueText(problem) : null;
    };
}
