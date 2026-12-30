import { accountFrame } from '@/app/(app)/account-frame';
import { getAccountSeed } from '@/lib/auth';
import { AccountSeedProvider } from '@/lib/hooks/auth';
import { LocaleScope } from '@/lib/i18n/scopes/locale-scope';

export default async function Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    const seed = await getAccountSeed();

    const frame = await accountFrame(seed?.user.id, children);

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
                {frame}
            </AccountSeedProvider>
        </LocaleScope>
    );
}
