import { describe, expect, it } from 'vitest';

import {
    endeavourMods,
    resolveEndeavour,
    validateEndeavour,
} from '../endeavours';
import { downtimeModsOf } from '../mods';
import type { Endeavour } from '../types';

import type { Ability } from '@/lib/utils/abilities/schema/ability';
import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
} from '@/systems/wfrp/rules/characteristics/keys';

const rng = () => 0.5;

const chars = (
    skillAdvances: Record<string, number> = {}
): Characteristics => ({ ...DEFAULT_CHARACTERISTICS, skillAdvances });

const talent = (name: string, ...effects: unknown[]): Ability =>
    ({
        id: name,
        name,
        trigger: { event: 'passive' },
        effects,
    }) as never;

const smith: Endeavour = {
    kind: 'earn',
    params: { skill: 'trade', spec: 'smith' },
};

const tend: Endeavour = { kind: 'tend', params: { patientId: 'p' } };

const deepPockets = talent('Deep Pockets', {
    kind: 'wfrpDowntimeMod',
    endeavour: 'earn',
    coins: 1,
});

const run = (
    e: Endeavour,
    c: Characteristics,
    abilities: Ability[],
    presetRoll: number,
    extra: Record<string, unknown> = {}
) =>
    resolveEndeavour(e, {
        characteristics: c,
        rng,
        presetRoll,
        status: 'Silver 2',
        mods: endeavourMods(abilities, e, c),
        ...extra,
    });

describe('downtimeModsOf', () => {
    it('collects matching test mods and downtime mods', () => {
        const mods = downtimeModsOf(
            [
                talent(
                    'Gifted Craftsman',
                    {
                        kind: 'wfrpTestMod',
                        test: 'trade:smith',
                        advantage: 'advantage',
                    },
                    { kind: 'wfrpTestMod', test: 'trade:tanner', sl: 3 }
                ),
                talent('Seasoned', {
                    kind: 'wfrpDowntimeMod',
                    endeavour: 'earn',
                    unitsSl: true,
                    skill: 'trade:smith',
                }),
            ],
            smith,
            { skill: 'trade', spec: 'smith', characteristic: 'dex' }
        );

        expect(mods).toMatchObject({
            mode: 'advantage',
            sl: 0,
            unitsSl: true,
            sources: ['Gifted Craftsman', 'Seasoned'],
        });
    });

    it('a mod for another endeavour or skill does not apply', () => {
        const mods = downtimeModsOf(
            [
                talent('Healer', {
                    kind: 'wfrpDowntimeMod',
                    endeavour: 'tend',
                    sl: 1,
                }),
                talent('Seasoned', {
                    kind: 'wfrpDowntimeMod',
                    endeavour: 'earn',
                    unitsSl: true,
                    skill: 'trade:carpenter',
                }),
            ],
            smith,
            { skill: 'trade', spec: 'smith', characteristic: 'dex' }
        );

        expect(mods).toMatchObject({ sl: 0, unitsSl: false, sources: [] });
    });
});

describe('downtimeModsOf unitsSl via wfrpTestMod', () => {
    const tradesman = talent('Seasoned Tradesman', {
        kind: 'wfrpTestMod',
        test: 'trade:smith',
        unitsSl: true,
    });

    it('applies to its own trade and no other', () => {
        const ref = { skill: 'trade', spec: 'smith', characteristic: 'dex' } as const;

        expect(downtimeModsOf([tradesman], smith, ref).unitsSl).toBe(true);
        expect(
            downtimeModsOf([tradesman], smith, { ...ref, spec: 'brewer' }).unitsSl
        ).toBe(false);
    });
});

