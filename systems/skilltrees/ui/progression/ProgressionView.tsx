import { useTranslations } from 'next-intl';

import { BranchRow } from './BranchRow';
import { NewBranchRow } from './NewBranchRow';
import { NodeSheet } from './NodeSheet';
import { OfferList } from './OfferList';
import { PointsHeader } from './PointsHeader';
import { ProgressionManageActions } from './ProgressionManageActions';
import { RacialRow } from './RacialRow';
import { UltimateRow } from './UltimateRow';
import type { useProgressionPanel } from './useProgressionPanel';

import { canUnlearn } from '@/lib/utils/skills/progression';
import type { CharacterProgressionDto } from '@/types/progression';

type Panel = ReturnType<typeof useProgressionPanel>;

export function ProgressionView({
    dto,
    canManage,
    panel,
}: {
    dto: CharacterProgressionDto;
    canManage: boolean;
    panel: Panel;
}) {
    const t = useTranslations('skillTree.progression');

    const { progression, actions, target, setTarget, filter, setFilter } = panel;

    const { select, learn, unlearn, reset } = panel;

    const { tree, view, offers } = progression;

    if (!tree || !view) return null;

    return (
        <>
            <PointsHeader
                level={dto.level}
                spent={view.points.spent}
                free={view.points.free}
            />
            <RacialRow
                states={view.racial}
                tree={tree}
                dto={dto}
                onSelect={select}
            />
            {view.branches.length > 0 && (
                <h3 className="hud-sc mx-4 mt-3.5 mb-1.5 text-sm tracking-[.12em] text-hud-muted uppercase">
                    {t('branches')}
                </h3>
            )}
            {view.branches.map((row) => (
                <BranchRow
                    key={row.branchId}
                    row={row}
                    dto={dto}
                    onSelect={select}
                />
            ))}
            {view.points.free > 0 &&
                view.untouchedBranchCount > 0 && (
                    <NewBranchRow
                        count={view.untouchedBranchCount}
                        onSelect={() =>
                            setFilter({
                                label: t('newBranches'),
                                match: (n) =>
                                    n.kind === 'branchLevel' &&
                                    n.level === 'basic',
                            })
                        }
                    />
                )}
            {view.ultimate &&
                (view.ultimate.state !== 'locked' ||
                    canManage) && (
                    <UltimateRow
                        state={view.ultimate}
                        dto={dto}
                        onSelect={select}
                    />
                )}
            {view.points.free > 0 && (
                <OfferList
                    offers={offers}
                    dto={dto}
                    filter={filter}
                    onClearFilter={() => setFilter(null)}
                    onSelect={(node) =>
                        setTarget({ node, state: 'available' })
                    }
                />
            )}
            {canManage && (
                <ProgressionManageActions
                    orphanCount={view.orphans.length}
                    onClearOrphans={() =>
                        void actions.unlearn(view.orphans)
                    }
                    onReset={reset}
                />
            )}
            <NodeSheet
                target={target}
                dto={dto}
                actions={{
                    onClose: () => setTarget(null),
                    onLearn: learn,
                    onUnlearn:
                        canManage &&
                        target &&
                        canUnlearn(
                            tree,
                            dto.unlocked,
                            target.node.nodeId
                        ).ok
                            ? unlearn
                            : undefined,
                    pending: actions.pendingNodeId !== null,
                }}
            />
        </>
    );
}
