import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { CastTestCtx } from '@/lib/utils/rules/systems/types';
import type { SpellMagic } from '@/lib/utils/spells/model/schema';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import { caster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import {
    critBonusOf,
    miscastOf,
    overcastOf,
} from '@/systems/wfrpmagic/rules/cast-test/outcome';
import {
    casterUpdateOf,
    castLines,
} from '@/systems/wfrpmagic/rules/cast-test/report';
import { rollCast } from '@/systems/wfrpmagic/rules/cast-test/roll';
import { castSetup } from '@/systems/wfrpmagic/rules/cast-test/setup';
import {
    canonOvercastDamage,
    castTargetOf,
    isPrayerKind,
    prayTargetOf,
    wfrpDeclaredExtension,
} from '@/systems/wfrpmagic/rules/cast-test/targets';
import { magicState, withMagicState } from '@/systems/wfrpmagic/rules/state';

const canonRules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const legacyRules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'legacy' },
});

const magicOf = (over: Partial<SpellMagic> = {}): SpellMagic =>
    ({ cn: 4, kind: 'arcane', overcast: null, ...over }) as SpellMagic;

const ctxOf = (over: Partial<CastTestCtx> = {}): CastTestCtx => ({
    caster: caster(),
    spell: { id: 's', name: 'Bolt' } as CastTestCtx['spell'],
    magic: magicOf(),
    rules: canonRules,
    rng: () => 0.5,
    ...over,
});

const fortune = (input: Parameters<typeof FORTUNE_INPUT.write>[0]) =>
    FORTUNE_INPUT.write(input);

const rolled = (ctx: CastTestCtx) => {
    const s = castSetup(ctx);

    return { s, r: rollCast(ctx, s) };
};

describe('cast targets', () => {
    it('casting uses the Language (Magick) skill, else Intelligence', () => {
        expect(castTargetOf(caster())).toBe(50);
        expect(castTargetOf(caster({ skillAdvances: {} }))).toBe(40);
    });

    it('praying falls back to Fellowship without the Pray skill', () => {
        const fel = caster({ base: { fel: 33 } });

        expect(prayTargetOf(fel)).toBe(33);
        expect(
            prayTargetOf(
                caster({ skillAdvances: { pray: 5 }, base: { fel: 33 } })
            )
        ).toBe(38);
    });

    it('only blessings and miracles are prayers', () => {
        expect(isPrayerKind('blessing')).toBe(true);
        expect(isPrayerKind('miracle')).toBe(true);
        expect(isPrayerKind('arcane')).toBe(false);
        expect(isPrayerKind(undefined)).toBe(false);
    });

    it('prayer damage follows SL only for SL-bonus miracles', () => {
        const slBonus = magicOf({ kind: 'miracle', slBonus: true } as never);

        expect(canonOvercastDamage(true, slBonus, 3, 9)).toBe(3);
        expect(canonOvercastDamage(true, slBonus, -2, 9)).toBe(0);
        expect(canonOvercastDamage(true, magicOf(), 3, 9)).toBe(0);
    });

    it('spells with an SL bonus take no overcast damage unless dice', () => {
        const flat = magicOf({ slBonus: true, overcast: 'flat' } as never);

        const dice = magicOf({ slBonus: true, overcast: 'dice' } as never);

        expect(canonOvercastDamage(false, flat, 3, 2)).toBe(0);
        expect(canonOvercastDamage(false, dice, 3, 2)).toBe(2);
        expect(canonOvercastDamage(false, magicOf(), 3, 2)).toBe(2);
    });

    it('declared overcast becomes a cast extension only in canon', () => {
        const system = fortune({
            kind: 'none',
            overcast: { range: 2, damage: 3 },
        });

        const missile = magicOf({ missile: { dice: '1d6' } } as never);

        const ext = wfrpDeclaredExtension({
            system,
            magic: missile,
            rules: canonRules,
        });

        expect(ext).toBeDefined();
        expect(ext?.rangeMul).toBeGreaterThanOrEqual(1);
        expect(
            wfrpDeclaredExtension({
                system,
                magic: missile,
                rules: legacyRules,
            })
        ).toBeUndefined();
        expect(
            wfrpDeclaredExtension({
                system,
                magic: magicOf({ kind: 'petty' }),
                rules: canonRules,
            })
        ).toBeUndefined();
        expect(
            wfrpDeclaredExtension({ magic: missile, rules: canonRules })
        ).toBeUndefined();
    });
});