describe('resolveEndeavour with talents', () => {
    const c = chars({ 'trade:smith': 5 });

    it('Deep Pockets rank 2: +2 coins on success, nothing on failure', () => {
        const ranks = [deepPockets, deepPockets];

        expect(run(smith, c, ranks, 15).coins).toEqual({
            coin: 'sp',
            amount: 4 + 2,
        });
        expect(run(smith, c, ranks, 90).coins).toBeUndefined();
    });

    it('Skim the Till: trained Bribery replaces an untrained trade', () => {
        const skim = talent('Skim the Till', {
            kind: 'wfrpDowntimeMod',
            endeavour: 'earn',
            altSkills: ['bribery', 'evaluate'],
        });

        const untrained = chars();

        expect(validateEndeavour(smith, untrained)).toBe('SKILL_UNTRAINED');
        expect(
            validateEndeavour(
                smith,
                untrained,
                undefined,
                endeavourMods([skim], smith, untrained)
            )
        ).toBeNull();

        const trained = chars({ bribery: 10, 'trade:smith': 1 });

        expect(run(smith, trained, [skim], 15).test?.target).toBe(
            40
        );
    });

    it('test mods follow the alt skill that wins, not the base skill', () => {
        const skim = talent('Skim the Till', {
            kind: 'wfrpDowntimeMod',
            endeavour: 'earn',
            altSkills: ['bribery'],
        });

        const trained = chars({ bribery: 10, 'trade:smith': 1 });

        const mods = endeavourMods(
            [
                skim,
                talent('Smith bonus', {
                    kind: 'wfrpTestMod',
                    test: 'trade:smith',
                    sl: 2,
                }),
                talent('Silver tongue', {
                    kind: 'wfrpTestMod',
                    test: 'bribery',
                    sl: 3,
                }),
            ],
            smith,
            trained
        );

        expect(mods?.sl).toBe(3);
    });

    it('Seasoned Tradesman uses the unit die when better, only on success', () => {
        const seasoned = talent('Seasoned', {
            kind: 'wfrpDowntimeMod',
            endeavour: 'earn',
            unitsSl: true,
        });

        const base = run(smith, c, [], 28);

        const boosted = run(smith, c, [seasoned], 28);

        expect(base.test?.sl).toBe(1);
        expect(boosted.test?.sl).toBe(8);
        expect(run(smith, c, [seasoned], 90).test?.sl).toBe(
            run(smith, c, [], 90).test?.sl
        );
    });

    it('Gifted Craftsman advantage applies to trade:smith only', () => {
        const gifted = talent('Gifted', {
            kind: 'wfrpTestMod',
            test: 'trade:smith',
            advantage: 'advantage',
        });

        const carpenter: Endeavour = {
            kind: 'earn',
            params: { skill: 'trade', spec: 'carpenter' },
        };

        const cc = chars({ 'trade:smith': 5, 'trade:carpenter': 5 });

        expect(endeavourMods([gifted], smith, cc)?.mode).toBe('advantage');
        expect(endeavourMods([gifted], carpenter, cc)?.mode).toBe('normal');
    });

    it('a tend mod does not touch earn, an earn mod does not touch tend', () => {
        const tendSl = talent('Healer', {
            kind: 'wfrpDowntimeMod',
            endeavour: 'tend',
            sl: 2,
        });

        expect(endeavourMods([tendSl], smith, c)?.sl).toBe(0);
        expect(endeavourMods([deepPockets], tend, chars({ heal: 5 }))?.coins).toBe(
            0
        );
    });

    it('no talents: identical outcome on the same roll', () => {
        for (const roll of [5, 15, 28, 60, 95]) {
            expect(run(smith, c, [], roll)).toEqual(
                resolveEndeavour(smith, {
                    characteristics: c,
                    rng,
                    presetRoll: roll,
                    status: 'Silver 2',
                })
            );
        }
    });
});

describe('situational mods in downtime', () => {
    const endurance = talent('Hardy', {
        kind: 'wfrpTestMod',
        test: 'endurance',
        advantage: 'advantage',
        when: 'longJourney',
    });

    it('a when mod is skipped unless the endeavour declares the situation', () => {
        const ref = { skill: 'heal', characteristic: 'int' } as const;

        expect(downtimeModsOf([talent('Hardy', { ...endurance.effects[0] as object, test: 'heal' })], tend, ref).mode).toBe('normal');
        expect(
            downtimeModsOf(
                [talent('Hardy', { ...(endurance.effects[0] as object), test: 'heal' })],
                tend,
                { ...ref, situations: ['longJourney'] }
            ).mode
        ).toBe('advantage');
    });

    it('earning through Charm declares begging', () => {
        const alms = talent('Alms', {
            kind: 'wfrpTestMod',
            test: 'charm',
            sl: 1,
            when: 'begging',
        });

        const earn: Endeavour = { kind: 'earn', params: {} } as never;

        expect(endeavourMods([alms], earn, chars({ charm: 5 }))?.sl).toBe(1);
        expect(endeavourMods([alms], smith, chars({ 'trade:smith': 5 }))?.sl).toBe(0);
    });
});
