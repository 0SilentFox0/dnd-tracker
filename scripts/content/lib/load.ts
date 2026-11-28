import * as fs from 'node:fs';
import * as path from 'node:path';

import type { CoverageRow, CoverageSet, Verdict } from './classify';

export type VerdictEntry = {
    verdict: Verdict;
    keys: string[];
    set: CoverageSet;
};
export type VerdictFile = Record<string, Record<string, VerdictEntry>>;

type Raw = Record<string, unknown>;

const isObj = (v: unknown): v is Raw =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

const objs = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isObj) : []);

const str = (v: unknown): string | undefined =>
    typeof v === 'string' ? v : undefined;

const VERDICTS_PATH = path.join(
    process.cwd(),
    'docs/superpowers/research/2026-11-28-content-gaps/verdicts.json'
);

const ZONE_TRIGGERS = ['onEnter', 'onTurnStart', 'onExit'] as const;

interface Collected {
    effects: CoverageRow['effects'];
    reads: Set<string>;
}

function collectTrigger(t: unknown, acc: Collected) {
    if (isObj(t)) collectEffects(t.effects, acc);
}

function collectZone(z: unknown, acc: Collected) {
    if (!isObj(z)) return;

    for (const k of ZONE_TRIGGERS) collectTrigger(z[k], acc);
}

function collectEffect(e: Raw, acc: Collected) {
    const kind = str(e.kind) ?? 'unknown';

    acc.effects.push({
        kind,
        ...(str(e.markId) && { markId: str(e.markId) }),
        ...(str(e.flag) && { key: str(e.flag) }),
    });

    const perMark = str(e.perMark);

    if (perMark) acc.reads.add(perMark);

    collectEffects(e.options, acc);
    collectZone(e, acc);
    collectZone(e.aura, acc);
    collectTrigger(e.trigger, acc);

    if (isObj(e.save)) collectEffects(e.save.onFail, acc);

    if (isObj(e.cast)) {
        collectEffects(e.cast.effects, acc);

        const anchor = str(e.cast.anchorMarkId);

        if (anchor) acc.reads.add(anchor);
    }
}

function collectEffects(list: unknown, acc: Collected) {
    for (const e of objs(list)) collectEffect(e, acc);
}

function collectCondition(c: unknown, acc: Collected) {
    if (!isObj(c)) return;

    if (c.type === 'hasMark' && str(c.markId))
        acc.reads.add(c.markId as string);

    collectCondition(c.condition, acc);
    for (const sub of objs(c.conditions)) collectCondition(sub, acc);
}

function targetingZone(targeting: unknown): unknown {
    if (!isObj(targeting) || !isObj(targeting.template)) return undefined;

    return targeting.template.zone;
}

const hasMagicAttribute = (casting: unknown): boolean =>
    isObj(casting) && isObj(casting.magic) && isObj(casting.magic.attribute);

export function rowFromRaw(raw: Raw, set: CoverageSet): CoverageRow {
    const acc: Collected = { effects: [], reads: new Set() };

    collectEffects(raw.spellEffects, acc);
    collectZone(targetingZone(raw.targeting), acc);
    for (const ability of objs(raw.abilities)) {
        collectEffects(ability.effects, acc);
        collectCondition(ability.condition, acc);
    }

    const name = str(raw.name) ?? '';

    return {
        slug: str(raw.slug) ?? name,
        name,
        set,
        ...(str(raw.executionMode) && {
            executionMode: str(raw.executionMode),
        }),
        effects: acc.effects,
        readsMarks: [...acc.reads],
        hasAttribute: hasMagicAttribute(raw.casting),
    };
}

function readPackFile(key: string, file: string): Raw[] {
    const p = path.join(process.cwd(), 'data/templates', key, file);

    if (!fs.existsSync(p)) return [];

    return objs(JSON.parse(fs.readFileSync(p, 'utf8')));
}

const spellSet = (
    key: string,
    slug: string,
    verdicts: Record<string, VerdictEntry>
): CoverageSet =>
    verdicts[slug]?.set ??
    (key === 'srd-5.2' && slug.split('_').length > 2
        ? 'monsterActions'
        : 'spells');

export function loadTemplateRows(
    key: string,
    verdicts: Record<string, VerdictEntry> = {}
): CoverageRow[] {
    const rows: CoverageRow[] = [];

    for (const r of readPackFile(key, 'spells.json'))
        rows.push(rowFromRaw(r, spellSet(key, str(r.slug) ?? '', verdicts)));
    for (const r of readPackFile(key, 'feats.json'))
        rows.push(rowFromRaw(r, key === 'grim-d100' ? 'talents' : 'feats'));
    for (const r of readPackFile(key, 'skills.json'))
        rows.push(rowFromRaw(r, 'skills'));
    for (const r of readPackFile(key, 'units.json'))
        rows.push(rowFromRaw(r, 'units'));

    return rows;
}

export async function loadCampaignRows(
    campaignId: string,
    verdictsByKey: VerdictFile
): Promise<{ templateKey: string | null; rows: CoverageRow[] }> {
    const { prisma } = await import('@/lib/db');

    const where = { campaignId };

    const [campaign, spells, feats, skills, units] = await Promise.all([
        prisma.campaign.findUnique({
            where: { id: campaignId },
            select: { templateKey: true },
        }),
        prisma.spell.findMany({ where }),
        prisma.feat.findMany({ where }),
        prisma.skill.findMany({ where }),
        prisma.unit.findMany({ where }),
    ]);

    const templateKey = campaign?.templateKey ?? null;

    const featSet: CoverageSet =
        templateKey === 'grim-d100' ? 'talents' : 'feats';

    const rows = [
        ...spells.map((r) =>
            rowFromRaw(
                r as unknown as Raw,
                spellSet(
                    templateKey ?? '',
                    r.slug ?? '',
                    verdictsByKey[templateKey ?? ''] ?? {}
                )
            )
        ),
        ...feats.map((r) => rowFromRaw(r as unknown as Raw, featSet)),
        ...skills.map((r) => rowFromRaw(r as unknown as Raw, 'skills')),
        ...units.map((r) => rowFromRaw(r as unknown as Raw, 'units')),
    ];

    return { templateKey, rows };
}

export function loadVerdicts(): VerdictFile {
    if (!fs.existsSync(VERDICTS_PATH)) return {};

    return JSON.parse(fs.readFileSync(VERDICTS_PATH, 'utf8')) as VerdictFile;
}
