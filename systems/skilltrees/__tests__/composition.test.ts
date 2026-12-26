import { describe, expect, it } from 'vitest';

import {
    systemLevelResetWriters,
    systemServerOf,
} from '@/lib/server/systems/registry';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { type Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { validateComposition } from '@/lib/utils/rules/systems/composition/compose';
import { lvl, RAW } from '@/systems/skilltrees/__tests__/rules/tree/fixtures';

const MODULE = 'skilltrees';

const withModule = (modules: string[]): Ruleset => ({
    ...DEFAULT_RULES,
    system: { key: 'd20', modules },
});

const len = (value: readonly unknown[] | undefined) => value?.length ?? 0;

const on = () => ruleSystemOf(withModule([MODULE]));

const bare = () => ruleSystemOf(withModule([]));

describe('skilltrees module composition', () => {
    it('is a valid add-on on d20', () =>
        expect(validateComposition({ key: 'd20', modules: [MODULE] })).toEqual(
            []
        ));

    it('is rejected on a base that does not require d20', () =>
        expect(
            validateComposition({ key: 'wfrp', modules: [MODULE] }).map(
                (i) => i.code
            )
        ).not.toEqual([]));

    it('owns the personal skill column and adds no pure level reset', () => {
        expect(len(on().progression.levelResets)).toBe(
            len(bare().progression.levelResets)
        );
        expect(JSON.stringify(on().stats?.columns)).toContain(
            'personalSkillId'
        );
        expect(JSON.stringify(bare().stats?.columns ?? [])).not.toContain(
            'personalSkillId'
        );
    });

    it('resets the progress table on level-down only with the module', () => {
        expect(len(systemLevelResetWriters(withModule([MODULE])))).toBe(
            len(systemLevelResetWriters(withModule([]))) + 1
        );
    });

    it('feeds the skill-tree progress into d20 balance only with the module', () => {
        const ctx = {
            ext: {
                skilltrees: {
                    treeByRace: {
                        elf: { id: 'row-tree', race: 'elf', skills: RAW },
                    },
                    mainSkills: [{ id: 'light', role: 'magic' }],
                    progress: {
                        h1: {
                            'row-tree': {
                                unlockedSkills: [
                                    lvl('attack', 'basic'),
                                    lvl('light', 'basic'),
                                ],
                            },
                        },
                    },
                },
            },
        };

        const power = (modules: string[]) =>
            systemServerOf(withModule(modules)).balance!.heroPower({
                built: createMockParticipant(),
                rules: withModule(modules),
                character: { race: 'elf', row: { id: 'h1' } },
                campaignContext: ctx as never,
            });

        const extra = ({ stats }: ReturnType<typeof power>) => ({
            spell: stats.spellDpr > 0,
            weapon: stats.dprBreakdown.nonMagicDpr > 0,
        });

        expect(extra(power([MODULE]))).toEqual({ spell: true, weapon: true });
        expect(extra(power([]))).toEqual({ spell: false, weapon: false });
    });
});
