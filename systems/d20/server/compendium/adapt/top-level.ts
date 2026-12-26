import { background, feat, gameClass, race } from '../adapters/characters';
import { item, materialPage, monster, spell } from '../adapters/content';
import { deriveCustomConditions } from '../adapters/custom-conditions';
import { resolveCompendiumFeatures } from '../feature-resolution';
import { resolveOptionalProgression } from '../optional-progression';
import { type AdaptState, addEntry, isEnabled } from './state';

import {
    type AdaptedEntry,
    type Adapter,
    canonicalKey,
    issue,
} from '@/lib/server/systems/kit/compendium';
import { array, object, str } from '@/lib/utils/common/records/json-read';
import { schoolByCode } from '@/systems/d20/constants/spell-schools';

const adapters: Record<string, Adapter> = {
    spell,
    monster,
    item,
    baseitem: item,
    race,
    background,
    feat,
    class: gameClass,
    table: materialPage,
    reward: materialPage,
    condition: materialPage,
    skill: materialPage,
    language: materialPage,
    itemProperty: materialPage,
    itemType: materialPage,
};

const nestedKinds = new Set([
    'subclass',
    'subclassFeature',
    'classFeature',
    'subrace',
    'optionalfeature',
    'book',
    'adventure',
    'bookData',
    'adventureData',
]);

function addSpellSchool(state: AdaptState, entry: AdaptedEntry, code: string) {
    const known = schoolByCode(code);

    const school = known?.name ?? code;

    const key = canonicalKey(
        'spellSchool',
        school,
        '5etools-format',
        'unknown'
    );

    if (!state.entries.some((e) => e.key === key))
        state.entries.push({
            key,
            inputKind: 'spellSchool',
            name: school,
            source: '5etools-format',
            edition: 'unknown',
            kind: 'spell-groups',
            body: {
                name: school,
                ...(known && { color: known.color, icon: known.icon }),
            },
            refs: [],
            notes: '',
            issues: [],
        });

    entry.refs.push({
        path: ['groupId'],
        kind: 'spellSchool',
        name: school,
        source: '5etools-format',
        edition: 'unknown',
    });
}

export function adaptTopLevel(state: AdaptState) {
    for (const [kind, raw] of Object.entries(state.root)) {
        if (kind === '_meta' || !isEnabled(state, kind)) continue;

        const adapter = Object.hasOwn(adapters, kind) ? adapters[kind] : null;

        if (!adapter) {
            if (!nestedKinds.has(kind))
                state.issues.push(
                    issue('UNSUPPORTED_CATEGORY', kind, 'warning')
                );

            continue;
        }

        array(raw).forEach((value, i) => {
            const row = object(value);

            const entry = addEntry(
                state,
                kind,
                row,
                `${kind}[${i}]`,
                adapter
            );

            if (kind === 'spell' && entry && typeof row.school === 'string')
                addSpellSchool(state, entry, row.school);
        });
    }

    if (isEnabled(state, 'condition'))
        for (const d of deriveCustomConditions(state.root))
            if (!d.recognized)
                state.issues.push(
                    issue(
                        'MANUAL_CONDITION_TEXT',
                        `condition[${d.index}]`,
                        'warning'
                    )
                );

    for (const entry of state.entries.filter((e) => e.inputKind === 'class')) {
        const row = state.sourceRows.get(entry.key);

        entry.body.features = [
            ...resolveCompendiumFeatures(
                row?.classFeatures,
                'classFeature',
                `${entry.key}.classFeatures`,
                state.featureContext,
                entry.edition
            ),
            ...resolveOptionalProgression(
                row?.optionalfeatureProgression,
                entry.key,
                state.featureContext,
                { kind: 'class', names: [str(row?.name)] },
                entry.edition
            ),
        ];
    }
}
