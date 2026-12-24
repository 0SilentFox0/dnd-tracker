import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useCharacterProgression } from './useCharacterProgression';
import { useProgressionActions } from './useProgressionActions';

import { useConfirm } from '@/lib/hooks/common';
import type { NodeState } from '@/systems/skilltrees/rules/progression';
import type { ProgressionNode } from '@/systems/skilltrees/rules/tree';

export interface SheetTarget {
    node: ProgressionNode;
    state: NodeState['state'];
    reason?: NodeState['reason'];
}

export type OfferFilter = {
    label: string;
    match: (n: ProgressionNode) => boolean;
};

export function useProgressionPanel(campaignId: string, characterId: string) {
    const t = useTranslations('skillTree.progression');

    const tc = useTranslations('skillTree.circles');

    const progression = useCharacterProgression(campaignId, characterId);

    const actions = useProgressionActions(campaignId, characterId);

    const confirm = useConfirm();

    const [target, setTarget] = useState<SheetTarget | null>(null);

    const [filter, setFilter] = useState<OfferFilter | null>(null);

    const { data, tree } = progression;

    const select = (state: NodeState) => {
        const node = state.nodeId ? tree?.nodes.get(state.nodeId) : undefined;

        if (!node) return;

        if (state.state === 'available' && node.kind === 'slot') {
            const branch = data?.branches[node.branchId]?.name ?? '';

            setFilter({
                label: `${branch} · ${tc(node.circle)}`,
                match: (n) => n.nodeId === node.nodeId,
            });
            document
                .getElementById('progression-offers')
                ?.scrollIntoView({ behavior: 'smooth' });

            return;
        }

        setTarget({ node, state: state.state, reason: state.reason });
    };

    const learn = async (nodeId: string) => {
        if (await actions.learn(nodeId)) {
            setTarget(null);
            setFilter(null);
        }
    };

    const unlearn = async (nodeId: string) => {
        if (await actions.unlearn([nodeId])) setTarget(null);
    };

    const reset = async () => {
        if (
            await confirm({
                title: t('resetConfirm.title'),
                description: t('resetConfirm.description'),
                confirmLabel: t('resetConfirm.confirm'),
                destructive: true,
            })
        )
            await actions.reset();
    };

    return {
        progression,
        actions,
        target,
        setTarget,
        filter,
        setFilter,
        select,
        learn,
        unlearn,
        reset,
    };
}
