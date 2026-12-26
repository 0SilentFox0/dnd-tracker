'use client';

import { useMemo } from 'react';

import { useFeats, useRaces, useSpellRefs } from '@/lib/hooks/systems-kit';
import { useBackgrounds } from '@/systems/d20/hooks/backgrounds';
import { useClasses } from '@/systems/d20/hooks/classes';
import {
    hasSpellChoice,
    readChoices,
} from '@/systems/d20/rules/choices/definitions/read';
import { d20Feats, featureChoices } from '@/systems/d20/rules/choices/rows';
import { classesById } from '@/systems/d20/rules/classes/lookup';
import type { Choice, FeatData } from '@/systems/d20/types/choices';
import type { GameClassData } from '@/systems/d20/types/classes';
import type { ChoiceRefs } from '@/systems/d20/types/owners';
import type { SpellRef } from '@/types/content/spells';

const NO_SPELLS: SpellRef[] = [];

const classChoices = (cls: GameClassData): Choice[] =>
    [...cls.features, ...cls.subclasses.flatMap((s) => s.features)].flatMap(
        featureChoices
    );

export type ChoiceRefsView = ChoiceRefs & {
    ready: boolean;
    feats: FeatData[];
    spells: SpellRef[];
};

export function useChoiceRefs(
    campaignId: string,
    raceName: string,
    opts: { enabled?: boolean } = {}
): ChoiceRefsView {
    const enabled = opts.enabled ?? true;

    const backgrounds = useBackgrounds(campaignId, { enabled });

    const races = useRaces(campaignId, { enabled });

    const classes = useClasses(campaignId, { enabled });

    const feats = useFeats(campaignId, { enabled });

    const featRows = useMemo(() => d20Feats(feats.data ?? []), [feats.data]);

    const raceRow = races.data?.find((r) => r.name === raceName);

    const raceChoices = useMemo(
        () =>
            readChoices(
                (raceRow as { choices?: unknown } | undefined)?.choices
            ),
        [raceRow]
    );

    const needsSpells = useMemo(
        () =>
            hasSpellChoice([
                raceChoices,
                ...(backgrounds.data ?? []).map((b) => b.choices),
                ...featRows.map((f) => f.choices),
                ...(classes.data ?? []).map(classChoices),
            ]),
        [raceChoices, backgrounds.data, featRows, classes.data]
    );

    const libsReady =
        !!backgrounds.data && !!races.data && !!classes.data && !!feats.data;

    const spells = useSpellRefs(campaignId, {
        enabled: enabled && libsReady && needsSpells,
    });

    return useMemo(() => {
        const spellRefs = spells.data ?? NO_SPELLS;

        return {
            ready: libsReady && (!needsSpells || !!spells.data),
            backgroundsById: Object.fromEntries(
                (backgrounds.data ?? []).map((b) => [b.id, b])
            ),
            race:
                raceRow && raceChoices.length > 0
                    ? {
                          id: raceRow.id,
                          name: raceRow.name,
                          choices: raceChoices,
                      }
                    : null,
            classesById: classesById(classes.data ?? []),
            featsById: Object.fromEntries(featRows.map((f) => [f.id, f])),
            spellsById: Object.fromEntries(spellRefs.map((s) => [s.id, s])),
            feats: [...featRows],
            spells: spellRefs,
        };
    }, [
        backgrounds.data,
        classes.data,
        featRows,
        spells.data,
        libsReady,
        needsSpells,
        raceRow,
        raceChoices,
    ]);
}
