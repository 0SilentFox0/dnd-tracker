import { railWrapper } from '@/app/(app)/rail-frame';
import { GameShellClient } from '@/components/layout/GameShellClient';
import { getSessionUserId } from '@/lib/auth';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { LocaleScope } from '@/lib/i18n/scopes/locale-scope';
import { getTranslator } from '@/lib/i18n/translate/translator';

export default async function Layout({ children }: { children: React.ReactNode }) {
    const t = await getTranslator(await getRequestLocale(), 'onboarding');

    const title = t('ui.helpTitle');

    const userId = await getSessionUserId();

    const withRail = await railWrapper(userId ?? undefined);

    return (
        <LocaleScope
            namespaces={['common', 'gameTerms', 'validation', 'onboarding', 'whatsNew']}
        >
            {withRail(
                <GameShellClient
                    items={[{ id: 'help', label: title, href: '/help' }]}
                    activeId="help"
                    title={title}
                >
                    {children}
                </GameShellClient>
            )}
        </LocaleScope>
    );
}
