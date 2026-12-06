'use client';

import { useState } from 'react';
import { useEditorState } from '@tiptap/react';
import { NodeViewContent, type NodeViewProps, NodeViewWrapper } from '@tiptap/react';

import { LocationTableFrame } from './LocationTableFrame';
import { LocationTableModal } from './LocationTableModal';
import { LocationTableModalEditor } from './LocationTableModalEditor';
import { TableToolbar } from './TableToolbar';

export function LocationTableNodeView({
    editor,
    node,
    getPos,
}: NodeViewProps) {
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
            <LocationTableFrame
                onExpand={() => setOpen(true)}
                bar={<TableToolbar editor={editor} always />}
                barOpen={editing}
            >
                <table>
                    <NodeViewContent as={"tbody" as "div"} />
                </table>
            </LocationTableFrame>
            <LocationTableModal open={open} onOpenChange={setOpen}>
                <LocationTableModalEditor
                    table={node.toJSON()}
                    source={{ editor, getPos }}
                />
            </LocationTableModal>
        </NodeViewWrapper>
    );
}
