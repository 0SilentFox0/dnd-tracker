'use client';

import { useText } from '@/lib/i18n/react/use-text';
import type { LogLine } from '@/types/text';

export function TurnRestrictionNotice({ lines }: { lines: LogLine[] }) {
    const text = useText();

    if (!lines.length) return null;

    return (
        <ul
            role="status"
            data-testid="turn-restrictions"
            className="space-y-0.5 text-xs text-muted-foreground"
        >
            {lines.map((line, i) => (
                <li key={i}>{text(line)}</li>
            ))}
        </ul>
    );
}
