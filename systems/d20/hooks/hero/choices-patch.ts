import { editPatch } from '@/lib/hooks/systems-kit';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { choicesBodyOf } from '@/systems/d20/rules/choices/state';
import type { ChoicesBody, ChoicesState } from '@/systems/d20/types/choices';

/** The background and its picks are read together */
export const CHOICE_GROUPS = [
    ['backgroundId', 'backgroundChoices', 'backgroundFeatPicks'],
] as const;

/** What was picked over `base`, with what the server held of those fields then */
export function choicesPatch(base: ChoicesState, next: ChoicesState) {
    const before = choicesBodyOf(base);

    const patch = editPatch<ChoicesBody>({
        before,
        after: choicesBodyOf(next),
        stored: before,
        groups: CHOICE_GROUPS,
    });

    const { classChoices } = patch;

    // the server replaces the picks of the classes named only
    return classChoices
        ? {
              ...patch,
              classChoices: Object.fromEntries(
                  Object.entries(classChoices).filter(
                      ([id, picks]) =>
                          !jsonEqual(picks, before.classChoices?.[id])
                  )
              ),
          }
        : patch;
}

export const hasChanges = (patch: object) =>
    Object.keys(patch).some((key) => key !== '_base');
