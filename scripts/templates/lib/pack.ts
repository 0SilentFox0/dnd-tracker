import * as fs from 'fs';
import * as path from 'path';
import { z } from 'zod';

import { TemplateManifestSchema } from '@/lib/schemas/content/template-manifest';
import {
    unitProfileDocSchema,
    unitProfileFactsSchema,
} from '@/lib/server/units/profile-schema';
import { upgradeLegacyScales } from '@/lib/utils/rules/scales/ready/upgrade-names';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ProfileKind } from '@/lib/utils/templates/i18n/profile';
import type {
    PackKind,
    TemplateManifest,
} from '@/lib/utils/templates/manifest';

export const TEMPLATES_DIR =
    process.env.TEMPLATES_DIR ?? path.join(process.cwd(), 'data/templates');

export const packPath = (
    key: string,
    file: string,
    dir = TEMPLATES_DIR
): string => path.join(dir, key, file);

export function listPackKeys(dir = TEMPLATES_DIR): string[] {
    return fs
        .readdirSync(dir, { withFileTypes: true })
        .filter(
            (entry) =>
                entry.isDirectory() &&
                fs.existsSync(packPath(entry.name, 'manifest.json', dir))
        )
        .map((entry) => entry.name)
        .sort();
}

export function readManifest(
    key: string,
    dir = TEMPLATES_DIR
): TemplateManifest {
    const manifest = TemplateManifestSchema.parse(
        JSON.parse(fs.readFileSync(packPath(key, 'manifest.json', dir), 'utf8'))
    );

    if (manifest.key !== key)
        throw new Error(
            `Manifest key "${manifest.key}" does not match the folder name "${key}"`
        );

    return manifest;
}

/** Packs that become templates in the database; an internal pack is only read by the server code that copies it */
export const listCatalogKeys = (dir = TEMPLATES_DIR): string[] =>
    listPackKeys(dir).filter((key) => !readManifest(key, dir).internal);

export function assertCatalogPack(manifest: TemplateManifest): void {
    if (manifest.internal)
        throw new Error(
            `Pack "${manifest.key}" is internal: it is never built, imported or published as a template`
        );
}

export type IconsFile = Record<string, Record<string, string>>;

/** `extra`: columns outside the import specs (units.levelScaling), written by slug after the import. */
export type PackRow = {
    slug: string;
    name?: string;
    origin?: { template: string; slug: string };
    extra?: Record<string, unknown>;
} & Record<string, unknown>;

export const PACK_PROFILE_FILES = {
    unitProfiles: 'unit-profiles.json',
    spellProfiles: 'spell-profiles.json',
} as const satisfies Record<ProfileKind, string>;

export const PACK_PROFILES_FILE = PACK_PROFILE_FILES.unitProfiles;

export const PackProfilesSchema = z.array(
    z.object({
        slug: z.string().min(1),
        lore: unitProfileDocSchema,
        facts: unitProfileFactsSchema,
    })
);

/** English base profile of a unit or spell, keyed by its slug. */
export type PackProfile = z.infer<typeof PackProfilesSchema>[number];

export interface Pack {
    manifest: TemplateManifest;
    rules: Ruleset;
    rows: Partial<Record<PackKind, PackRow[]>>;
    extras: Record<string, unknown>;
    icons: IconsFile;
    profiles?: PackProfile[];
    spellProfiles?: PackProfile[];
}

const readJsonIf = <T>(
    key: string,
    file: string,
    dir: string
): T | undefined => {
    const target = packPath(key, file, dir);

    return fs.existsSync(target)
        ? (JSON.parse(fs.readFileSync(target, 'utf8')) as T)
        : undefined;
};

/** `lenient` (build only): a kind file that does not exist yet reads as an empty kind, a missing rules file as `{}`. */
export function readPack(
    key: string,
    dir = TEMPLATES_DIR,
    opts: { lenient?: boolean } = {}
): Pack {
    const manifest = readManifest(key, dir);

    const rows = Object.fromEntries(
        manifest.kinds.map((kind) => {
            const found = readJsonIf<PackRow[]>(key, `${kind}.json`, dir);

            if (!found && !opts.lenient)
                throw new Error(
                    `Pack "${key}" lists kind "${kind}" but ${kind}.json is missing`
                );

            return [kind, found ?? []];
        })
    );

    const extras = Object.fromEntries(
        (manifest.extras ?? []).map((name) => [
            name,
            readJsonIf<unknown>(key, `${name}.json`, dir),
        ])
    );

    const rules = readJsonIf<Ruleset>(key, manifest.rules.file, dir);

    if (!rules && !opts.lenient)
        throw new Error(
            `Pack "${key}" has no rules file ${manifest.rules.file}`
        );

    const rawProfiles = readJsonIf<unknown>(key, PACK_PROFILES_FILE, dir);

    const profiles =
        rawProfiles === undefined
            ? undefined
            : PackProfilesSchema.parse(rawProfiles);

    const rawSpellProfiles = readJsonIf<unknown>(
        key,
        PACK_PROFILE_FILES.spellProfiles,
        dir
    );

    const spellProfiles =
        rawSpellProfiles === undefined
            ? undefined
            : PackProfilesSchema.parse(rawSpellProfiles);

    return {
        manifest,
        rules: rules ?? ({} as Ruleset),
        // packs written before a module became a ready scale still use its names
        rows: upgradeLegacyScales(rows),
        extras: upgradeLegacyScales(extras),
        icons: readJsonIf<IconsFile>(key, 'icons.json', dir) ?? {},
        ...(profiles && { profiles }),
        ...(spellProfiles && { spellProfiles }),
    };
}
