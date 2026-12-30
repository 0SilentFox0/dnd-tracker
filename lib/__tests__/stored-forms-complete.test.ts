import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();

const API = path.join(ROOT, 'app/api');

const TABLES = path.join(ROOT, 'lib/__tests__/stored-forms');

/** Writers of a stored row that no form of the table saves through, and why */
const NOT_IN_THE_TABLE: Record<string, string[]> = {
    'content CRUD: edit-forms-roundtrip.test.ts': [
        'campaigns/[id]/[kind]/[[...rest]] PATCH',
        'campaigns/[id]/[kind]/[[...rest]] PUT',
        'campaigns/[id]/artifacts/[artifactId] PATCH',
        'campaigns/[id]/backgrounds/[backgroundId] PATCH',
        'campaigns/[id]/careers/[careerId] PATCH',
        'campaigns/[id]/classes/[classId] PATCH',
        'campaigns/[id]/feats/[featId] PATCH',
        'campaigns/[id]/races/[raceId] PATCH',
        'campaigns/[id]/spells/[spellId] PATCH',
        'campaigns/[id]/units/[unitId] PATCH',
    ],
    'saved by hand or by a versioned draft, which sends only an edited document': [
        'campaigns/[id]/interface PUT',
        'campaigns/[id]/lore PATCH',
        'campaigns/[id]/maps/[mapId]/art PUT',
        'campaigns/[id]/maps/[mapId]/terrain PUT',
        'campaigns/[id]/maps/[mapId]/tiles PUT',
        'campaigns/[id]/world/maps/[mapId]/terrain PUT',
        'campaigns/[id]/scenario/[pageId] PUT',
        'campaigns/[id]/spells/[spellId]/profile PUT',
        'campaigns/[id]/units/[unitId]/profile PUT',
        'campaigns/[id]/world/markers/[markerId]/page PUT',
        'campaigns/[id]/world/enemies/[enemyId]/page PUT',
    ],
    'one command or one field, not a form over the row': [
        'account/dice-style/image PUT',
        'admin/feedback/[id] PATCH',
        'admin/users/[id]/plan PUT',
        'campaigns/[id]/ai/threads/[threadId] PATCH',
        'campaigns/[id]/battles/[battleId]/participants/[participantId] PATCH',
        'campaigns/[id]/characters/[characterId]/inventory PATCH',
        'campaigns/[id]/characters/[characterId]/resources PATCH',
        'campaigns/[id]/characters/[characterId]/system/[action] PUT',
        'campaigns/[id]/decks/[deckId] PATCH',
        'campaigns/[id]/dm-requests/[logId] PATCH',
        'campaigns/[id]/members/[memberId] PATCH',
        'campaigns/[id]/quests/[questId] PATCH',
        'campaigns/[id]/quests/[questId]/objectives/[objectiveId] PATCH',
        'campaigns/[id]/quests/[questId]/tracking PUT',
        'campaigns/[id]/scenario/[pageId]/sections/[sectionId] PATCH',
        'campaigns/[id]/scenario/reorder PUT',
        'campaigns/[id]/spells/groups/[groupId] PATCH',
        'campaigns/[id]/system/[action] PUT',
        'campaigns/[id]/track-playlists/[playlistId] PATCH',
        'campaigns/[id]/track-playlists/[playlistId] PUT',
        'campaigns/[id]/tracks/order PUT',
        'campaigns/[id]/world/layers/[layerId]/heroes PUT',
        'campaigns/[id]/world/maps/[mapId]/enemies/[enemyId] PATCH',
        'locale PUT',
        'onboarding/flags PUT',
        'profile/avatar PUT',
        'sound-presets/order PUT',
        'theme PUT',
    ],
    'form without a row in the table yet': [
        'account/dice-style PUT',
        'ai/credentials/[provider] PATCH',
        'ai/credentials/[provider] PUT',
        'campaigns/[id]/acquaintances/[acquaintanceId] PATCH',
        'campaigns/[id]/acquaintances/[acquaintanceId]/entries/[entryId] PATCH',
        'campaigns/[id]/acquaintances/[acquaintanceId]/note PUT',
        'campaigns/[id]/ai/settings PUT',
        'campaigns/[id]/assistant/policy PUT',
        'campaigns/[id]/characters/[characterId]/notes PUT',
        'sound-library/[id] PATCH',
        'sound-presets/[id] PATCH',
    ],
};

const WRITES = (method: string) =>
    new RegExp(
        `export (async )?(const|function) ${method}\\b|export (const )?\\{[^}]*\\b${method}\\b`
    );

const filesUnder = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const file = path.join(dir, entry.name);

        return entry.isDirectory() ? filesUnder(file) : [file];
    });

const writers = filesUnder(API)
    .filter((file) => path.basename(file) === 'route.ts')
    .flatMap((file) => {
        const route = path.relative(API, path.dirname(file));

        const source = fs.readFileSync(file, 'utf8');

        return ['PATCH', 'PUT']
            .filter((method) => WRITES(method).test(source))
            .map((method) => `${route} ${method}`);
    });

// `'<route> PATCH'` literals of the `endpoints` lists
const inTable = filesUnder(TABLES).flatMap((file) =>
    [...fs.readFileSync(file, 'utf8').matchAll(/'([^'\n]+ (?:PATCH|PUT))'/g)].map(
        ([, route]) => route
    )
);

const excused = Object.values(NOT_IN_THE_TABLE).flat();

describe('every PATCH and PUT route is in the stored-forms table or excused', () => {
    it('has no route that is neither', () => {
        expect(writers.length).toBeGreaterThan(50);

        const known = new Set([...inTable, ...excused]);

        expect(writers.filter((route) => !known.has(route))).toEqual([]);
    });

    it('excuses only routes that exist and that the table does not cover', () => {
        expect(
            excused.filter(
                (route) =>
                    !writers.includes(route) || inTable.includes(route)
            )
        ).toEqual([]);
    });
});
