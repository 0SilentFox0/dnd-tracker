import { beforeAll, describe, expect, it } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

fakeModule('@/lib/db', () => ({ prisma: {} }));

import { CHARACTER_PROGRESSION_ACTIONS } from '@/lib/server/assistant/actions/character-progression';
import { CHARACTER_ACTIONS } from '@/lib/server/assistant/actions/characters';
import { HANDOFF_ACTIONS } from '@/lib/server/assistant/actions/handoff/handoffs';
import { createActionCatalog } from '@/lib/server/assistant/catalog';
import type { Actor } from '@/lib/utils/api/access/actor';
import { parseRules } from '@/lib/utils/rules/schema';

const dm: Actor = {
    campaignId: 'camp',
    userId: 'dm',
    isDM: true,
    via: 'session',
    scopes: null,
};

let idsFor: (system?: object) => string[];

beforeAll(async () => {
    const catalog = createActionCatalog([
        ...CHARACTER_ACTIONS,
        ...CHARACTER_PROGRESSION_ACTIONS,
        ...HANDOFF_ACTIONS,
    ]);

    idsFor = (system) =>
        catalog
            .listActions(dm, system ? parseRules({ system }) : undefined)
            .map((action) => action.id);
}, 30_000);

const PROGRESSION = [
    'characters.progression',
    'characters.progression.learn',
    'characters.progression.unlearn',
    'characters.progression.reset',
];

const COMPENDIUM = [
    'handoff.compendium-read',
    'handoff.compendium-preview',
    'handoff.compendium-confirm',
    'handoff.source-notes',
    'compendium.options',
    'compendium.reports',
    'compendium.entries',
];

describe('assistant catalog follows the campaign composition', () => {
    it('bare dnd5e has neither skill-tree nor wfrp progression actions', () => {
        const ids = idsFor({ key: 'dnd5e' });

        for (const id of [...PROGRESSION, 'characters.advance'])
            expect(ids).not.toContain(id);

        expect(ids).toContain('characters.level-up');
        expect(ids).toContain('characters.choices');
        expect(ids).toContain('characters.progression.seen-level');
    });

    it('homm has the skill-tree actions and no wfrp ones', () => {
        const ids = idsFor({ key: 'homm' });

        for (const id of PROGRESSION) expect(ids).toContain(id);

        expect(ids).not.toContain('characters.advance');
    });

    it('wfrp has advance and no skill-tree or d20 actions', () => {
        const ids = idsFor({ key: 'wfrp' });

        expect(ids).toContain('characters.advance');

        for (const id of [
            ...PROGRESSION,
            'characters.level-up',
            'characters.choices',
        ])
            expect(ids).not.toContain(id);
    });

    it.each(['dnd5e', 'homm'])('%s offers the compendium import', (key) => {
        const ids = idsFor({ key });

        for (const id of COMPENDIUM) expect(ids).toContain(id);
    });

    it('wfrp offers no compendium action and keeps the other handoffs', () => {
        const ids = idsFor({ key: 'wfrp' });

        for (const id of COMPENDIUM) expect(ids).not.toContain(id);

        expect(ids).toContain('handoff.content-import');
        expect(ids).toContain('handoff.credentials');
    });

    it('without rules every action is listed', () => {
        const ids = idsFor();

        for (const id of [
            ...PROGRESSION,
            ...COMPENDIUM,
            'characters.advance',
        ])
            expect(ids).toContain(id);
    });
});
