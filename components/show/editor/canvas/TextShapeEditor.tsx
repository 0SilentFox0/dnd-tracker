'use client';

import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { LAYER_TEXT_MAX } from '@/lib/constants/media/show';
import type { LayerEditing } from '@/lib/hooks/show';

export function TextShapeEditor({ edit }: { edit: LayerEditing }) {
    const te = useTranslations('showEditor');

    const { text, commitText } = edit;

    if (!text) return null;

    return (
        <div
            className="absolute w-48 -translate-y-1/2"
            style={{ left: `${text.at[0] * 100}%`, top: `${text.at[1] * 100}%` }}
            onPointerDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
        >
            <Input
                autoFocus
                aria-label={te('textTool.label')}
                placeholder={te('textTool.placeholder')}
                maxLength={LAYER_TEXT_MAX}
                defaultValue={text.value}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') commitText(e.currentTarget.value);
                    else if (e.key === 'Escape') commitText(null);
                }}
                onBlur={(e) => commitText(e.currentTarget.value)}
                className="h-8"
            />
        </div>
    );
}
