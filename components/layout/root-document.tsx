import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

import '@/app/globals.css';
import '@/app/fonts.css';
import { PendingSignUpEvent } from '@/components/analytics/PendingSignUpEvent';
import { PlanUpsellListener } from '@/components/billing/PlanUpsellListener';
import { HelpSearchGate } from '@/components/help/search/HelpSearchGate';
import { HUD_PRELOAD_FONTS, hudFontClassName } from '@/components/hud';
import { HeaderGate } from '@/components/layout/header/HeaderGate';
import { PageTransition } from '@/components/layout/PageTransition';
import { ScreenBackground } from '@/components/layout/screen-background';
import { ThemeProvider } from '@/components/layout/theme/ThemeProvider';
import { NotificationsSyncGate } from '@/components/notifications/NotificationsSyncGate';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { BRAND, SITE_INDEXING, SITE_URL } from '@/lib/constants/platform/site';
import { ClientLocaleProvider } from '@/lib/i18n/react/client-locale-provider';
import { loadStaticMessages } from '@/lib/i18n/scopes/messages';
import { ROOT_NAMESPACES } from '@/lib/i18n/scopes/scopes';
import { QueryProvider } from '@/lib/providers/query-provider';
import { PALETTE_BOOTSTRAP } from '@/lib/theme/client';
import { PALETTES_ENABLED } from '@/lib/theme/palettes';

export const rootMetadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: BRAND.name,
    description: 'Dungeon Master companion for D&D 5e campaigns',
    robots: SITE_INDEXING ? undefined : { index: false, follow: false },
};

export async function RootDocument({
    lang,
    children,
}: Readonly<{
    lang: 'uk' | 'en';
    children: React.ReactNode;
}>) {
    const messages = await loadStaticMessages(ROOT_NAMESPACES);

    return (
        <html lang={lang} className="dark" suppressHydrationWarning>
            {/* eslint-disable-next-line @next/next/no-head-element -- root document */}
            <head>
                {PALETTES_ENABLED && (
                    <script
                        dangerouslySetInnerHTML={{ __html: PALETTE_BOOTSTRAP }}
                    />
                )}
                {HUD_PRELOAD_FONTS.map((href) => (
                    <link
                        key={href}
                        rel="preload"
                        href={href}
                        as="font"
                        type="font/woff2"
                        crossOrigin=""
                    />
                ))}
            </head>
            <body className={`${hudFontClassName} antialiased`}>
                <ScreenBackground />
                <ClientLocaleProvider messages={messages}>
                    <QueryProvider>
                        <ThemeProvider>
                            <ConfirmProvider>
                                {/* first: its key listener must precede any page's */}
                                <HelpSearchGate />
                                <HeaderGate />
                                <NotificationsSyncGate />
                                <PlanUpsellListener />
                                <PageTransition>{children}</PageTransition>
                            </ConfirmProvider>
                        </ThemeProvider>
                    </QueryProvider>
                </ClientLocaleProvider>
                {process.env.NEXT_PUBLIC_GTM_ID && <PendingSignUpEvent />}
                {process.env.VERCEL === '1' && <Analytics />}
                {process.env.VERCEL === '1' && <SpeedInsights />}
            </body>
        </html>
    );
}