describe('castSetup', () => {
    it('petty and prayer spells have no CN in canon', () => {
        expect(castSetup(ctxOf({ magic: magicOf({ kind: 'petty' }) })).cn).toBe(
            0
        );
        expect(
            castSetup(ctxOf({ magic: magicOf({ kind: 'miracle' }) })).cn
        ).toBe(0);
        expect(castSetup(ctxOf()).cn).toBe(4);
    });

    it('legacy petty spells keep their CN', () => {
        expect(
            castSetup(
                ctxOf({ rules: legacyRules, magic: magicOf({ kind: 'petty' }) })
            ).cn
        ).toBe(4);
    });

    it('blessings never carry a CN even in legacy', () => {
        expect(
            castSetup(
                ctxOf({
                    rules: legacyRules,
                    magic: magicOf({ kind: 'blessing' }),
                })
            ).cn
        ).toBe(0);
    });

    it('banked SL helps a spell but not a prayer', () => {
        const banked = withMagicState(caster(), { channelledSl: 3 });

        const spell = castSetup(ctxOf({ caster: banked }));

        const prayer = castSetup(
            ctxOf({ caster: banked, magic: magicOf({ kind: 'miracle' }) })
        );

        expect(spell.channelled).toBe(3);
        expect(spell.slModifier).toBeGreaterThanOrEqual(3);
        expect(prayer.channelled).toBe(0);
        expect(prayer.armour).toBe(0);
        expect(prayer.prayer).toBe(true);
    });

    it('an SL fortune adds one SL unless advantage is reversed', () => {
        const plain = castSetup(ctxOf());

        const edge = castSetup(ctxOf({ system: fortune({ kind: 'sl' }) }));

        expect(edge.slModifier - plain.slModifier).toBe(edge.reverse ? 0 : 1);
    });

    it('armour penalises casting', () => {
        const armoured = caster({ ap: { head: 0, arm: 0, body: 2, leg: 0 } });

        const s = castSetup(ctxOf({ caster: armoured }));

        expect(s.armour).toBeGreaterThan(0);
        expect(s.slModifier).toBeLessThan(castSetup(ctxOf()).slModifier);
    });
});

describe('rollCast', () => {
    it('a low roll passes and meets CN', () => {
        const { r } = rolled(
            ctxOf({ presetRoll: 5, magic: magicOf({ cn: 1 }) })
        );

        expect(r.success).toBe(true);
        expect(r.fumbled).toBe(false);
    });

    it('a high roll fails without fumbling below the fumble band', () => {
        const { r } = rolled(ctxOf({ presetRoll: 80 }));

        expect(r.success).toBe(false);
        expect(r.critical).toBe(false);
    });

    it('SL below CN fails the spell', () => {
        const { r } = rolled(
            ctxOf({ presetRoll: 45, magic: magicOf({ cn: 6 }) })
        );

        expect(r.test.sl).toBeLessThan(6);
        expect(r.success).toBe(false);
    });

    it('doubles under the target are a critical cast; petty spells never crit in canon', () => {
        const crit = rolled(
            ctxOf({ presetRoll: 22, magic: magicOf({ cn: 1 }) })
        ).r;

        expect(crit.critical).toBe(true);

        const petty = rolled(
            ctxOf({ presetRoll: 22, magic: magicOf({ kind: 'petty' }) })
        ).r;

        expect(petty.critical).toBe(false);
        expect(petty.success).toBe(true);
    });

    it('doubles over the target fumble', () => {
        const { r } = rolled(ctxOf({ presetRoll: 99 }));

        expect(r.fumbled).toBe(true);
        expect(r.success).toBe(false);
    });

    it('a Fate notFail forces the cast to pass', () => {
        const { r } = rolled(
            ctxOf({
                presetRoll: 99,
                system: fortune({ kind: 'notFail' }),
            })
        );

        expect(r.success).toBe(true);
        expect(r.fortune?.kind).toBe('notFail');
    });

    it('a Fortune reroll replaces a failed roll and is recorded', () => {
        const { r } = rolled(
            ctxOf({
                presetRoll: 80,
                rng: () => 0.04,
                system: fortune({ kind: 'reroll' }),
            })
        );

        expect(r.fortune).toMatchObject({
            kind: 'reroll',
            firstRoll: 80,
            spent: 1,
        });
        expect(r.test.roll).toBe(5);
    });
});

