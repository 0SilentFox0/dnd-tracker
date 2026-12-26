import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { domainSchemaOf } from '../domain-schemas';
import type { TargetKind } from '../types';

import { buildImportPlan, type ImportPlan } from '@/lib/server/compendium-import/plan/plan';
import type { ExistingEntry } from '@/lib/server/compendium-import/plan/types';
import { mulberry32, shuffled } from '@/lib/utils/common/rng';
import type { JsonRecord } from '@/lib/utils/compendium-import/parse';
import { D20_COMPENDIUM } from '@/systems/d20/server/compendium';

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const ability = (id: string) => ({
    id,
    name: id,
    trigger: { event: 'passive' },
    effects: [
        { kind: 'modifyStat', stat: 'armor', flat: 1 },
        { kind: 'modifyStat', stat: 'strength', flat: 2 },
    ],
});

const attack = (name: string) => ({
    name,
    type: 'melee',
    attackBonus: 3,
    damageType: 'slashing',
    damageDice: '1d6',
});

const option = (id: string) => ({
    id,
    name: id,
    abilities: [ability(`${id}-trait`)],
    spells: [
        { level: 1, spellId: 'dm-spell-1' },
        { level: 3, spellId: 'dm-spell-2' },
    ],
});

const choice = (id: string) => ({
    id,
    label: id,
    level: 1,
    count: 1,
    kind: 'option',
    options: [option(`${id}-a`), option(`${id}-b`)],
});

const feature = (level: number) => ({
    level,
    description: `DM feature of level ${level}`,
    abilities: [ability(`dm-feature-${level}`)],
});

const column = (key: string) => ({
    key,
    label: key,
    values: Array.from({ length: 20 }, () => '1'),
});

const abilities = [ability('dm-one'), ability('dm-two')];

const features = [feature(2), feature(5), feature(9)];

/** What a DM can add by hand, by the last part of the path of a list */
const DM_ROWS: Record<string, unknown[]> = {
    spellEffects: [
        { kind: 'heal', amount: '1d8' },
        { kind: 'tempHp', amount: 5 },
    ],
    raceModifiers: [
        { raceId: 'dm-race-1', percent: 50 },
        { raceId: 'dm-race-2', percent: -20 },
    ],
    lists: ['Bard', 'Druid'],
    attacks: [attack('Claw'), attack('Gore'), attack('Spit')],
    immunities: ['fire', 'poison'],
    knownSpells: ['dm-spell-1', 'dm-spell-2'],
    spells: [
        { spellId: 'dm-spell-1', perBattle: 1 },
        { spellId: 'dm-spell-2', castLevel: 3 },
    ],
    saveProficiencies: ['strength', 'charisma'],
    abilities,
    effects: ability('x').effects,
    availableSkills: ['dm-skill-1', 'dm-skill-2'],
    disabledSkills: ['dm-skill-3', 'dm-skill-4'],
    choices: [choice('dm-choice-1'), choice('dm-choice-2')],
    options: [option('dm-option-1'), option('dm-option-2')],
    features,
    subclasses: [
        { id: 'dm-sub-1', name: 'DM Path', features },
        { id: 'dm-sub-2', name: 'DM Road', features: [] },
    ],
    columns: [column('rage'), column('ki')],
    savingThrows: ['strength', 'charisma'],
    armor: ['light', 'shields'],
    weapons: ['clubs', 'bows'],
    tools: ['lute', 'dice'],
    from: ['athletics', 'arcana'],
    manualText: ['ask the DM', 'bring a pen'],
    skillProficiencies: ['athletics', 'stealth'],
    toolProficiencies: ['lute', 'dice'],
};

const MONSTER = {
    source: 'HB',
    ac: [12],
    hp: { average: 20 },
    str: 14,
    dex: 10,
    con: 10,
    int: 6,
    wis: 10,
    cha: 6,
    cr: '1',
};

const homebrew = {
    _meta: { edition: 'classic', sources: [{ json: 'HB' }] },
    spell: [
        {
            name: 'Quiet Light',
            source: 'HB',
            level: 1,
            school: 'V',
            time: [{ number: 1, unit: 'action' }],
            range: { type: 'point', distance: { type: 'self' } },
            duration: [{ type: 'instant' }],
            entries: ['A light nobody hears.'],
        },
    ],
    monster: [{ ...MONSTER, name: 'Mild Beast' }],
};

const fixture = (name: string): JsonRecord =>
    JSON.parse(
        readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')
    );

const FILES: Record<string, JsonRecord> = {
    homebrew,
    universal: fixture('universal.synthetic.json'),
    book: fixture('obojima-like.synthetic.json'),
};

