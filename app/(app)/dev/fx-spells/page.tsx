import { notFound } from 'next/navigation';

import { FxSpells } from '@/components/battle/dev/spells/FxSpells';
import type { SpellCardData } from '@/components/battle/dev/spells/types';
import icons from '@/data/templates/heroes-homm/icons.json';
import rows from '@/data/templates/heroes-homm/spells.json';
import { previewSpellFx } from '@/lib/utils/battle/fx/preview/spell-preview';
import { parseSpellFx } from '@/lib/utils/battle/fx/spell-fx-schema';
import { readSpellDefinition } from '@/lib/utils/spells/model/read';
import { spellRules } from '@/lib/utils/spells/to-book-spell';

export const metadata = { title: 'Spells and effects' };

const ICONS: Partial<Record<string, string>> = icons.spells;

function cardOf(row: (typeof rows)[number]): SpellCardData {
    const definition = readSpellDefinition({ id: row.slug, ...row });

    const spell = {
        id: row.slug,
        name: row.name,
        level: row.level,
        groupId: row.groupId ?? null,
        fx: parseSpellFx(row.fx),
    };

    return {
        ...previewSpellFx(
            { ...spell, definition },
            {
                school: row.groupId ?? 'No school',
                description: row.description,
            }
        ),
        previewSpell: { ...spell, rules: spellRules(definition) },
        icon: ICONS[row.slug] ?? null,
    };
}

export default function FxSpellsPage() {
    if (process.env.NODE_ENV !== 'development') notFound();

    return <FxSpells spells={rows.map(cardOf)} />;
}
