'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ExperienceDialog } from './ExperienceDialog';
import { RestDialog } from './RestDialog';

import { systemUiOf } from '@/components/systems';
import { Button } from '@/components/ui/button';
import { Presence } from '@/components/ui/presence';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useRest } from '@/lib/hooks/characters';
import { useConfirm } from '@/lib/hooks/common';
import { useRuleSystem } from '@/lib/hooks/systems';
import type { CharacterListItem } from '@/types/characters';

export function PartyRestActions({
    campaignId,
    characters,
}: {
    campaignId: string;
    characters: CharacterListItem[];
}) {
    const t = useTranslations('rest.party');

    const { data: rules } = useCampaignRules(campaignId);

    const rest = useRest(campaignId);

    const confirm = useConfirm();

    const { system, key } = useRuleSystem({ campaignId });

    const [open, setOpen] = useState<'rest' | 'xp' | null>(null);

    const ooc = rules?.outOfCombat;

    const Panel =
        key && system?.downtime && ooc?.persistResources
            ? systemUiOf(key).DowntimePeriodPanel
            : undefined;

    if (!ooc || characters.length === 0 || (!ooc.persistResources && !ooc.xp))
        return null;

    const startSession = () =>
        confirm({
            title: t('sessionConfirmTitle'),
            description: t('sessionConfirm'),
            confirmLabel: t('session'),
            onConfirm: async () => {
                await rest.mutateOk({
                    kind: 'session',
                    characterIds: characters.map((c) => c.id),
                });
            },
        });

    const resting = characters
        .filter((c) => c.resources?.shortRestOpen)
        .map((c) => c.id);

    return (
        <>
            {ooc.persistResources && system?.rest.kinds && (
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen('rest')}
                >
                    {t('rest')}
                </Button>
            )}
            {ooc.persistResources &&
                system?.rest.kinds &&
                resting.length > 0 && (
                    <Button
                        type="button"
                        variant="outline"
                        disabled={rest.isPending}
                        onClick={() =>
                            void rest.mutateOk({
                                kind: 'close',
                                characterIds: resting,
                            })
                        }
                    >
                        {t('closeRest')}
                    </Button>
                )}
            {ooc.persistResources && system?.rest.onSession && (
                <Button
                    type="button"
                    variant="outline"
                    disabled={rest.isPending}
                    onClick={startSession}
                >
                    {t('session')}
                </Button>
            )}
            {Panel && <Panel campaignId={campaignId} characters={characters} />}
            {ooc.xp && (
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen('xp')}
                >
                    {t('xp')}
                </Button>
            )}
            <Presence show={open === 'rest' && !!system?.rest.kinds}>
                {(v) => (
                    <RestDialog
                        campaignId={campaignId}
                        characters={characters}
                        longRestHitDice={ooc.longRestHitDice}
                        open={v}
                        onOpenChange={(o) => !o && setOpen(null)}
                    />
                )}
            </Presence>
            <Presence show={open === 'xp'}>
                {(v) => (
                    <ExperienceDialog
                        campaignId={campaignId}
                        characters={characters}
                        open={v}
                        onOpenChange={(o) => !o && setOpen(null)}
                    />
                )}
            </Presence>
        </>
    );
}
