import * as fs from 'fs';
import * as path from 'path';

import {
    PACK_PROFILE_FILES,
    packPath,
    PackProfilesSchema,
} from '../../templates/lib/pack';
import { contentFiles, type Kind, parseKind } from './content';

import { isTranslatable } from '@/lib/utils/templates/i18n/catalog';
import { mapKeyed, type TranslationsV2 } from '@/lib/utils/templates/i18n/keys';
import {
    profileClassOf,
    profileKeyOf,
    type ProfileKind,
    type ProfileText,
} from '@/lib/utils/templates/i18n/profile';
import { readTranslations, writeTranslations } from '@/scripts/templates/lib/i18n/store';

const MODES: Record<Kind, { kind: ProfileKind; table: string }> = {
    units: { kind: 'unitProfiles', table: 'units.json' },
    spells: { kind: 'spellProfiles', table: 'spells.json' },
};

interface Entry {
    en: ProfileText;
    uk: ProfileText;
}

interface Site {
    fieldPath: string;
    text: string;
}

const sitesOf = (profile: ProfileText): Site[] => {
    const out: Site[] = [];

    mapKeyed({ lore: profile.lore, facts: profile.facts }, (s) => {
        if (profileClassOf(s.key, s.path)) out.push({ fieldPath: s.fieldPath, text: s.text });

        return s.text;
    });

    return out;
};

const same = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && a.every((v, i) => v === b[i]);

const pathsOf = (sites: readonly Site[]) => sites.map((s) => s.fieldPath);

/** Section = what a path starts with up to its first array segment ("lore.content", "facts.tags", ...). */
const blockOf = (fieldPath: string): string => {
    const m = /^(lore\.content\[\d+\]|facts\.text\.content\[\d+\]|facts\.tags|facts\.fields)/.exec(fieldPath);

    return m ? m[1] : fieldPath;
};

const groupBy = (sites: readonly Site[]) => {
    const groups = new Map<string, Site[]>();

    for (const s of sites) {
        const k = blockOf(s.fieldPath);

        groups.set(k, [...(groups.get(k) ?? []), s]);
    }

    return groups;
};

const sectionOf = (block: string) =>
    block.startsWith('lore') ? 'lore' : block.startsWith('facts.text') ? 'facts.text' : block;

const indexOf = (block: string) => Number(/\[(\d+)\]$/.exec(block)?.[1] ?? 0);

interface Pairing {
    pairs: [Site, Site][];
    problems: string[];
}

function pair(en: readonly Site[], uk: readonly Site[]): Pairing {
    if (same(pathsOf(en), pathsOf(uk)))
        return { pairs: en.map((e, i) => [e, uk[i]]), problems: [] };

    const problems: string[] = [];

    const pairs: [Site, Site][] = [];

    const enGroups = groupBy(en);

    const ukGroups = groupBy(uk);

    const sections = new Set([...enGroups.keys(), ...ukGroups.keys()].map(sectionOf));

    const blocks = (groups: Map<string, Site[]>, section: string) =>
        [...groups].filter(([k]) => sectionOf(k) === section).sort((a, b) => indexOf(a[0]) - indexOf(b[0]));

    for (const section of sections) {
        if (section.startsWith('facts.tags') || section.startsWith('facts.fields')) {
            const e = enGroups.get(section) ?? [];

            const u = ukGroups.get(section) ?? [];

            if (e.length !== u.length) problems.push(`${section}: ${e.length} en vs ${u.length} uk`);

            e.slice(0, Math.min(e.length, u.length)).forEach((x, i) => pairs.push([x, u[i]]));
            continue;
        }

        const eb = blocks(enGroups, section);

        const ub = blocks(ukGroups, section);

        if (eb.length !== ub.length) problems.push(`${section}: ${eb.length} blocks en vs ${ub.length} uk`);

        for (let i = 0; i < Math.min(eb.length, ub.length); i++) {
            const [, es] = eb[i];

            const [, us] = ub[i];

            const rel = (s: Site, block: string) => s.fieldPath.slice(block.length);

            if (same(es.map((s) => rel(s, eb[i][0])), us.map((s) => rel(s, ub[i][0]))) || es.length === us.length)
                es.forEach((x, j) => pairs.push([x, us[j]]));
            else problems.push(`${eb[i][0]}: ${es.length} strings en vs ${us.length} uk`);
        }
    }

    return { pairs, problems };
}

function main(mode: Kind, PACK: string) {
    const { kind, table } = MODES[mode];

    const files = contentFiles(mode, PACK);

    if (files.length === 0) {
        console.info(`no ${mode} content for ${PACK}; nothing written`);

        return;
    }

    const rows = JSON.parse(fs.readFileSync(packPath(PACK, table), 'utf8')) as {
        slug: string;
        name: string;
    }[];

    const slugOfName = new Map(rows.map((u) => [u.name, u.slug]));

    const profiles: { slug: string; lore: unknown; facts: unknown }[] = [];

    const dictionary: TranslationsV2 = {};

    const unmapped: string[] = [];

    const mismatched: string[] = [];

    for (const file of files) {
        const batch = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, Entry>;

        for (const [name, { en, uk }] of Object.entries(batch)) {
            const slug = slugOfName.get(name);

            if (!slug) {
                unmapped.push(`${path.basename(file)}: ${name}`);
                continue;
            }

            profiles.push({ slug, lore: en.lore, facts: en.facts });

            const { pairs, problems } = pair(sitesOf(en), sitesOf(uk));

            if (problems.length > 0) mismatched.push(`${name} (${slug}): ${problems.join('; ')}`);

            for (const [e, u] of pairs)
                if (isTranslatable(e.text))
                    dictionary[profileKeyOf(kind, slug, e.fieldPath)] = { text: u.text, en: e.text };
        }
    }

    profiles.sort((a, b) => (a.slug < b.slug ? -1 : 1));

    const parsed = PackProfilesSchema.parse(profiles);

    fs.writeFileSync(
        packPath(PACK, PACK_PROFILE_FILES[kind]),
        `[\n${parsed.map((p) => JSON.stringify(p)).join(',\n')}\n]\n`
    );

    const existing = Object.fromEntries(
        Object.entries(readTranslations(PACK, 'uk')).filter(
            ([key]) => !key.startsWith(`${kind}/`) || key in dictionary
        )
    );

    const before = Object.keys(existing).length;

    writeTranslations(PACK, 'uk', { ...existing, ...dictionary });

    console.info(
        `${kind} ${parsed.length}, dictionary entries ${Object.keys(dictionary).length} (uk.json ${before} -> ${before + Object.keys(dictionary).filter((k) => !(k in existing)).length})`
    );

    if (unmapped.length > 0) console.info(`unmapped names (${unmapped.length}):\n  ${unmapped.join('\n  ')}`);

    console.info(`mismatching ${mode}: ${mismatched.length}`);

    for (const line of mismatched) console.info(`  ${line}`);
}

const [, , kindArg, templateArg] = process.argv;

if (!templateArg) throw new Error('Usage: build-pack.ts <units|spells> <template>');

main(parseKind(kindArg), templateArg);
