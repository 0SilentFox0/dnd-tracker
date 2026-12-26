import { parse, TYPE } from '@formatjs/icu-messageformat-parser';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
    DM_ACTOR,
    ParticipantSide,
    SYSTEM_ACTOR,
} from '@/lib/constants/battle';
import { currentLogKey } from '@/lib/i18n/translate/legacy-log-keys';
import { dynamicTextRef, joinLines } from '@/lib/i18n/translate/text-ref';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { PLAYER_VIEWER, sanitizeLogEntry } from '@/lib/utils/battle/view';
import logNumbers from '@/lib/utils/battle/view/__tests__/fixtures/log-numbers.json';
import { LOG_SECRETS } from '@/lib/utils/battle/view/redaction/log-secrets';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { RULE_SYSTEM_REGISTRY } from '@/lib/utils/rules/systems/lookup';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { LogLine, TextArg } from '@/types/text';

const someone = (name: string, side: ParticipantSide): BattleParticipant => {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: { ...p.basicInfo, id: `id-${name}`, name, side },
    };
};

const HERO = someone('Freyda', ParticipantSide.ALLY);

const FOE = someone('Goblin', ParticipantSide.ENEMY);

const ctx = { participants: [HERO, FOE], rules: DEFAULT_RULES };

const entryOf = (
    log: LogLine[] | undefined,
    over: Partial<BattleAction> = {}
): BattleAction =>
    ({
        id: 'b1-1',
        actorId: SYSTEM_ACTOR.actorId,
        actorName: SYSTEM_ACTOR.actorName,
        actorSide: SYSTEM_ACTOR.actorSide,
        actionType: 'ability',
        targets: [],
        actionDetails: {},
        hpChanges: [],
        resultText: '',
        ...(log && { log }),
        ...over,
    }) as unknown as BattleAction;

const read = (
    log: LogLine[],
    over: Partial<BattleAction> = {},
    viewer = PLAYER_VIEWER
) => sanitizeLogEntry(entryOf(log, over), viewer, ctx);

const line = (message: string, params: Record<string, TextArg>) =>
    dynamicTextRef(message, params);

const by = (p: BattleParticipant): Partial<BattleAction> => ({
    actorId: p.basicInfo.id,
    actorName: p.basicInfo.name,
    actorSide: p.basicInfo.side,
});

const HP = (name: string) =>
    line('battleLog.dm.hpChanged', { name, old: 2, new: 10 });

const SAVE = (name: string) =>
    line('battleLog.saves.head', { name, ability: 'WIS', total: 14, dc: 15 });

