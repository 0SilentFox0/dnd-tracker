'use client';

import { LookPanel } from './LookPanel';

import type { MapLookTool } from '@/lib/hooks/battle';

export function LookSection({ tool }: { tool: MapLookTool | null }) {
    if (!tool) return null;

    return (
        <LookPanel look={tool.look} tool={tool.tool} onToolChange={tool.setTool} />
    );
}