describe('miscastOf and critBonusOf', () => {
    const miscast = (ctx: CastTestCtx) => {
        const { s, r } = rolled(ctx);

        return miscastOf(ctx, s, r);
    };

    it('canon: a fumble is a minor miscast, major for a malignant caster', () => {
        expect(miscast(ctxOf({ presetRoll: 99 }))).toBe('minor');
        expect(
            miscast(
                ctxOf({
                    presetRoll: 99,
                    caster: withMagicState(caster(), { malignant: true }),
                })
            )
        ).toBe('major');
    });

    it('canon: a plain success has no miscast', () => {
        expect(
            miscast(ctxOf({ presetRoll: 5, magic: magicOf({ cn: 1 }) }))
        ).toBeNull();
    });

    it('legacy: doubles are minor and 99-100 major', () => {
        const legacy = (roll: number) =>
            miscast(ctxOf({ rules: legacyRules, presetRoll: roll }));

        expect(legacy(33)).toBe('minor');
        expect(legacy(99)).toBe('major');
        expect(legacy(34)).toBeNull();
    });

    it('prayers answer a fumble with wrath, or a sinful caster on matching digits', () => {
        const prayer = magicOf({ kind: 'miracle' });

        expect(miscast(ctxOf({ magic: prayer, presetRoll: 99 }))).toBe('wrath');
        expect(miscast(ctxOf({ magic: prayer, presetRoll: 5 }))).toBeNull();
        expect(
            miscast(
                ctxOf({
                    magic: prayer,
                    presetRoll: 3,
                    caster: withWfrpState(caster(), { sin: 4 }),
                })
            )
        ).toBe('wrath');
    });

    it('critBonus applies to a canon critical only, defaulting to total power', () => {
        const crit = rolled(
            ctxOf({ presetRoll: 22, magic: magicOf({ cn: 1 }) })
        );

        expect(critBonusOf(crit.s, crit.r)).toBe('totalPower');

        const chosen = rolled(
            ctxOf({
                presetRoll: 22,
                magic: magicOf({ cn: 1 }),
                system: fortune({ kind: 'none', critBonus: 'criticalDamage' }),
            })
        );

        expect(critBonusOf(chosen.s, chosen.r)).toBe('criticalDamage');

        const plain = rolled(
            ctxOf({ presetRoll: 5, magic: magicOf({ cn: 1 }) })
        );

        expect(critBonusOf(plain.s, plain.r)).toBeUndefined();
    });
});

describe('overcastOf', () => {
    const overcast = (ctx: CastTestCtx) => {
        const { s, r } = rolled(ctx);

        return overcastOf(ctx, s, r, critBonusOf(s, r));
    };

    it('a failed cast has no overcast', () => {
        expect(overcast(ctxOf({ presetRoll: 80 })).steps).toBe(0);
    });

    it('canon prayers turn SL into steps', () => {
        const out = overcast(
            ctxOf({ presetRoll: 5, magic: magicOf({ kind: 'miracle' }) })
        );

        expect(out.steps).toBeGreaterThan(0);
    });

    it('canon: declared overcast beyond the budget is trimmed', () => {
        const out = overcast(
            ctxOf({
                presetRoll: 11,
                magic: magicOf({ cn: 1, missile: { dice: '1d6' } } as never),
                system: fortune({
                    kind: 'none',
                    overcast: { range: 9, damage: 9 },
                }),
            })
        );

        expect(out.declaredSl).toBe(18);
        expect(out.budget).toBeLessThan(out.declaredSl);
        expect(out.spread).toBeDefined();
    });

    it('canon: an undeclared missile spends its budget on damage', () => {
        const out = overcast(
            ctxOf({
                presetRoll: 11,
                magic: magicOf({ cn: 1, missile: { dice: '1d6' } } as never),
            })
        );

        expect(out.spread).toBeUndefined();
        expect(out.declaredSl).toBe(0);
    });

    it('legacy: one step per two SL over CN and only with an overcast rule', () => {
        const legacy = (magic: Partial<SpellMagic>, roll = 1) =>
            overcast(
                ctxOf({
                    rules: legacyRules,
                    presetRoll: roll,
                    magic: magicOf({ cn: 1, ...magic }),
                })
            ).steps;

        expect(legacy({ overcast: 'flat' } as never)).toBe(2);
        expect(legacy({ overcast: null })).toBe(0);
        expect(legacy({ overcast: 'flat', kind: 'petty' } as never)).toBe(0);
    });
});

