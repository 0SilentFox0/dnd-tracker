import { ArtBackdrop } from '@/components/hud/ArtCard';
import { RULE_GROUPS, type RulesGroup } from '@/lib/utils/rules/builder/groups';

export function RuleGroupArt({
    group,
    className,
}: {
    group: RulesGroup;
    className?: string;
}) {
    return (
        <ArtBackdrop
            data-slot="rule-group-art"
            data-group={group}
            accent={RULE_GROUPS.find((meta) => meta.id === group)?.accent}
            image={{
                src: `/rules/groups/${group}.webp`,
                sizes: '(min-width: 1280px) 260px, 45vw',
            }}
            className={className}
        />
    );
}
