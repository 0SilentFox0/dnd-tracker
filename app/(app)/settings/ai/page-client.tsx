'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { AiProviderCard } from '@/components/ai/settings/AiProviderCard';
import { ErrorState, QueryState } from '@/components/common/states';
import { HudFormPage, HudSection } from '@/components/hud/form';
import { AI_PROVIDERS } from '@/lib/constants/platform/ai';
import { useAiCredentials } from '@/lib/hooks/ai';
import { useConfirm } from '@/lib/hooks/common';

export function AiSettingsClient({ configured }: { configured: boolean }) {
    const t = useTranslations('ai');

    const tc = useTranslations('common');

    const ai = useAiCredentials();

    const confirm = useConfirm();

    if (!configured)
        return <ErrorState error={new Error(t('settings.notConfigured'))} />;

    return (
        <HudFormPage
            header={{
                title: t('settings.title'),
                aside: t('settings.subtitle'),
            }}
        >
            <HudSection>
                <p className="mb-4 max-w-prose text-sm text-hud-muted">
                    {t('settings.intro')}{' '}
                    <Link href="/help/dm-ai" className="underline">
                        {t('settings.helpLink')}
                    </Link>
                </p>
                <QueryState query={ai.query}>
                    {(credentials) => (
                        <div className="grid gap-4 md:grid-cols-3">
                            {AI_PROVIDERS.map((provider) => (
                                <AiProviderCard
                                    key={provider}
                                    provider={provider}
                                    credential={
                                        credentials.find(
                                            (c) => c.provider === provider
                                        ) ?? null
                                    }
                                    pending={ai.isPending}
                                    actions={{
                                        onSave: (apiKey, defaultModel) =>
                                            ai.save({
                                                provider,
                                                apiKey,
                                                defaultModel,
                                            }),
                                        onModel: (defaultModel) =>
                                            void ai.patch({
                                                provider,
                                                defaultModel,
                                            }),
                                        onDelete: async () => {
                                            const ok = await confirm({
                                                title: t(
                                                    'settings.deleteKey.title'
                                                ),
                                                description: t(
                                                    'settings.deleteKey.description'
                                                ),
                                                confirmLabel:
                                                    tc('actions.delete'),
                                                destructive: true,
                                            });

                                            if (ok) void ai.remove(provider);
                                        },
                                    }}
                                />
                            ))}
                        </div>
                    )}
                </QueryState>
            </HudSection>
        </HudFormPage>
    );
}
