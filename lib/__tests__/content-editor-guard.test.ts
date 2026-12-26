import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { CONTENT_KINDS } from '@/lib/constants/content/kinds';

/** The hook that writes an existing row of each kind; null: the kind has no editor of saved content */
const UPDATE_HOOKS: Record<(typeof CONTENT_KINDS)[number], string | null> = {
    units: 'useUpdateUnit',
    races: 'useUpdateRace',
    classes: 'useUpdateClass',
    feats: 'useUpdateFeat',
    backgrounds: 'useUpdateBackground',
    careers: 'useUpdateCareer',
    'spell-groups': 'useUpdateSpellGroup',
    spells: 'useUpdateSpell',
    artifacts: 'useUpdateArtifact',
    'artifact-sets': 'useSaveArtifactSet',
    'main-skills': 'useUpdateMainSkill',
    skills: 'useUpdateSkill',
    tracks: null,
};

/** One value per click, saved at once: nothing to lose and nothing stale to send */
const SINGLE_FIELD_WRITERS = [
    'components/artifacts/ArtifactSlotSelect.tsx',
    'lib/hooks/units/useUnitsList.ts',
    'systems/skilltrees/ui/content/skills/list/SkillMenu.tsx',
];

/** The guard and the save of these live in a hook or a form beside the caller */
const SPLIT: Record<string, { guard: string; save: string }> = {
    'components/artifacts/form/ArtifactEditForm.tsx': {
        guard: 'lib/hooks/artifacts/form/useArtifactForm.ts',
        save: 'components/artifacts/form/ArtifactEditForm.tsx',
    },
};

const read = (file: string) => readFileSync(join(process.cwd(), file), 'utf8');

const sources = (dir: string): string[] =>
    readdirSync(join(process.cwd(), dir), { withFileTypes: true }).flatMap(
        (entry) => {
            const path = `${dir}/${entry.name}`;

            if (entry.isDirectory())
                return entry.name === '__tests__' ? [] : sources(path);

            return /\.tsx?$/.test(entry.name) ? [path] : [];
        }
    );

const hooks = Object.values(UPDATE_HOOKS).filter((h) => h !== null);

const call = new RegExp(`(?<!function )\\b(${hooks.join('|')})\\(`);

const editors = ['app', 'components', 'lib', 'systems']
    .flatMap(sources)
    .filter((file) => call.test(read(file)))
    .filter((file) => !SINGLE_FIELD_WRITERS.includes(file));

describe('editors of saved content', () => {
    it('are found', () => {
        expect(editors.length).toBeGreaterThanOrEqual(hooks.length);
    });

    it.each(editors)('%s asks before leaving', (file) => {
        expect(read(SPLIT[file]?.guard ?? file)).toMatch(
            /use(UnsavedChangesGuard|FormGuard)\(/
        );
    });

    it.each(editors)(
        '%s does not overwrite a change made elsewhere',
        (file) => {
            expect(read(SPLIT[file]?.save ?? file)).toContain(
                'useContentSave()'
            );
        }
    );
});
