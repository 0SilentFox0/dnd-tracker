import { effectiveEdition, unsupported } from './adapters/shared';
import { renderEntries } from './entries';
import {
    collectChoices,
    type FeatureResolutionContext,
} from './feature-choices';

import {
    type AdapterContext,
    type Compendium,
    type Edition,
    issue,
    type JsonRecord,
    normalized,
} from '@/lib/server/systems/kit/compendium';
import { array, object, str } from '@/lib/utils/common/records/json-read';

type Kind = 'classFeature' | 'subclassFeature';

// 5etools: an empty class/subclass source in a UID means the edition's default source.
const defaultSource = (edition: Edition) =>
    edition === 'one' ? 'xphb' : 'phb';

function findFeatureRows(
    root: Compendium,
    kind: Kind,
    parts: string[],
    edition: Edition
): JsonRecord[] {
    const fallback = defaultSource(edition);

    const sourceOf = (part: string | undefined) =>
        part ? normalized(part) : fallback;

    const levelAt = kind === 'classFeature' ? 3 : 5;

    const sourceAt = kind === 'classFeature' ? 4 : 6;

    return array(root[kind])
        .map(object)
        .filter(
            (r) =>
                normalized(str(r.name)) === normalized(parts[0] ?? '') &&
                normalized(str(r.className)) === normalized(parts[1] ?? '') &&
                normalized(str(r.classSource)) === sourceOf(parts[2]) &&
                (kind !== 'subclassFeature' ||
                    (normalized(str(r.subclassShortName)) ===
                        normalized(parts[3] ?? '') &&
                        normalized(str(r.subclassSource)) ===
                            sourceOf(parts[4]))) &&
                Number(r.level) === Number(parts[levelAt]) &&
                (!parts[sourceAt] ||
                    normalized(str(r.source)) === normalized(parts[sourceAt]))
        );
}

const REF_KEYS = {
    refSubclassFeature: 'subclassFeature',
    refClassFeature: 'classFeature',
} as const;

// A child feature that the parent only references by UID is rendered inline as a named block.
function inlineFeatureRefs(
    context: FeatureResolutionContext,
    value: unknown,
    edition: Edition,
    depth = 0
): unknown {
    const { root, embedded } = context;

    if (Array.isArray(value))
        return value.map((v) => inlineFeatureRefs(context, v, edition, depth));

    if (!value || typeof value !== 'object') return value;

    const o = value as JsonRecord;

    const kind = REF_KEYS[str(o.type) as keyof typeof REF_KEYS];

    if (kind && depth < 3) {
        const [child] = findFeatureRows(
            root,
            kind,
            str(o[kind]).split('|'),
            edition
        );

        if (!child) return value;

        embedded[kind] = (embedded[kind] ?? 0) + 1;

        return {
            type: 'entries',
            name: str(child.name),
            entries: inlineFeatureRefs(
                context,
                child.entries,
                edition,
                depth + 1
            ),
        };
    }

    return Object.fromEntries(
        Object.entries(o).map(([k, v]) => [
            k,
            inlineFeatureRefs(context, v, edition, depth),
        ])
    );
}

function resolveFeature(
    context: FeatureResolutionContext,
    kind: Kind,
    ownerPath: string,
    i: number,
    parts: string[],
    row: JsonRecord
): JsonRecord {
    const { root, editionFallback, issues, embedded } = context;

    embedded[kind] = (embedded[kind] ?? 0) + 1;
    issues.push(issue('MANUAL_CLASS_FEATURE', ownerPath, 'warning'));

    const rendered = renderEntries(
        inlineFeatureRefs(
            context,
            row.entries,
            effectiveEdition(row.edition, editionFallback)
        ),
        `${kind}.${i}`
    );

    const featureContext: AdapterContext = {
        root,
        inputKind: kind,
        path: ownerPath,
        source: str(row.source),
        edition: effectiveEdition(row.edition, editionFallback),
        key: ownerPath,
        issues,
        t: context.t,
    };

    const featureNotes = unsupported(
        row,
        [
            'className',
            'classSource',
            'subclassShortName',
            'subclassSource',
            'level',
            'header',
        ],
        featureContext
    );

    issues.push(...rendered.issues);

    const choices = collectChoices(
        { context, ownerPath, featureContext },
        row.entries,
        parts
    );

    return {
        level: row.level,
        description: [str(row.name), rendered.text, featureNotes]
            .filter(Boolean)
            .join('\n'),
        abilities: [],
        ...(choices.length && { choices }),
    };
}

// Explicit feature UIDs include parent identities. No guessing by first matching display name.
export function resolveCompendiumFeatures(
    raw: unknown,
    kind: Kind,
    ownerPath: string,
    context: FeatureResolutionContext,
    ownerEdition?: Edition
): JsonRecord[] {
    const edition = effectiveEdition(ownerEdition, context.editionFallback);

    const out: JsonRecord[] = [];

    for (const [i, ref] of array(raw).entries()) {
        const parts = (
            typeof ref === 'string' ? ref : str(object(ref)[kind])
        ).split('|');

        const candidates = findFeatureRows(context.root, kind, parts, edition);

        if (candidates.length !== 1) {
            context.issues.push(
                issue('FEATURE_REF_UNRESOLVED', `${ownerPath}[${i}]`, 'error')
            );
            continue;
        }

        out.push(
            resolveFeature(context, kind, ownerPath, i, parts, candidates[0])
        );
    }

    return out;
}
