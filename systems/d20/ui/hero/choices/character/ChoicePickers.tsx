'use client';

import type { ChoiceRefsView } from '@/systems/d20/hooks/hero';
import type { ChoiceHero } from '@/systems/d20/rules/choices/hero';
import type { PickerContext } from '@/systems/d20/rules/choices/options/pick-rows';
import type { ChoiceIssue, ChoicesState } from '@/systems/d20/types/choices';
import type { Choice } from '@/systems/d20/types/choices';
import { ChoicePicker } from '@/systems/d20/ui/hero/choices/picker/ChoicePicker';
import {
    issueFor,
    type PickerBase,
} from '@/systems/d20/ui/hero/choices/picker/picker-context';
import type { Picks } from '@/types/characters/picks';

/** What every section of the choices editor reads and writes */
export interface EditorView {
    state: { data: ChoicesState; set: (next: ChoicesState) => void };
    refs: ChoiceRefsView;
    hero: ChoiceHero;
    issues?: ChoiceIssue[];
    base: PickerBase;
    /** `base` for choices that follow the level of the hero, not of a class */
    heroCtx: PickerContext;
}

export function ChoicePickers({
    defs,
    picks,
    ctx,
    issues,
    path,
    onPicks,
}: {
    defs: readonly Choice[];
    picks: Picks;
    ctx: PickerContext;
    issues?: ChoiceIssue[];
    path: string;
    onPicks: (next: Picks) => void;
}) {
    return defs.map((c) => (
        <ChoicePicker
            key={c.id}
            choice={c}
            value={picks[c.id] ?? []}
            onChange={(list) => onPicks({ ...picks, [c.id]: list })}
            ctx={ctx}
            error={issueFor(issues, `${path}.${c.id}`)}
        />
    ));
}
