import {
    RULES_HISTORY,
    type RulesVersionSource,
} from '@/lib/constants/rules-history';

/** A change of composition or of what spells are paid with stays a version of its own */
const standsAlone = (changed: readonly string[]): boolean =>
    changed.some(
        (path) =>
            path.startsWith('system.') ||
            path === 'magicLayers.payment' ||
            path === 'magicLayers.scale'
    );

export function canMergeVersion(
    last: {
        source: string;
        authorId: string | null;
        createdAt: Date;
        changed: readonly string[];
    },
    next: {
        source: RulesVersionSource;
        authorId: string | null;
        changed: readonly string[];
    },
    now: Date
): boolean {
    return (
        last.source === 'dm' &&
        next.source === 'dm' &&
        !!next.authorId &&
        last.authorId === next.authorId &&
        now.getTime() - last.createdAt.getTime() < RULES_HISTORY.mergeWindowMs &&
        !standsAlone(last.changed) &&
        !standsAlone(next.changed)
    );
}
