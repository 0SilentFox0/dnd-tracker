'use client';

import { useTranslations } from 'next-intl';

import { HeroCluster } from '@/components/battle/participants/hero/HeroCluster';
import { useBattleSceneData } from '@/lib/hooks/battle';
import type { BookSpell } from '@/types/content/spells';

const SPELLS = ['bolt', 'ward', 'mend', 'light'] as const;

const SLOTS = { '1': { max: 4, current: 3 }, '2': { max: 2, current: 2 } };

/** A caster, so a wide slot shows what fills it: the spell ribbon */
export function HeroPreview() {
    const t = useTranslations('battleInterface.preview.spells');

    const {
        roster: { hero },
    } = useBattleSceneData();

    if (!hero) return null;

    // only what the ribbon reads
    const sample = SPELLS.map(
        (id) =>
            ({
                id: `preview-${id}`,
                name: t(id),
                level: 1,
                cost: 'action',
            }) as unknown as BookSpell
    );

    return (
        <HeroCluster
            hero={{
                ...hero,
                spellcasting: { ...hero.spellcasting, spellSlots: SLOTS },
            }}
            sample={sample}
        />
    );
}