/** The next edition of the file: texts, dice and numbers of every row differ */
function revised(root: JsonRecord): JsonRecord {
    const walk = (value: unknown, key = ''): unknown => {
        if (Array.isArray(value)) {
            const rows = value.map((v) => walk(v, key));

            return key === 'entries' ? [...rows, 'Revised.'] : rows;
        }

        if (value && typeof value === 'object')
            return Object.fromEntries(
                Object.entries(value).map(([k, v]) => [k, walk(v, k)])
            );

        if (key === 'average') return Number(value) + 1;

        return typeof value === 'string'
            ? value.replace(/(damage|dice) 1d/g, '$1 3d')
            : value;
    };

    return walk(root) as JsonRecord;
}

type Stored = { kind: TargetKind; body: JsonRecord };

class Campaign {
    rows = new Map<string, Stored>();
    entries: Array<Omit<ExistingEntry, 'body'>> = [];

    plan(root: JsonRecord, overwrite = false): ImportPlan {
        const adapted = D20_COMPENDIUM.adapt(structuredClone(root), {});

        const keys = adapted.entries.map((e) => e.key);

        const context = {
            campaignId: 'c',
            existing: this.entries.map((e) => ({
                ...structuredClone(e),
                body: structuredClone(this.rows.get(e.localId)!.body),
            })),
            // its class is not in the file
            excludedKeys: keys.filter((k) => k.includes('hearth keeper')),
            complete: D20_COMPENDIUM.complete,
            ...(overwrite && { overwriteKeys: keys }),
        };

        return buildImportPlan(adapted, context);
    }

    import(root: JsonRecord, overwrite = false): ImportPlan {
        const plan = this.plan(root, overwrite);

        expect(plan.errors).toEqual([]);

        for (const w of plan.writes)
            if (!w.nested && w.operation !== 'unchanged')
                this.rows.set(w.localId, {
                    kind: w.kind,
                    body: {
                        ...this.rows.get(w.localId)?.body,
                        ...storedBody(w.kind, w.body),
                    },
                });

        this.entries = plan.writes
            .filter((w) => w.provenance !== false)
            .map((w) => ({
                key: w.key,
                kind: w.kind,
                edition: w.edition,
                localId: w.localId,
                baseline: json(w.baseline ?? w.body),
            }));

        return plan;
    }

    snapshot() {
        return json([...this.rows]);
    }
}

const storedBody = (kind: TargetKind, body: JsonRecord) =>
    json(domainSchemaOf(kind)!.parse(json(body)) as JsonRecord);

const imported = (file: string) => {
    const campaign = new Campaign();

    campaign.import(FILES[file]);

    return campaign;
};

type Path = (string | number)[];

const at = (body: unknown, path: Path): unknown =>
    path.reduce<unknown>((v, p) => (v as JsonRecord | undefined)?.[p], body);

const nameOf = (path: Path) =>
    [...path].reverse().find((p) => typeof p === 'string') as string;

function listPaths(value: unknown, path: Path = []): Path[] {
    if (Array.isArray(value))
        return [
            ...(DM_ROWS[nameOf(path)] ? [path] : []),
            ...value.flatMap((v, i) => listPaths(v, [...path, i])),
        ];

    return value && typeof value === 'object'
        ? Object.entries(value).flatMap(([k, v]) => listPaths(v, [...path, k]))
        : [];
}

/** The rows of the DM after those already there, or null where the schema refuses them */
function withRows(stored: Stored, path: Path, rows: unknown[]): Stored | null {
    const body = structuredClone(stored.body);

    const list = at(body, path) as unknown[];

    list.push(
        ...structuredClone(rows).filter(
            (r) => typeof r !== 'string' || !list.includes(r)
        )
    );

    const parsed = domainSchemaOf(stored.kind)!.safeParse(body);

    return parsed.success
        ? { ...stored, body: json(parsed.data as JsonRecord) }
        : null;
}

interface Edit {
    file: string;
    id: string;
    path: Path;
    label: string;
}

const EDITS: Edit[] = Object.keys(FILES).flatMap((file) => {
    const { rows } = imported(file);

    return [...rows].flatMap(([id, stored]) =>
        stored.kind === 'scenarioPages'
            ? []
            : [
                  ...listPaths(stored.body),
              ]
                  .filter((path) => withRows(stored, path, rowsAt(path)))
                  .map((path) => ({
                      file,
                      id,
                      path,
                      label: `${file} ${stored.body.name}: ${path.join('.')}`,
                  }))
    );
});

function rowsAt(path: Path) {
    return DM_ROWS[nameOf(path)];
}

