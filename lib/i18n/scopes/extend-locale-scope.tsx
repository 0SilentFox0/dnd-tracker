import type { AbstractIntlMessages } from 'next-intl';

import { ExtendMessages } from './extend-messages';
import { loadMessages, trimWhatsNew } from './messages';

import type { Namespace } from '@/lib/i18n/config';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';

export async function ExtendLocaleScope({
    namespaces,
    children,
}: {
    namespaces: readonly Namespace[];
    children: React.ReactNode;
}) {
    const messages = trimWhatsNew(
        await loadMessages(await getRequestLocale(), namespaces)
    );

    return (
        <ExtendMessages messages={messages as AbstractIntlMessages}>
            {children}
        </ExtendMessages>
    );
}
