import { HudPanel } from '@/components/hud/page/HudPanel';
import { Disclosure } from '@/components/ui/disclosure';
import type { BookSectionView } from '@/types/rules-share';

export function BookSection({ section }: { section: BookSectionView }) {
    return (
        <div id={`book-${section.id}`} className="scroll-mt-24">
            <HudPanel className="wrap-anywhere">
                <Disclosure
                    defaultOpen={!section.collapsed}
                    headingLevel={2}
                    className="border-b-0"
                    triggerClassName="hud-sc text-lg text-hud-ink"
                    summary={section.title}
                >
                    <ul className="mt-3 space-y-4">
                        {section.entries.map((entry, i) => (
                            <li key={i} className="space-y-1">
                                <h3 className="font-semibold text-hud-ink">
                                    {entry.title}
                                </h3>
                                {entry.note && (
                                    <p className="text-sm text-hud-muted">
                                        {entry.note}
                                    </p>
                                )}
                                {entry.lines.map((line, n) => (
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
