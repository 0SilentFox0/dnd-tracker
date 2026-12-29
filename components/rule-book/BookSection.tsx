import { HudPanel } from '@/components/hud/page/HudPanel';
import { Disclosure } from '@/components/ui/disclosure';
import type { BookSectionView, RuleCard } from '@/types/rule-book';

const linesOf = ({ who, gist, when, steps, results, example }: RuleCard) =>
    [
        who,
        gist,
        when,
        ...(steps ?? []),
        ...(results ?? []).map(({ label, text }) => `${label}: ${text}`),
        example,
    ].filter(Boolean);

export function BookSection({ section }: { section: BookSectionView }) {
    return (
        <div id={`book-${section.id}`} className="scroll-mt-24">
            <HudPanel className="wrap-anywhere">
                <Disclosure
                    defaultOpen={section.id !== 'settings'}
                    headingLevel={2}
                    className="border-b-0"
                    triggerClassName="hud-sc text-lg text-hud-ink"
                    summary={section.title}
                >
                    <ul className="mt-3 space-y-4">
                        {section.kind === 'cards' &&
                            section.cards.map((card, i) => (
                                <li key={i} className="space-y-1">
                                    <h3 className="font-semibold text-hud-ink">
                                        {card.title}
                                    </h3>
                                    {linesOf(card).map((line, n) => (
                                        <p
                                            key={n}
                                            className="whitespace-pre-wrap text-hud-ink"
                                        >
                                            {line}
                                        </p>
                                    ))}
                                </li>
                            ))}
                    </ul>
                </Disclosure>
            </HudPanel>
        </div>
    );
}
