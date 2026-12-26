import {
    type SelectionRun,
    spellOrigin,
    takeChoices,
    takeFeat,
} from './picks';

import { describeFeatPicks } from '@/systems/d20/rules/choices/describe';
import type { HeroOwnerVisit } from '@/systems/d20/rules/choices/walk';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';
import type { ChoiceRace } from '@/systems/d20/types/choices';
import type {
    CharacterClassEntry,
    GameClassData,
} from '@/systems/d20/types/classes';
import type { Picks } from '@/types/characters/picks';
import type { TextRef } from '@/types/text';

const fromKey = (id: string, params?: TextRef['params']): TextRef => ({
    message: `characterProfile.sheet.from.${id}`,
    ...(params && { params }),
});

function takeRace(
    run: SelectionRun,
    { defs, picks, level }: HeroOwnerVisit,
    race: ChoiceRace
) {
    takeChoices(run, defs, picks, {
        owner: 'race',
        level,
        name: race.name,
        from: () => ({ message: race.name }),
        sourceFor: (_c, o) => ({
            type: 'race',
            id: race.id,
            name: `${race.name}: ${o.name}`,
        }),
        spellOrigin: spellOrigin('race', race.name),
        path: 'race',
        sourceKey: `race:${race.id}`,
    });
}

const backgroundView = (
    { featsById }: SelectionRun,
    bg: BackgroundData,
    picks: Picks
) => {
    const originFeat = bg.originFeatId ? featsById[bg.originFeatId] : undefined;

    return {
        id: bg.id,
        name: bg.name,
        icon: bg.icon,
        equipmentText: bg.equipmentText,
        picks: describeFeatPicks(bg, picks),
        description: bg.description,
        skills: [...bg.skillProficiencies],
        tools: [...bg.toolProficiencies],
        originFeat: originFeat
            ? { id: originFeat.id, name: originFeat.name }
            : null,
    };
};

function takeBackground(
    run: SelectionRun,
    { defs, picks, level }: HeroOwnerVisit,
    bg: BackgroundData
) {
    const { out } = run;

    out.skills.push(...bg.skillProficiencies);
    out.tools = [...bg.toolProficiencies];
    out.background = backgroundView(run, bg, picks);

    takeChoices(run, defs, picks, {
        owner: 'background',
        level,
        name: bg.name,
        from: () => fromKey('background', { name: bg.name }),
        sourceFor: (_c, o) => ({
            type: 'character',
            id: bg.id,
            name: `${bg.name}: ${o.name}`,
        }),
        spellOrigin: spellOrigin('background', bg.name),
        path: `background:${bg.id}`,
        sourceKey: `background:${bg.id}`,
    });
}

function takeClass(
    run: SelectionRun,
    { defs, picks, level, legacyPath }: HeroOwnerVisit,
    cls: GameClassData,
    entry: CharacterClassEntry
) {
    takeChoices(run, defs, picks, {
        owner: 'class',
        level,
        name: cls.name,
        from: (choice) =>
            fromKey('classLevel', { name: cls.name, level: choice.level }),
        sourceFor: (choice, o) => ({
            type: 'class',
            id: cls.id,
            name: `${cls.name}: ${choice.label} — ${o.name}`,
            icon: cls.icon,
        }),
        spellOrigin: spellOrigin('class', cls.name),
        scale: {
            classId: cls.id,
            level: entry.level,
            columns: cls.columns ?? [],
        },
        path: legacyPath,
        sourceKey: legacyPath,
    });
}

export function takeOwner(run: SelectionRun, visit: HeroOwnerVisit) {
    const { owner, picks, legacyPath: key } = visit;

    switch (owner.kind) {
        case 'race':
            return takeRace(run, visit, owner.race);

        case 'background':
            return takeBackground(run, visit, owner.background);

        case 'backgroundFeat':
            return takeFeat(run, owner.feat, picks, {
                from: fromKey('background', { name: owner.background.name }),
                key,
                sourceKey: key,
            });

        case 'class':
            return takeClass(run, visit, owner.cls, owner.entry);

        case 'feat':
            return takeFeat(run, owner.feat, picks, {
                from: fromKey(
                    owner.entry.source === 'origin' ? 'origin' : 'dm'
                ),
                key,
            });
    }
}