describe('exact numbers of an enemy in the lines of the log', () => {
    const byDm = { actorId: DM_ACTOR.actorId };

    it('the HP the DM gave an enemy are not told, those of a hero are', () => {
        expect(read([HP('Goblin')], byDm).log).toEqual([
            line('battleLog.dm.hpChangedHidden', { name: 'Goblin' }),
        ]);
        expect(read([HP('Freyda')], byDm).log).toEqual([HP('Freyda')]);
    });

    it('somebody who left the battle is no longer known to be a friend', () => {
        expect(JSON.stringify(read([HP('Ghost')], byDm).log)).not.toMatch(/\d/);
    });

    it('a hero renamed since is found by the ids of the entry', () => {
        const entry = {
            ...byDm,
            targets: [
                { participantId: 'id-Freyda', participantName: 'Old name' },
            ],
        };

        expect(read([HP('Old name')], entry).log).toEqual([HP('Old name')]);
    });

    it('the DM and a viewer who sees enemy stats read everything', () => {
        for (const viewer of [
            { ...PLAYER_VIEWER, isDM: true },
            { ...PLAYER_VIEWER, canSeeEnemyHp: true },
        ]) {
            const entry = entryOf([HP('Goblin'), SAVE('Goblin')], byDm);

            expect(sanitizeLogEntry(entry, viewer, ctx)).toBe(entry);
        }
    });

    it('the AC goes also from a line inside another one, and only for the enemy', () => {
        const attack = (name: string, ac: TextArg) =>
            joinLines([
                line('battleActions.spell.attackHit', {
                    line: line('battleActions.spell.attack', {
                        name,
                        roll: 12,
                        bonus: 5,
                        total: 17,
                        ac,
                    }),
                }),
                ' ',
                line('battleLog.crit.adjacent', {}),
            ]);

        expect(
            read([attack('Goblin', 15), attack('Freyda', 16)], by(HERO)).log
        ).toEqual([attack('Goblin', '?'), attack('Freyda', 16)]);
    });

    it('a part of a line takes the name from the line around it', () => {
        const extra = (name: string, morale: TextArg, threshold: TextArg) =>
            line('moraleLog.check.extra', {
                name,
                detail: line('moraleLog.check.detail', {
                    morale,
                    roll: 9,
                    threshold,
                }),
            });

        expect(read([extra('Goblin', 3, 8)]).log).toEqual([
            extra('Goblin', '?', '?'),
        ]);
        expect(read([extra('Freyda', 3, 8)]).log).toEqual([
            extra('Freyda', 3, 8),
        ]);
    });

    describe('a DC is told unless it is the one of an enemy', () => {
        const told = (name: string, over?: Partial<BattleAction>) =>
            JSON.stringify(read([SAVE(name)], over).log).includes('15');

        it.each<[string, string, Partial<BattleAction> | undefined, boolean]>([
            [
                'a hero saves from the spell of an enemy',
                'Freyda',
                by(FOE),
                false,
            ],
            [
                'a hero saves at the start of the turn',
                'Freyda',
                undefined,
                false,
            ],
            ['a hero saves on the own turn', 'Freyda', by(HERO), false],
            [
                'an enemy saves from the spell of a hero',
                'Goblin',
                by(HERO),
                true,
            ],
            [
                'an enemy saves at the start of the turn',
                'Goblin',
                undefined,
                true,
            ],
            ['an enemy saves on the own turn', 'Goblin', by(FOE), true],
        ])('%s', (_name, who, over, expected) => {
            expect(told(who, over)).toBe(expected);
        });

        it('the total of the roll stays', () => {
            expect(JSON.stringify(read([SAVE('Freyda')]).log)).toContain('14');
        });

        it('hiding tells the passive Perception of the watchers only when the party watches', () => {
            const hide = (name: string) =>
                line('battleActions.core.done', {
                    name,
                    tail: line('battleActions.core.hideHidden', {
                        total: 18,
                        dc: 13,
                    }),
                });

            expect(
                JSON.stringify(read([hide('Freyda')], by(HERO)).log)
            ).not.toContain('13');
            expect(
                JSON.stringify(read([hide('Goblin')], by(FOE)).log)
            ).toContain('13');
        });
    });

    describe('a DC set by somebody who is not the actor of the entry', () => {
        const MATE = someone('Sellen', ParticipantSide.ALLY);

        const OTHER = someone('Orc', ParticipantSide.ENEMY);

        const party = {
            participants: [HERO, MATE, FOE, OTHER],
            rules: DEFAULT_RULES,
        };

        const AGAINST = [...LOG_SECRETS.values()]
            .filter(
                ({ id, whose }) =>
                    id.match(/save|fireNote|head/i) &&
                    typeof whose === 'object' &&
                    'against' in whose &&
                    whose.against
            )
            .map(({ id, whose }) => ({
                id,
                roller: (whose as { against: string }).against,
            }));

        const told = (
            id: string,
            params: Record<string, TextArg>,
            over: Partial<BattleAction>
        ) =>
            JSON.stringify(
                sanitizeLogEntry(
                    entryOf([line(id, params)], over),
                    PLAYER_VIEWER,
                    party
                ).log
            ).includes('19');

        it('every writer of such a line says who set the DC', () => {
            const sources = ['lib', 'systems'].flatMap((root) =>
                readdirSync(`${process.cwd()}/${root}`, {
                    recursive: true,
                    encoding: 'utf8',
                })
                    .filter(
                        (f) =>
                            f.endsWith('.ts') &&
                            !/__tests__|meta\.ts$|log-secrets\.ts$/.test(f)
                    )
                    .map((f) => [
                        `${root}/${f}`,
                        readFileSync(`${process.cwd()}/${root}/${f}`, 'utf8'),
                    ])
            );

            const silent = AGAINST.flatMap(({ id }) =>
                sources.flatMap(([file, text]) =>
                    text
                        .split(`'${id}'`)
                        .slice(1)
                        .filter(
                            (after) => !/\bdcOf\b/.test(after.slice(0, 400))
                        )
                        .map(() => `${file} ${id}`)
                )
            );

            expect(silent).toEqual([]);
        });

        it('covers the save lines', () => {
            expect(AGAINST.length).toBeGreaterThan(8);
        });

        it.each(AGAINST)('$id', ({ id, roller }) => {
            const read19 = (
                who: BattleParticipant,
                source: BattleParticipant | undefined,
                actor: BattleParticipant
            ) =>
                told(
                    id,
                    {
                        [roller]: who.basicInfo.name,
                        dc: 19,
                        ...(source && { dcOf: source.basicInfo.id }),
                    },
                    by(actor)
                );

            // the blow of a hero sets off an effect of an enemy
            expect(read19(MATE, FOE, HERO)).toBe(false);
            expect(read19(OTHER, FOE, HERO)).toBe(false);
            expect(read19(MATE, undefined, HERO)).toBe(false);
            expect(read19(MATE, undefined, FOE)).toBe(false);

            // the DC of the party's own side stays
            expect(read19(MATE, HERO, HERO)).toBe(true);
            expect(read19(FOE, HERO, FOE)).toBe(true);
            expect(read19(FOE, undefined, HERO)).toBe(true);
        });
    });

    it.each([
        ['an enemy set the DC', FOE, HERO, false],
        ['a hero set the DC', HERO, FOE, true],
        ['the reader sees enemy HP', FOE, HERO, true],
    ])(
        'no id of who set a DC reaches a player: %s',
        (name, source, roller, open) => {
            const viewer = {
                ...PLAYER_VIEWER,
                canSeeEnemyHp: name === 'the reader sees enemy HP',
            };

            const save = line('battleLog.spellFx.riderSave', {
                target: roller.basicInfo.name,
                dc: 19,
                dcOf: source.basicInfo.id,
            });

            const once = sanitizeLogEntry(
                entryOf(
                    [joinLines([save]), save],
                    by(source === FOE ? HERO : FOE)
                ),
                viewer,
                ctx
            );

            const sent = JSON.stringify(once.log);

            expect(sent).not.toContain(source.basicInfo.id);
            expect(sent.includes('19')).toBe(open);
            expect(sanitizeLogEntry(once, viewer, ctx)).toEqual(once);
        }
    );

    it('a line stored under an old key is read like the new one', () => {
        const old = 'battleLog.legendary.runLair';

        expect(currentLogKey(old)).not.toBe(old);
        expect(
            read([line(old, { name: 'Goblin', counter: '1/3', ability: 'x' })])
                .log
        ).toEqual([line(old, { name: 'Goblin', counter: '?', ability: 'x' })]);
    });

    it('a second pass changes nothing, an entry without secrets is the same object', () => {
        const once = read([HP('Goblin'), SAVE('Freyda')]);

        expect(sanitizeLogEntry(once, PLAYER_VIEWER, ctx)).toBe(once);

        const open = entryOf([SAVE('Goblin'), HP('Freyda')]);

        expect(sanitizeLogEntry(open, PLAYER_VIEWER, ctx)).toBe(open);
    });
});

