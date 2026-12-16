'use client';

import { useTranslations } from 'next-intl';

import { type RollProps, SkillRow } from './sheet/StatsCards';

import { useProfile } from '@/components/character-profile/ProfileContext';

const QUICK_SKILLS = [
    'perception',
    'insight',
    'stealth',
    'athletics',
    'investigation',
] as const;

export function QuickChecks(roll: RollProps) {
    const { sheet } = useProfile();

    const t = useTranslations('characterProfile.skills');

    const skills = QUICK_SKILLS.flatMap(
        (key) => sheet.skills.find((s) => s.key === key) ?? []
    );

    if (skills.length === 0) return null;

    return (
        <section>
            <h3 className="hud-label mb-1">{t('quick')}</h3>
            <ul>
                {skills.map((s) => (
                    <SkillRow key={s.key} skill={s} roll={roll} />
                ))}
            </ul>
        </section>
    );
}
