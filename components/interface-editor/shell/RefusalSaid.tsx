import { RefusalBubble } from '../RefusalBubble';

import type { NoticeAt } from '@/lib/hooks/battle-interface';

/** Announces a refusal, and shows it by the pointer when it was made there */
export function RefusalSaid({
    text,
    at,
}: {
    text?: string | null;
    at?: NoticeAt;
}) {
    return (
        <>
            {/* the one place a refusal is announced; the bubbles are only seen */}
            <p
                data-testid="said"
                role="status"
                aria-live="polite"
                className="sr-only"
            >
                {text}
            </p>
            {text && typeof at === 'object' && (
                <RefusalBubble
                    text={text}
                    className="fixed"
                    style={{ left: at.x + 14, top: at.y + 18 }}
                />
            )}
        </>
    );
}