describe('plain text written before the structured log', () => {
    const about = (p: BattleParticipant) => ({
        targets: [
            {
                participantId: p.basicInfo.id,
                participantName: p.basicInfo.name,
            },
        ],
    });

    const readText = (resultText: string, over: Partial<BattleAction>) =>
        sanitizeLogEntry(
            entryOf(undefined, { resultText, ...over }),
            PLAYER_VIEWER,
            ctx
        ).resultText;

    it.each([
        ['Зміна HP (DM): Орк, 2 → 10', 'Зміна HP (DM): Орк'],
        ['🚫 Вигнання: Орк −20% HP (12/40)', '🚫 Вигнання: Орк −20% HP'],
        [
            '🎯 Орк: атака 12+5=17 проти КЗ 15 — влучання | 6 шкоди',
            '🎯 Орк: атака 12+5=17 — влучання | 6 шкоди',
        ],
        [
            '🎲 Орк: рятівний кидок Мудрість 14 проти СК 15 — успіх',
            '🎲 Орк: рятівний кидок Мудрість 14 — успіх',
        ],
        ['Перемога · Досвід: 120 кожному', 'Перемога · Досвід: 120 кожному'],
        [
            '🎲 Орк: кидок смерті 12 — успіх (2/3)',
            '🎲 Орк: кидок смерті 12 — успіх (2/3)',
        ],
    ])('%s', (text, told) => {
        expect(readText(text, about(FOE))).toBe(told);
        expect(readText(text, about(HERO))).toBe(text);
    });
});

const NAMESPACES = [
    ...new Set([
        'battleLog',
        'battleActions',
        'abilityText',
        ...(SYSTEM_META as readonly SystemMeta[]).flatMap(({ i18n }) => [
            ...(i18n.log ?? []),
            ...(i18n.packs?.battle ?? []),
        ]),
    ]),
];

