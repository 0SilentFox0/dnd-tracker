import { AccountShell } from '@/components/layout/account/AccountShell';
import { getAccountSeed } from '@/lib/auth';
import { AccountSeedProvider } from '@/lib/hooks/auth';
import { LocaleScope } from '@/lib/i18n/scopes/locale-scope';
import { hasDmRole } from '@/lib/server/campaigns/pages/has-dm-role';

export default async function Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    const seed = await getAccountSeed();

    const dmTools = seed ? await hasDmRole(seed.user.id) : false;

    return (
        <LocaleScope
            namespaces={[
                'common',
                'gameTerms',
                'validation',
                'onboarding',
                'soundboard',
                'whatsNew',
            ]}
        >
            <AccountSeedProvider value={seed}>
                <AccountShell dmTools={dmTools}>{children}</AccountShell>
            </AccountSeedProvider>
        </LocaleScope>
    );
}
