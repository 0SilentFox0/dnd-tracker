import { beforeEach, describe, expect, it, vi } from 'vitest';

const persist = vi.hoisted(() =>
    vi.fn(async () => ({ ok: true, value: 'https://storage/icon.webp' }))
);

vi.mock('@/lib/supabase/storage/artifact-icon-storage', () => ({
    resolveArtifactIconForPersistence: persist,
}));

import { mainSkillsResource } from '@/systems/skilltrees/server/content/main-skills';
import { skillsResource } from '@/systems/skilltrees/server/content/skills';

const actor = { campaignId: 'c1' } as never;

const DATA = 'data:image/png;base64,AAAA';

const STORED = 'https://storage/icon.webp';

const LINK = 'https://example.com/a.png';

const skillBody = (icon: string, image: string) => ({
    basicInfo: { name: 'n', icon },
    spellData: {},
    mainSkillData: {},
    image,
});

describe('inline images of the skill library go to storage before the write', () => {
    beforeEach(() => persist.mockClear());

    it('a new skill: icon and image', async () => {
        const data = await skillsResource.prepareCreate!(
            actor,
            skillBody(DATA, DATA)
        );

        expect(data.basicInfo.icon).toBe(STORED);
        expect(data.image).toBe(STORED);
    });

    it('a changed skill, a link stays as it is', async () => {
        const data = await skillsResource.prepareUpdate!(actor, {} as never, {
            basicInfo: { icon: DATA },
            image: LINK,
        });

        expect(data.basicInfo?.icon).toBe(STORED);
        expect(data.image).toBe(LINK);
        expect(persist).toHaveBeenCalledTimes(1);
    });

    it('a body without images is not given any', async () => {
        const data = await skillsResource.prepareUpdate!(actor, {} as never, {
            appearanceDescription: 'x',
        });

        expect(data).toEqual({ appearanceDescription: 'x' });
        expect(persist).not.toHaveBeenCalled();
    });

    it('a new and a changed main skill', async () => {
        const created = await mainSkillsResource.prepareCreate!(actor, {
            name: 'n',
            color: '#fff',
            icon: DATA,
        });

        const changed = await mainSkillsResource.prepareUpdate!(
            actor,
            {} as never,
            { icon: DATA }
        );

        expect([created.icon, changed.icon]).toEqual([STORED, STORED]);
    });
});
