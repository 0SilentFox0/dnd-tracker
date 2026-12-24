import { useTranslations } from 'next-intl';

import { EDITOR_COLUMNS, tier } from './columns';
import { EditorBranchRow } from './EditorBranchRow';
import { EditorCell } from './EditorCell';
import { EditorTableHead } from './EditorTableHead';

import { BRANCH_LEVEL_METAL } from '@/components/hud';
import { Button } from '@/components/ui/button';
import type { CellRef } from '@/systems/skilltrees/rules/progression';
import { cellSkillId } from '@/systems/skilltrees/rules/progression';
import type { RawTree, TreeNodes } from '@/systems/skilltrees/rules/tree';
import { BRANCH_LEVELS } from '@/systems/skilltrees/rules/tree';

export function EditorTable({
    raw,
    tree,
    skillsById,
    errorIds,
    actions,
    readOnly = false,
}: {
    raw: RawTree;
    tree: TreeNodes;
    skillsById: Map<string, { name: string; icon: string | null }>;
    errorIds: Set<string>;
    readOnly?: boolean;
    actions: {
        onCell: (ref: CellRef, label: string) => void;
        onMove: (branchId: string, dir: -1 | 1) => void;
        onRemove: (branchId: string, name: string) => void;
        onAddBranch: () => void;
    };
}) {
    const t = useTranslations('skillTree');

    const cell = (ref: CellRef, label: string, metal: string) => {
        const id = cellSkillId(raw, ref);

        return (
            <EditorCell
                label={label}
                skill={
                    id ? (skillsById.get(id) ?? { name: id, icon: null }) : null
                }
                metal={metal}
                error={!!id && errorIds.has(id)}
                onClick={
                    readOnly ? undefined : () => actions.onCell(ref, label)
                }
            />
        );
    };

    return (
        <div className="editor-scroll">
            <table className="editor-table">
                <EditorTableHead />
                <tbody>
                    <tr>
                        <th scope="row" className="editor-branch">
                            {t('editor.racial')}{' '}
                            <small>{t('editor.racialLevels')}</small>
                        </th>
                        {BRANCH_LEVELS.map((l) => (
                            <td key={l}>
                                {cell(
                                    { kind: 'racial', level: l },
                                    t('cells.racial', { tier: tier(t, l) }),
                                    BRANCH_LEVEL_METAL[l]
                                )}
                            </td>
                        ))}
                        <td colSpan={EDITOR_COLUMNS.length} />
                    </tr>
                    {tree.branches.map((b, i) => (
                        <EditorBranchRow
                            key={b.id}
                            branch={b}
                            index={i}
                            count={tree.branches.length}
                            readOnly={readOnly}
                            actions={actions}
                            cell={cell}
                        />
                    ))}
                    <tr>
                        <th
                            scope="row"
                            colSpan={
                                1 + BRANCH_LEVELS.length + EDITOR_COLUMNS.length
                            }
                        >
                            {!readOnly && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="editor-add"
                                    onClick={actions.onAddBranch}
                                >
                                    {t('editor.addBranch')}
                                </Button>
                            )}
                        </th>
                    </tr>
                    <tr>
                        <th scope="row" className="editor-branch">
                            {t('editor.ultimate')}{' '}
                            <small>{t('editor.ultimateHint')}</small>
                        </th>
                        <td colSpan={3}>
                            {cell(
                                { kind: 'ultimate' },
                                t('cells.ultimate'),
                                'metal-mithril'
                            )}
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    );
}
