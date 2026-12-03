'use client';

import { useTranslations } from 'next-intl';

import { ProgressionView } from './ProgressionView';

import '@/components/hud/hud.css';
import './progression.css';
import { EmptyState, QueryState } from '@/components/common/states';
import { HUD_SURFACE } from '@/components/hud';
import { useProgressionPanel } from '@/systems/skilltrees/hooks';

export function ProgressionPanel({
    campaignId,
    characterId,
    canManage = false,
}: {
    campaignId: string;
    characterId: string;
    canManage?: boolean;
}) {
    const t = useTranslations('skillTree.progression');

    const panel = useProgressionPanel(campaignId, characterId);

    const { progression } = panel;

    const { tree, view } = progression;

    return (
        <div
            id="progression"
            className={`${HUD_SURFACE} skill-progression overflow-hidden rounded-xl`}
        >
            <QueryState query={progression.query}>
                {(dto) =>
                    !tree || !view ? (
                        <EmptyState title={t('noTree', { race: dto.race })} />
                    ) : (
                        <ProgressionView
                            dto={dto}
                            canManage={canManage}
                            panel={panel}
                        />
                    )
                }
            </QueryState>
        </div>
    );
}
