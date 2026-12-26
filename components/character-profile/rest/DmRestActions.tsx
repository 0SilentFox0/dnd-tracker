'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';
import { ResourcesDialog } from './ResourcesDialog';
import { useKeptScales } from './ScaleFields';

import { systemUiOf } from '@/components/systems';
import { Button } from '@/components/ui/button';
import { Presence } from '@/components/ui/presence';
import { useCampaignSystem } from '@/lib/hooks/systems';
import type { SheetRest } from '@/types/characters/sheet';

export function DmRestActions() {
    const { sheet } = useProfile();

    if (!sheet.rest || !sheet.viewer.isDM) return null;

    return <DmRestControls rest={sheet.rest} />;
}

function DmRestControls({ rest }: { rest: SheetRest }) {
    const t = useTranslations('rest.dm');

    const { campaignId, characterId, sheet } = useProfile();

    const { system } = useCampaignSystem(campaignId, sheet.system);

    const RerollToken = systemUiOf(system.key, system.modules).rerollToken;

    const [open, setOpen] = useState(false);

    const hasScales = useKeptScales().length > 0;

    return (
        <>
            {(rest.persist || hasScales) && (
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setOpen(true)}
                >
                    {t('resources')}
                </Button>
            )}
            {RerollToken && rest.inspiration != null && (
                <RerollToken.DmToggle
                    campaignId={campaignId}
                    characterId={characterId}
                    value={rest.inspiration}
                />
            )}
            <Presence show={open}>
                {(o) => (
                    <ResourcesDialog rest={rest} open={o} onOpenChange={setOpen} />
                )}
            </Presence>
        </>
    );
}
