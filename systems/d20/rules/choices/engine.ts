import { isChoiceOpen, resolveChoiceCount } from '@/systems/d20/rules/choices/count';
import type { Choice } from '@/systems/d20/types/choices';
import type { ChoiceOwnerVisit, ChoiceRefs, PickVisit } from '@/systems/d20/types/owners';
import type { ChoicePick } from '@/types/characters/picks';

/** What a pick of a `feat` choice opens: choices of the feat, or of the option built into the choice */
export function broughtBy(
    choice: Choice,
    { id }: ChoicePick,
    { featsById }: Pick<ChoiceRefs, 'featsById'>
): { name: string; choices: readonly Choice[] } | undefined {
    if (choice.kind !== 'feat') return undefined;

    const option = choice.options?.find((o) => o.id === id);

    return option
        ? { name: option.name, choices: option.choices ?? [] }
        : featsById[id];
}

/** Every choice of the owners with its picks; a picked feat opens the choices of its own */
export function walkOwners(
    owners: readonly ChoiceOwnerVisit[],
    refs: Pick<ChoiceRefs, 'featsById'>
): PickVisit[] {
    const out: PickVisit[] = [];

    const walk = (
        {
            choiceOwner,
            defs,
            picks,
            level,
            columns,
            maxSlotLevel,
            path,
        }: Omit<ChoiceOwnerVisit, 'legacyPath'>,
        reachable: boolean
    ) => {
        for (const choice of defs) {
            const list = picks[choice.id] ?? [];

            const open = reachable && isChoiceOpen(choice, level, choiceOwner);

            const at = `${path}.${choice.id}`;

            out.push({
                choice,
                picks: list,
                open,
                target: resolveChoiceCount(choice, level, columns),
                path: at,
                ...(maxSlotLevel !== undefined && { maxSlotLevel }),
            });

            list.forEach((pick, i) => {
                const brought = broughtBy(choice, pick, refs);

                if (brought)
                    walk(
                        {
                            choiceOwner: 'feat',
                            defs: brought.choices,
                            picks: pick.picks ?? {},
                            level,
                            columns: [],
                            path: `${at}.${i}`,
                        },
                        open
                    );
            });
        }
    };

    for (const owner of owners) walk(owner, true);

    return out;
}
