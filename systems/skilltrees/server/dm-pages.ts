import { loadSkillsPrint } from './content/print-data';
import {
    findMainSkillRow,
    listMainSkillRows,
    listSpellOptions,
} from './content/queries';
import { readSkillsList } from './content/read-skills-list';

import 'server-only';
import type { SystemDmPageResolver } from '@/lib/server/systems/types';

const withIsoDates = <T extends { createdAt: Date; updatedAt: Date }>(
    row: T
) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
});

export const skillsDmPage: SystemDmPageResolver = async ({
    campaignId,
    rest,
}) => {
    if (rest.length > 1) return null;

    const [segment] = rest;

    if (segment === undefined) {
        const skills = await readSkillsList(campaignId);

        return {
            view: { type: 'list' },
            data: {
                skills: skills.map((skill) => ({
                    ...skill,
                    createdAt: skill.createdAt.toISOString(),
                })),
                seededAt: Date.now(),
            },
        };
    }

    if (segment === 'print')
        return {
            view: { type: 'print' },
            data: await loadSkillsPrint(campaignId),
        };

    if (segment === 'new')
        return {
            view: { type: 'new' },
            data: { spells: await listSpellOptions(campaignId) },
        };

    const [spells, mainSkills] = await Promise.all([
        listSpellOptions(campaignId),
        listMainSkillRows(campaignId, 'name'),
    ]);

    return {
        view: { type: 'edit', id: segment },
        data: { spells, mainSkills: mainSkills.map(withIsoDates) },
    };
};

export const mainSkillsDmPage: SystemDmPageResolver = async ({
    campaignId,
    rest,
}) => {
    if (rest.length > 1) return null;

    const [mainSkillId] = rest;

    if (mainSkillId === undefined)
        return {
            view: { type: 'list' },
            data: (await listMainSkillRows(campaignId)).map(withIsoDates),
        };

    const row = await findMainSkillRow(campaignId, mainSkillId);

    return row && { view: { type: 'edit', id: row.id }, data: withIsoDates(row) };
};
