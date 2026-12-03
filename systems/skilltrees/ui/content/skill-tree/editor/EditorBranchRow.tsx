import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowDown, ArrowUp, X } from 'lucide-react';

import { BRANCH_LEVEL_METAL, CIRCLE_METAL } from '@/components/hud';
import { Button } from '@/components/ui/button';
import type { TreeNodes } from '@/lib/utils/skills/progression';
import { BRANCH_LEVELS } from '@/lib/utils/skills/progression';
import type { CellRef } from '@/systems/skilltrees/rules/progression';

export const EDITOR_COLUMNS: Array<{
    circle: 'outer' | 'middle' | 'inner';
    index: number;
}> = [
    { circle: 'outer', index: 0 },
    { circle: 'outer', index: 1 },
    { circle: 'outer', index: 2 },
    { circle: 'middle', index: 0 },
    { circle: 'middle', index: 1 },
    { circle: 'inner', index: 0 },
];

export function EditorBranchRow({
    branch: b,
    index: i,
    count,
    readOnly,
    actions,
    cell,
}: {
    branch: TreeNodes['branches'][number];
    index: number;
    count: number;
    readOnly: boolean;
    actions: {
        onMove: (branchId: string, dir: -1 | 1) => void;
        onRemove: (branchId: string, name: string) => void;
    };
    cell: (ref: CellRef, label: string, metal: string) => ReactNode;
}) {
    const t = useTranslations('skillTree');

    const tier = (level: (typeof BRANCH_LEVELS)[number]) => t(`tiers.${level}`);

    const columnTitle = (c: (typeof EDITOR_COLUMNS)[number]) =>
        t(`editor.columns.${c.circle}`, { n: c.index + 1 });

    return (
        <tr>
            <th scope="row" className="editor-branch">
                <span>{b.name}</span>
                {!readOnly && (
                    <span className="editor-branch-actions">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t('editor.moveUp', {
                                name: b.name,
                            })}
                            disabled={i === 0}
                            onClick={() =>
                                actions.onMove(b.id, -1)
                            }
                        >
                            <ArrowUp />
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t('editor.moveDown', {
                                name: b.name,
                            })}
                            disabled={
                                i === count - 1
                            }
                            onClick={() =>
                                actions.onMove(b.id, 1)
                            }
                        >
                            <ArrowDown />
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t(
                                'editor.removeBranch',
                                { name: b.name }
                            )}
                            onClick={() =>
                                actions.onRemove(b.id, b.name)
                            }
                        >
                            <X />
                        </Button>
                    </span>
                )}
            </th>
            {BRANCH_LEVELS.map((l) => (
                <td key={l}>
                    {cell(
                        {
                            kind: 'level',
                            branchId: b.id,
                            level: l,
                        },
                        t('cells.level', {
                            branch: b.name,
                            tier: tier(l),
                        }),
                        BRANCH_LEVEL_METAL[l]
                    )}
                </td>
            ))}
            {EDITOR_COLUMNS.map((c) => (
                <td key={columnTitle(c)}>
                    {cell(
                        {
                            kind: 'slot',
                            branchId: b.id,
                            circle: c.circle,
                            index: c.index,
                        },
                        t('cells.column', {
                            branch: b.name,
                            column: columnTitle(c),
                        }),
                        CIRCLE_METAL[c.circle]
                    )}
                </td>
            ))}
        </tr>
    );
}