const conflictsOf = (plan: ImportPlan) =>
    plan.warnings
        .filter((w) => w.code === 'LOCAL_CONFLICT')
        .map((w) => w.path.slice(w.path.lastIndexOf('.') + 1));

const named = (campaign: Campaign, name: string) => {
    const [id, stored] = [...campaign.rows].find(
        ([, r]) => r.body.name === name
    )!;

    return { id, body: stored.body };
};

const missingFrom = (list: unknown, rows: unknown[]) =>
    rows.filter(
        (r) =>
            !(Array.isArray(list) ? list : []).some(
                (x) => JSON.stringify(x) === JSON.stringify(r)
            )
    );

describe('rows the DM added by hand meet a second import', () => {
    it('knows a row for every kind of list', () => {
        const covered = new Set(EDITS.map((e) => nameOf(e.path)));

        expect(Object.keys(DM_ROWS).filter((k) => !covered.has(k))).toEqual([]);
    });

    it('keeps the heal and the temporary hit points of a homebrew spell', () => {
        const campaign = imported('homebrew');

        const [id, spell] = [...campaign.rows].find(
            ([, r]) => r.kind === 'spells'
        )!;

        campaign.rows.set(
            id,
            withRows(spell, ['spellEffects'], DM_ROWS.spellEffects)!
        );
        campaign.import(homebrew);

        expect(campaign.rows.get(id)!.body.spellEffects).toEqual(
            DM_ROWS.spellEffects
        );
    });

    it.each(EDITS)('an unchanged file changes nothing: $label', (edit) => {
        const campaign = imported(edit.file);

        campaign.rows.set(
            edit.id,
            withRows(campaign.rows.get(edit.id)!, edit.path, rowsAt(edit.path))!
        );

        const before = campaign.snapshot();

        for (let turn = 0; turn < 2; turn++) {
            const plan = campaign.import(FILES[edit.file]);

            expect(campaign.snapshot()).toEqual(before);
            expect(
                plan.writes
                    .filter((w) => !w.nested && w.operation !== 'unchanged')
                    .map((w) => w.name)
            ).toEqual([]);
        }
    });

    it.each(EDITS)(
        'a revised file drops no row and says what it did not take: $label',
        (edit) => {
            const campaign = imported(edit.file);

            const untouched = imported(edit.file);

            const next = revised(FILES[edit.file]);

            untouched.import(next);

            const before = campaign.rows.get(edit.id)!;

            const local = withRows(before, edit.path, rowsAt(edit.path))!;

            const own = missingFrom(
                at(before.body, edit.path),
                at(local.body, edit.path) as unknown[]
            );

            campaign.rows.set(edit.id, local);

            const conflicts = conflictsOf(campaign.import(next));

            const after = structuredClone(campaign.rows.get(edit.id)!.body);

            const list = at(after, edit.path) as unknown[];

            expect(missingFrom(list, own)).toEqual([]);

            if (!conflicts.includes(String(edit.path[0]))) {
                list.splice(
                    0,
                    list.length,
                    ...missingFrom(own, structuredClone(list))
                );
                expect(after).toEqual(untouched.rows.get(edit.id)!.body);
            }

            const settled = campaign.snapshot();

            campaign.import(next);
            expect(campaign.snapshot()).toEqual(settled);
        }
    );

    it.each(Array.from({ length: 40 }, (_, seed) => seed))(
        'many edits at once survive both imports (seed %i)',
        (seed) => {
            const rng = mulberry32(seed);

            const [first] = shuffled(rng, EDITS);

            const campaign = imported(first.file);

            const kept: { edit: Edit; own: unknown[] }[] = [];

            // the deepest lists first: rows added above them do not move their path
            for (const edit of shuffled(rng, EDITS)
                .filter((e) => e.file === first.file)
                .slice(0, 12)
                .sort((a, b) => b.path.length - a.path.length)) {
                const stored = campaign.rows.get(edit.id)!;

                const next = withRows(stored, edit.path, rowsAt(edit.path));

                if (!next) continue;

                kept.push({
                    edit,
                    own: missingFrom(
                        at(stored.body, edit.path),
                        at(next.body, edit.path) as unknown[]
                    ),
                });
                campaign.rows.set(edit.id, next);
            }

            const before = campaign.snapshot();

            campaign.import(FILES[first.file]);
            expect(campaign.snapshot()).toEqual(before);

            campaign.import(revised(FILES[first.file]));

            for (const { edit, own } of kept)
                expect(
                    missingFrom(
                        at(campaign.rows.get(edit.id)!.body, edit.path),
                        own
                    )
                ).toEqual([]);
        }
    );
});

