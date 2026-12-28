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
import { restKindsOf } from '@/lib/utils/rules/rest-kinds';
import type { CharacterListItem } from '@/types/characters';

function RestButtons({
    closing,
    resting,
    onRest,
    onClose,
}: {
    closing: boolean;
    resting: number;
    onRest: () => void;
    onClose: () => void;
}) {
    const t = useTranslations('rest.party');

    return (
        <>
            <Button type="button" variant="outline" onClick={onRest}>
                {t('rest')}
            </Button>
            {resting > 0 && (
                <Button
                    type="button"
                    variant="outline"
                    disabled={closing}
                    onClick={onClose}
                >
                    {t('closeRest')}
                </Button>
            )}
        </>
    );
}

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

    const { kinds, shared } =
        ooc && system ? restKindsOf(rules) : { kinds: [], shared: false };

    const Panel =
        key && ooc?.persistResources
            ? systemUiOf(key, rules?.system.modules).DowntimePeriodPanel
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

    // a shared rest has no window to close
    const resting = shared
        ? []
        : characters
              .filter((c) => c.resources?.shortRestOpen)
              .map((c) => c.id);

    return (
        <>
            {ooc.persistResources && kinds.length > 0 && (
                <RestButtons
                    closing={rest.isPending}
                    resting={resting.length}
                    onRest={() => setOpen('rest')}
                    onClose={() =>
                        void rest.mutateOk({
                            kind: 'close',
                            characterIds: resting,
                        })
                    }
                />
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
            <Presence show={open === 'rest' && kinds.length > 0}>
                {(v) => (
                    <RestDialog
                        campaignId={campaignId}
                        characters={characters}
                        kinds={kinds}
                        Note={key ? systemUiOf(key).rest?.DialogNote : undefined}
                        shared={
                            shared
                                ? { session: !!system?.rest.onSession }
                                : undefined
                        }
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
