'use client';

import { useFormatter, useTranslations } from 'next-intl';

import { AssistantPolicyControl } from '../assistant/AssistantPolicyControl';

import { HudCard, HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { tokenScopeKey } from '@/lib/constants/platform/ai';
import type { ApiTokenSummary } from '@/types/ai';

export function ApiTokenCard({
    campaignId,
    token,
    onRotate,
    onRevoke,
}: {
    campaignId?: string;
    token: ApiTokenSummary;
    onRotate: () => void;
    onRevoke: () => void;
}) {
    const t = useTranslations('ai');

    const format = useFormatter();

    return (
        <HudCard className="flex items-center justify-between gap-3 p-3">
            <div className="min-w-0">
                <p className="font-semibold text-hud-ink">{token.name}</p>
                <p className="text-sm text-hud-muted">
                    {token.prefix}… ·{' '}
                    {token.lastUsedAt
                        ? format.dateTime(new Date(token.lastUsedAt), {
                              dateStyle: 'short',
                              timeStyle: 'short',
                          })
                        : t('tokens.neverUsed')}
                    {token.expiresAt &&
                        ` · ${t('tokens.expiresAt', {
                            date: format.dateTime(new Date(token.expiresAt), {
                                dateStyle: 'short',
                            }),
                        })}`}
                </p>
                {campaignId && (
                    <AssistantPolicyControl
                        key={token.id}
                        campaignId={campaignId}
                        target="token"
                        id={token.id}
                        executionMode={token.executionMode}
                    />
                )}
                <div className="mt-1 flex flex-wrap gap-1">
                    {token.scopes.map((s) => (
                        <HudPill key={s}>
                            {t(`tokenScopes.${tokenScopeKey(s)}`)}
                        </HudPill>
                    ))}
                </div>
            </div>
            <div className="flex shrink-0 gap-1">
                <Button variant="ghost" onClick={onRotate}>
                    {t('tokens.rotate')}
                </Button>
                <Button variant="ghost" onClick={onRevoke}>
                    {t('tokens.revoke')}
                </Button>
            </div>
        </HudCard>
    );
}