describe('what the DM did not touch follows the file', () => {
    it.each(Object.keys(FILES))('%s', (file) => {
        const campaign = imported(file);

        const next = revised(FILES[file]);

        const plan = campaign.import(next);

        const fresh = new Campaign();

        fresh.import(next);

        expect(conflictsOf(plan)).toEqual([]);
        expect(campaign.snapshot()).toEqual(fresh.snapshot());
    });

    it('a list without ids is emptied when the file no longer fills it', () => {
        const campaign = imported('book');

        const { id } = named(campaign, 'Moss Hound');

        const root = structuredClone(FILES.book);

        (root.monster as JsonRecord[])[0].action = [];
        campaign.import(root);

        expect(campaign.rows.get(id)!.body.attacks).toEqual([]);
    });
});

describe('the DM and the file fill the same place', () => {
    const attacks = [{ ...attack('Claw') }, { ...attack('Spit') }];

    const biting = {
        ...homebrew,
        monster: [
            {
                ...homebrew.monster[0],
                action: [
                    {
                        name: 'Bite',
                        entries: [
                            '{@atk mw} {@hit 4} to hit, reach 5 ft., one target. {@h}7 ({@damage 1d8 + 2}) piercing damage.',
                        ],
                    },
                ],
            },
        ],
    };

    const armed = (rows: unknown[]) => {
        const campaign = imported('homebrew');

        const { id, body } = named(campaign, 'Mild Beast');

        campaign.rows.set(id, {
            kind: 'units',
            body: { ...body, attacks: rows },
        });

        return { campaign, attacksNow: () => campaign.rows.get(id)!.body.attacks };
    };

    it('a list the DM filled first is a conflict, not a loss', () => {
        const { campaign, attacksNow } = armed(attacks);

        expect(conflictsOf(campaign.import(biting))).toEqual(['attacks']);
        expect(attacksNow()).toEqual(attacks);
        expect(conflictsOf(campaign.import(biting))).toEqual(['attacks']);
        expect(attacksNow()).toEqual(attacks);
    });

    it('overwriting takes the list of the file, but an empty one says nothing', () => {
        const { campaign, attacksNow } = armed(attacks);

        campaign.import(homebrew, true);
        expect(attacksNow()).toEqual(attacks);

        campaign.import(biting, true);
        expect(attacksNow()).toMatchObject([{ name: 'Bite' }]);
    });

    it('a field the DM added to a row of the file stays, or is reported', () => {
        const campaign = new Campaign();

        campaign.import(biting);

        const { id, body } = named(campaign, 'Mild Beast');

        const [bite] = body.attacks as JsonRecord[];

        const edited = [{ ...bite, properties: 'poisoned', maxTargets: 2 }];

        campaign.rows.set(id, {
            kind: 'units',
            body: { ...body, attacks: edited },
        });

        const tougher = structuredClone(biting);

        tougher.monster[0].hp.average = 40;
        expect(conflictsOf(campaign.import(tougher))).toEqual([]);
        expect(campaign.rows.get(id)!.body).toMatchObject({
            maxHp: 40,
            attacks: edited,
        });

        expect(conflictsOf(campaign.import(revised(tougher)))).toEqual([
            'attacks',
        ]);
        expect(campaign.rows.get(id)!.body.attacks).toEqual(edited);
    });

    it('a subclass level stays when the DM gives the subclass an earlier feature', () => {
        const campaign = imported('universal');

        const { id, body } = named(campaign, 'Synthetic Adept');

        const [path] = body.subclasses as JsonRecord[];

        campaign.rows.set(id, {
            kind: 'classes',
            body: {
                ...body,
                subclasses: [
                    {
                        ...path,
                        features: [feature(1), ...(path.features as unknown[])],
                    },
                ],
            },
        });
        campaign.import(FILES.universal);

        expect(campaign.rows.get(id)!.body.subclassLevel).toBe(3);
    });

    it('a new subrace joins the lineage choice the DM renamed', () => {
        const campaign = imported('universal');

        const { id, body } = named(campaign, 'Synthetic People');

        const [lineage] = body.choices as JsonRecord[];

        campaign.rows.set(id, {
            kind: 'races',
            body: { ...body, choices: [{ ...lineage, label: 'Clan' }] },
        });

        const root = structuredClone(FILES.universal);

        const [hills] = root.subrace as JsonRecord[];

        root.subrace = [hills, { ...hills, name: 'Synthetic Shores' }];
        campaign.import(root);

        expect(campaign.rows.get(id)!.body.choices).toMatchObject([
            {
                label: 'Clan',
                options: [
                    { name: 'Synthetic Hills' },
                    { name: 'Synthetic Shores' },
                ],
            },
        ]);
    });
});
