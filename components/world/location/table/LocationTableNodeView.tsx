'use client';

import { useState } from 'react';
import { NodeViewContent, type NodeViewProps, NodeViewWrapper } from '@tiptap/react';

import { LocationTableFrame } from './LocationTableFrame';
import { LocationTableModal } from './LocationTableModal';
import { LocationTableModalEditor } from './LocationTableModalEditor';

export function LocationTableNodeView({
    editor,
    node,
    getPos,
}: NodeViewProps) {
    const [open, setOpen] = useState(false);

    return (
        <NodeViewWrapper>
            <LocationTableFrame onExpand={() => setOpen(true)}>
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
