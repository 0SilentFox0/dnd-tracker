import { useLocale, useTranslations } from 'next-intl';

import { AbilityCard, Mark, type RollProps, SkillRow } from './StatsCards';

import { useProfile } from '@/components/character-profile/ProfileContext';
import { HudSheetHeading } from '@/components/hud/page';
import { cn } from '@/lib/utils';
import { stagger } from '@/lib/utils/common/motion';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';

const PANEL =
    'overflow-hidden rounded-sm border border-hud-line bg-hud-panel shadow-sm';

export function AbilitiesSection({ roll }: { roll: RollProps }) {
    const { sheet } = useProfile();

    const t = useTranslations('characterProfile.combat');

    return (
        <section
            aria-label={t('abilities')}
            className="@container overflow-hidden rounded-sm border border-hud-line bg-hud-rule shadow-sm"
        >
            <div className="grid grid-cols-3 gap-px @4xl:grid-cols-6">
                {sheet.abilities.map((a, i) => (
                    <AbilityCard
                        key={a.key}
                        ability={a}
                        save={sheet.saves.find((s) => s.ability === a.key)}
                        index={i}
                        roll={roll}
                    />
                ))}
            </div>
        </section>
    );
}

export function SkillsSection({ roll }: { roll: RollProps }) {
    const { sheet } = useProfile();

    const t = useTranslations('characterProfile.combat');

    const tg = useTranslations('gameTerms');

    const locale = useLocale();

    const sortedSkills = [...sheet.skills].sort((a, b) =>
        tg(`dndSkills.${a.key as SkillKey}`).localeCompare(
            tg(`dndSkills.${b.key as SkillKey}`),
            locale
        )
    );

    return (
        <section className="motion-rise flex flex-col gap-3">
            <HudSheetHeading
                legend={
                    <>
                        <Mark count={1} />
                        {t('proficient')}
                        <Mark count={2} />
                        {t('expertise')}
                        {sheet.skills.some((s) => s.half) && (
                            <>
                                <Mark count={0.5} />
                                {t('halfProficient')}
                            </>
                        )}
                        {roll.canRoll && (
                            <span className="ml-3 text-hud-muted max-sm:hidden">
                                {t('tapToRoll')}
                            </span>
                        )}
                    </>
                }
            >
                {t('skills')}
            </HudSheetHeading>
            <div className={cn(PANEL, 'px-3')}>
                <ul className="-mb-px grid gap-x-8 text-base md:grid-cols-2">
                    {sortedSkills.map((s) => (
                        <SkillRow key={s.key} skill={s} roll={roll} />
                    ))}
                </ul>
            </div>
        </section>
    );
}

export function PassivesSection() {
    const { sheet } = useProfile();

    const t = useTranslations('characterProfile.combat');

    const tg = useTranslations('gameTerms');

    const passives = [
        ['perception', sheet.passives.perception],
        ['investigation', sheet.passives.investigation],
        ['insight', sheet.passives.insight],
    ] as const;

    return (
        <section style={stagger(2)} className="motion-rise flex flex-col gap-3">
            <HudSheetHeading>{t('passives')}</HudSheetHeading>
            <dl
                className={cn(
                    PANEL,
                    'grid grid-cols-3 divide-x divide-hud-rule py-3'
                )}
            >
                {passives.map(([key, value]) => (
                    <div
                        key={key}
                        className="flex min-w-0 flex-col-reverse items-center px-2 text-center"
                    >
                        <dt className="max-w-full truncate text-sm text-hud-muted">
                            {tg(`dndSkills.${key}`)}
                        </dt>
                        <dd className="hud-num text-3xl text-hud-ink">
                            {value}
                        </dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

export function LangsProfsSection() {
    const { sheet } = useProfile();

    const t = useTranslations('characterProfile.combat');

    const notes = [
        sheet.languages.length
            ? t('languages', { list: sheet.languages.join(', ') })
            : null,
        sheet.proficiencies.length
            ? t('proficiencies', { list: sheet.proficiencies.join(', ') })
            : null,
    ].filter(Boolean);

    if (notes.length === 0) return null;

    return (
        <section style={stagger(3)} className="motion-rise flex flex-col gap-3">
            <HudSheetHeading>{t('langsProfs')}</HudSheetHeading>
            <div
                className={cn(
                    PANEL,
                    'divide-y divide-hud-rule px-4 text-base text-hud-text'
                )}
            >
                {notes.map((n) => (
                    <p key={n} className="py-3">
                        {n}
                    </p>
                ))}
            </div>
        </section>
    );
}
