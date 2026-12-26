import Link from 'next/link';

import { HudFormPage, HudSection } from '@/components/hud/form';
import { HelpSettings } from '@/components/onboarding/HelpSettings';
import { getSessionUserId } from '@/lib/auth';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { HELP_ARTICLES } from '@/lib/onboarding/help';
import type { OnboardingRole } from '@/lib/onboarding/types';
import { readAudiences } from '@/lib/server/onboarding/flags';

const GROUPS: { audience: OnboardingRole; titleKey: string }[] = [
    { audience: 'dm', titleKey: 'ui.forDm' },
    { audience: 'player', titleKey: 'ui.forPlayers' },
];

export default async function HelpPage() {
    const locale = await getRequestLocale();

    const userId = await getSessionUserId();

    const [t, ui, audiences] = await Promise.all([
        getTranslator(locale, 'help'),
        getTranslator(locale, 'onboarding'),
        userId ? readAudiences(userId) : Promise.resolve([]),
    ]);

    const playerOnly =
        audiences.includes('player') && !audiences.includes('dm');

    const groups = playerOnly ? [...GROUPS].reverse() : GROUPS;

    return (
        <HudFormPage
            header={{ title: ui('ui.helpTitle'), aside: ui('ui.helpSubtitle') }}
        >
            {groups.map((g) => (
                <HudSection key={g.audience} title={ui(g.titleKey)}>
                    <ul className="space-y-3">
                        {HELP_ARTICLES.filter(
                            (a) =>
                                a.audience === g.audience ||
                                a.audience === 'all'
                        ).map((a) => (
                            <li key={a.slug}>
                                <Link
                                    href={`/help/${a.slug}`}
                                    className="text-hud-ink hover:text-hud-ink hover:underline"
                                >
                                    {t(`${a.slug}.title`)}
                                </Link>
                                <p className="text-xs text-hud-muted">
                                    {t(`${a.slug}.summary`)}
                                </p>
                            </li>
                        ))}
                    </ul>
                </HudSection>
            ))}
            <HudSection title={ui('ui.hintsHeading')}>
                <HelpSettings />
            </HudSection>
        </HudFormPage>
    );
}
