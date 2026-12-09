'use client';

import { useState } from 'react';
import {
    NodeViewContent,
    type NodeViewProps,
    NodeViewWrapper,
    useEditorState,
} from '@tiptap/react';

import { PageTableFrame } from './PageTableFrame';
import { PageTableModal } from './PageTableModal';
import { PageTableModalEditor } from './PageTableModalEditor';
import { TableToolbar } from './TableToolbar';

export function PageTableNodeView({ editor, node, getPos }: NodeViewProps) {
    const [open, setOpen] = useState(false);

    const editing = useEditorState({
        editor,
        selector: ({ editor: e }) => {
            const pos = getPos();

            const { from } = e.state.selection;

            return (
                pos !== undefined && from > pos && from < pos + node.nodeSize
            );
        },
    });

    return (
        <NodeViewWrapper>
            <PageTableFrame
                onExpand={() => setOpen(true)}
                bar={<TableToolbar editor={editor} />}
                barOpen={editing}
            >
                <table>
                    <NodeViewContent<'tbody'> as="tbody" />
                </table>
            </PageTableFrame>
            <PageTableModal open={open} onOpenChange={setOpen}>
                <PageTableModalEditor
                    table={node.toJSON()}
                    source={{ editor, getPos }}
                />
            </PageTableModal>
        </NodeViewWrapper>
    );
}
