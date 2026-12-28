'use client';

import { useIsMac } from '@/lib/hooks/common';
import { hotkeyLabel } from '@/lib/utils/common/browser/hotkey';

export function HelpKeys({
    rows,
}: {
    rows: { chord: string; label: string }[];
}) {
    const mac = useIsMac();

    return (
        <table className="w-full border-collapse">
            <tbody>
                {rows.map(({ chord, label }, i) => (
                    <tr key={i} className="border-b border-hud-rule last:border-0">
                        <th
                            scope="row"
                            className="py-1.5 pr-4 text-left align-top font-normal whitespace-nowrap"
                        >
                            <kbd className="ds-inset rounded-sm px-1.5 py-0.5 text-sm">
                                {hotkeyLabel(chord, mac)}
                            </kbd>
                        </th>
                        <td className="w-full py-1.5">{label}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
