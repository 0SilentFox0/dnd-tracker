'use client';

import { useTranslations } from 'next-intl';

import { HeroCluster } from '@/components/battle/participants/hero/HeroCluster';
import { useBattleSceneData } from '@/lib/hooks/battle';
import type { BookSpell } from '@/types/content/spells';

/** Looks of four different schools, drawn by the same `SpellIcon` as in battle */
const SPELLS = [
    { id: 'bolt', icon: 'flame', color: 'var(--color-chart-1)' },
    { id: 'ward', icon: 'shield', color: 'var(--color-chart-2)' },
    { id: 'mend', icon: 'heart', color: 'var(--color-chart-3)' },
    { id: 'light', icon: 'sun', color: 'var(--color-chart-4)' },
] as const;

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
        ({ id, icon, color }) =>
            ({
                id: `preview-${id}`,
                name: t(id),
                level: 1,
                cost: 'action',
                spellGroup: { icon, color },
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