/** Params that hold a name or a text of the catalog in every line */
const WORDS = new Set(
    (
        'ability ally attack attacker bearer by caster condition crit effect foe granted group guardian head hero holder icon kind ' +
        'label line location mastery mount mover name names noun owner passenger place reactor rider skill source spell ' +
        'summon swarm target title type unit weapon who'
    ).split(' ')
);

const texts = NAMESPACES.flatMap((ns) => {
    const walk = (node: unknown, key: string): [string, string][] =>
        typeof node === 'string'
            ? [[key, node]]
            : Object.entries(node as object).flatMap(([k, v]) =>
                  walk(v, `${key}.${k}`)
              );

    return ['uk', 'en'].flatMap((locale) =>
        walk(
            JSON.parse(
                readFileSync(
                    `${process.cwd()}/messages/${locale}/${ns}.json`,
                    'utf8'
                )
            ),
            ns
        ).map(([key, text]) => ({ key, text }))
    );
});

type Node = ReturnType<typeof parse>[number];

function paramsIn(nodes: Node[]): string[] {
    return nodes.flatMap((node) => {
        if (node.type === TYPE.literal || node.type === TYPE.pound) return [];

        if (node.type === TYPE.tag) return paramsIn(node.children);

        if (node.type !== TYPE.plural && node.type !== TYPE.select)
            return [node.value];

        const inner = Object.values(node.options).flatMap((o) =>
            paramsIn(o.value)
        );

        // a choice between texts is a word, a plural counts
        return node.type === TYPE.plural ? [node.value, ...inner] : inner;
    });
}

const paramsOf = (text: string) => paramsIn(parse(text));

/** In a percentile test the target is a number: "45 / 60", "45 vs 60" */
const TEST_TARGET = /\{roll\}\s\S+\s\{target\}/;

const numbersOf = new Map<string, Set<string>>();

for (const { key, text } of texts)
    for (const param of paramsOf(text))
        if (!WORDS.has(param) || (param === 'target' && TEST_TARGET.test(text)))
            numbersOf.set(key, (numbersOf.get(key) ?? new Set()).add(param));

describe('every number in the texts of the log is known to be open or hidden', () => {
    const open = logNumbers.open as Record<string, string[]>;

    /** Taken out by `redactLine` and `concealLine` of the system */
    const bySystem = logNumbers.bySystem as Record<string, string[]>;

    /** A base renames a line for its own words at display, after the line was redacted */
    const renamed = new Map(
        Object.values(RULE_SYSTEM_REGISTRY).flatMap((system) =>
            Object.entries(system.progression.hpLabel.logLines ?? {}).map(
                ([source, variant]) => [variant, source] as const
            )
        )
    );

    it('a renamed line has no number its source does not have', () => {
        const extra = [...renamed].flatMap(([variant, source]) =>
            [...(numbersOf.get(variant) ?? [])]
                .filter((param) => !numbersOf.get(source)?.has(param))
                .map((param) => `${variant} {${param}}`)
        );

        expect(renamed.size).toBeGreaterThan(0);
        expect(extra).toEqual([]);
    });

    it('a new number is either in `logSecrets` or in the list of the open ones', () => {
        const unsorted = [...numbersOf].flatMap(([key, params]) => {
            if (renamed.has(key)) return [];

            const known = new Set([
                ...(LOG_SECRETS.get(key)?.hide ?? []),
                ...(open[key] ?? []),
                ...(bySystem[key] ?? []),
            ]);

            return [...params]
                .filter((param) => !known.has(param))
                .map((param) => `${key} {${param}}`);
        });

        expect(unsorted).toEqual([]);
    });

    it('the lists of the test hold nothing else', () => {
        const stale = [open, bySystem]
            .flatMap(Object.entries)
            .flatMap(([key, params]) =>
                (params as string[])
                    .filter(
                        (param) =>
                            !numbersOf.get(key)?.has(param) ||
                            LOG_SECRETS.get(key)?.hide.includes(param)
                    )
                    .map((param) => `${key} {${param}}`)
            );

        expect(stale).toEqual([]);
    });

    it('a hidden number is a param of its text, and so is the name it is found by', () => {
        const all = new Map(texts.map(({ key, text }) => [key, text]));

        for (const { id, hide, as } of LOG_SECRETS.values()) {
            const params = paramsOf(all.get(id) ?? '');

            expect(params, id).toEqual(expect.arrayContaining([...hide]));

            if (!as) continue;

            expect(all.get(as), as).toBeTruthy();
            expect(
                paramsOf(all.get(as) ?? '').filter((p) => hide.includes(p))
            ).toEqual([]);
        }
    });
});