describe('castLines and casterUpdateOf', () => {
    const report = (ctx: CastTestCtx) => {
        const { s, r } = rolled(ctx);

        const crit = critBonusOf(s, r);

        const over = overcastOf(ctx, s, r, crit);

        return { s, r, crit, over, lines: castLines(ctx, s, r, over) };
    };

    it('logs success, critical and failure with their own keys', () => {
        const keyOf = (ctx: CastTestCtx) =>
            JSON.stringify(report(ctx).lines[0]);

        expect(
            keyOf(ctxOf({ presetRoll: 5, magic: magicOf({ cn: 1 }) }))
        ).toContain('castSuccess');
        expect(
            keyOf(ctxOf({ presetRoll: 22, magic: magicOf({ cn: 1 }) }))
        ).toContain('castCritical');
        expect(keyOf(ctxOf({ presetRoll: 80 }))).toContain('castFail');
    });

    it('adds a fortune line and an overcast trim line', () => {
        const { lines } = report(
            ctxOf({
                presetRoll: 80,
                rng: () => 0.04,
                system: fortune({ kind: 'reroll' }),
            })
        );

        expect(lines).toHaveLength(2);
        expect(JSON.stringify(lines[1])).toContain('fortuneReroll');

        const trimmed = report(
            ctxOf({
                presetRoll: 11,
                magic: magicOf({ cn: 1, missile: { dice: '1d6' } } as never),
                system: fortune({
                    kind: 'none',
                    overcast: { range: 9, damage: 9 },
                }),
            })
        );

        expect(JSON.stringify(trimmed.lines)).toContain('overcastTrimmed');
    });

    it('a canon success remembers the cast and clears channelling and aim', () => {
        const banked = withMagicState(
            withWfrpState(caster(), { aim: { targetId: 'x' } }),
            { channelledSl: 2 }
        );

        const ctx = ctxOf({
            caster: banked,
            presetRoll: 5,
            magic: magicOf({ cn: 1 }),
            at: { x: 2, y: 3 },
        });

        const { s, r, crit } = report(ctx);

        const update = casterUpdateOf(ctx, s, r, crit)!;

        const next = update(banked);

        expect(wfrpState(next).aim).toBeUndefined();
        expect(magicState(next).channelledSl).toBeUndefined();
        expect(magicState(next).lastCast).toMatchObject({
            spell: 'Bolt',
            at: { x: 2, y: 3 },
        });
    });

    it('the final landed targets override the declared ones', () => {
        const ctx = ctxOf({
            presetRoll: 5,
            magic: magicOf({ cn: 1 }),
            targets: [{ x: 1, y: 1 }],
        });

        const { s, r, crit } = report(ctx);

        const next = magicState(
            casterUpdateOf(ctx, s, r, crit)!(ctx.caster, {
                targets: [{ x: 9, y: 9 }],
            })
        );

        expect(next.lastCast?.targets).toEqual([{ x: 9, y: 9 }]);
    });

    it('a failed canon cast remembers nothing', () => {
        const ctx = ctxOf({ presetRoll: 80 });

        const { s, r, crit } = report(ctx);

        expect(
            magicState(casterUpdateOf(ctx, s, r, crit)!(ctx.caster)).lastCast
        ).toBeUndefined();
    });

    it('legacy without banked SL or fortune needs no caster update', () => {
        const ctx = ctxOf({ rules: legacyRules, presetRoll: 5 });

        const { s, r, crit } = report(ctx);

        expect(casterUpdateOf(ctx, s, r, crit)).toBeUndefined();
    });
});
