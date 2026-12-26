import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { SpellRow } from '../lib/types';

const spells: SpellRow[] = JSON.parse(
    readFileSync(
        join(process.cwd(), 'data/templates/srd-5.2/spells.json'),
        'utf8'
    )
);

type Trigger = { effects?: { kind: string }[] };
type Zone = { onTurnStart?: Trigger; onTurnEnd?: Trigger };
type Node = Record<string, unknown>;

function nodes(value: unknown): Node[] {
    if (Array.isArray(value)) return value.flatMap(nodes);

    if (!value || typeof value !== 'object') return [];

    return [value as Node, ...Object.values(value).flatMap(nodes)];
}

/** Template zones, anchored auras and the auras of summoned things */
const zonesOf = (s: SpellRow): Zone[] =>
    nodes([s.targeting, s.spellEffects]).flatMap((n) => [
        ...(n.zone ? [n.zone as Zone] : []),
        ...(n.kind === 'anchoredZone' ? [n as Zone] : []),
        ...(n.kind === 'summonInline' && n.aura ? [n.aura as Zone] : []),
    ]);

const hurts = (t: Trigger | undefined) =>
    !!t?.effects?.some((e) => e.kind !== 'modifyStat');

const bySlug = (slug: string) =>
    spells.find((s) => s.slug === `srd-2024_${slug}`)!;

const slugs = (rows: SpellRow[]) =>
    rows.map((s) => s.slug.replace('srd-2024_', ''));

const effectsOf = (s: SpellRow) =>
    nodes(s.spellEffects).filter((n) => typeof n.kind === 'string');

/** What the text says and no trigger of the engine plays; the row's text tells the player */
const NOT_FIRED_AT_TURN_END = ['symbol', 'control-water'];

const NOT_ON_THE_CASTER_CLOCK: Record<string, string> = {
    'acid-arrow': "the second damage is at the end of the target's turn",
    'adult-gold-dragon_banish': 'who is off the map returns on its own turn',
    'ancient-gold-dragon_banish': 'who is off the map returns on its own turn',
    'flesh-to-stone': 'the slow of a made save is not modelled',
    'prismatic-spray': 'the second save is made at the end of its own turn',
    'prismatic-wall': 'only the first layer is modelled',
    'ray-of-enfeeblement': "one attack of the bearer's own turn uses it up",
};

const CASTER_TURN_TEXT =
    /(?:until|before) the (?:start|end) of (?:your|the (?!target)[\w ]+(?:'|’)s) next turn/i;

/** Conditions of one row that are ended apart on purpose */
const ENDED_APART: Record<string, string> = {};

describe('timing and repeated saves as the text says', () => {
    it('what catches who ends a turn inside does not hurt at turn start', () => {
        const wrong = spells.filter(
            (s) =>
                /ends? (?:its|it) turn (?:there|in the|within)/.test(
                    s.description
                ) &&
                !NOT_FIRED_AT_TURN_END.includes(slugs([s])[0]) &&
                zonesOf(s).some((z) => hurts(z.onTurnStart) || !z.onTurnEnd)
        );

        expect(slugs(wrong)).toEqual([]);
    });

    it('"the next attack roll" is used up by one attack', () => {
        const wrong = spells.filter(
            (s) =>
                /next attack roll/i.test(s.description) &&
                effectsOf(s).some(
                    (e) =>
                        e.kind === 'flag' &&
                        /^(dis)?advantage(ForAttackers)?$/.test(
                            String(e.flag)
                        ) &&
                        !e.consumeOn &&
                        // Ray of Enfeeblement's failed save lasts the spell
                        !('attackAbility' in e)
                )
        );

        expect(slugs(wrong)).toEqual([]);
    });

    it('what lasts "until the grapple ends" hangs on the grapple', () => {
        const wrong = spells.filter(
            (s) =>
                /until the grapple ends/i.test(s.description) &&
                effectsOf(s).some(
                    (e) =>
                        e.condition === 'restrained' && !e.linkedToCondition
                )
        );

        expect(slugs(wrong)).toEqual([]);
    });

    it("an end named by the caster's turn is counted by the caster", () => {
        const wrong = spells.filter(
            (s) =>
                CASTER_TURN_TEXT.test(s.description) &&
                effectsOf(s).some(
                    (e) =>
                        (e.duration as { rounds?: unknown; ends?: unknown })
                            ?.rounds !== undefined &&
                        Number((e.duration as { rounds: number }).rounds) <=
                            2 &&
                        !(e.duration as { ends?: unknown }).ends &&
                        ['applyCondition', 'modifyStat', 'flag'].includes(
                            String(e.kind)
                        ) &&
                        e.target !== 'self'
                ) &&
                s.targeting.kind !== 'self'
        );

        expect(
            slugs(wrong).filter((s) => !NOT_ON_THE_CASTER_CLOCK[s])
        ).toEqual([]);
    });

    it('one save, one end: conditions of one cast are not ended apart', () => {
        const ENDS = ['saveEnds', 'breakOnDamage', 'endsOn', 'escapeDc'];

        const wrong = spells.filter((s) => {
            const top = s.spellEffects as unknown as Node[];

            const held = top.filter(
                (e) => e.kind === 'applyCondition' || e.kind === 'modifyStat'
            );

            return (
                held.some((e) => ENDS.some((k) => e[k])) &&
                held.filter((e) => !e.linkedToCondition).length > 1
            );
        });

        expect(slugs(wrong).filter((s) => !ENDED_APART[s])).toEqual([]);
    });

    it.each(['units', 'classes', 'feats'])(
        'no %s feature deals at turn start what its text deals at turn end',
        (file) => {
            const rows = JSON.parse(
                readFileSync(
                    join(process.cwd(), `data/templates/srd-5.2/${file}.json`),
                    'utf8'
                )
            );

            const wrong = nodes(rows).filter(
                (n) =>
                    typeof n.description === 'string' &&
                    /ends? (?:its|their) turn/i.test(n.description) &&
                    (n.trigger as { event?: string })?.event === 'turnStart'
            );

            expect(wrong.map((n) => n.name)).toEqual([]);
        }
    );

    it('Ray of Enfeeblement is saved against again at each turn end and cuts every damage roll', () => {
        const [effect] = bySlug('ray-of-enfeeblement').spellEffects as {
            kind: string;
            saveEnds?: unknown;
            modifiers?: { kind: string; filter?: unknown }[];
        }[];

        expect(effect.saveEnds).toEqual({ ability: 'constitution' });
        expect(effect.modifiers).toContainEqual(
            expect.objectContaining({
                kind: 'damageBonus',
                filter: { kind: 'all' },
            })
        );
    });
});
