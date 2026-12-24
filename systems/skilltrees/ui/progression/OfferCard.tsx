import { OptimizedImage } from '@/components/common/entity/OptimizedImage';
import { Button } from '@/components/ui/button';
import { useAbilityText } from '@/lib/hooks/abilities';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { CharacterProgressionDto } from '@/systems/skilltrees/rules/progression/dto';
import { nodeLabel } from '@/systems/skilltrees/rules/progression/labels';
import type { ProgressionNode } from '@/systems/skilltrees/rules/tree';

export function OfferCard({
    node,
    dto,
    top,
    onSelect,
}: {
    node: ProgressionNode;
    dto: CharacterProgressionDto;
    top: boolean;
    onSelect: (node: ProgressionNode) => void;
}) {
    const tr = useTranslator('skillTree');

    const abilityText = useAbilityText();

    const { title, tag } = nodeLabel(node, dto, tr);

    const skill = node.skillId ? dto.skills[node.skillId] : undefined;

    const icon =
        skill?.icon ??
        ('branchId' in node ? dto.branches[node.branchId]?.icon : null) ??
        null;

    return (
        <li>
            <Button
                type="button"
                variant="ghost"
                onClick={() => onSelect(node)}
                className={`offer-card h-auto justify-start rounded-none p-0 text-left font-normal whitespace-normal hover:bg-transparent dark:hover:bg-transparent ${top ? 'top' : ''}`}
            >
                <span
                    className="skill-slot learned"
                    style={{ width: 48, height: 48 }}
                >
                    {icon ? (
                        <OptimizedImage
                            src={icon}
                            alt=""
                            width={48}
                            height={48}
                            className="h-full w-full object-cover"
                            fallback={
                                <span className="hud-sc">{title[0]}</span>
                            }
                        />
                    ) : (
                        <span className="hud-sc">{title[0]}</span>
                    )}
                </span>
                <span className="min-w-0 text-left">
                    <span className="hud-sc block text-base text-hud-ink">
                        {title}
                    </span>
                    <span className="block text-xs text-hud-ink">{tag}</span>
                    {skill?.summary[0] && (
                        <span className="mt-1 block text-sm leading-snug text-hud-soft">
                            {abilityText.flowsText(skill.summary)}
                        </span>
                    )}
                </span>
            </Button>
        </li>
    );
}
