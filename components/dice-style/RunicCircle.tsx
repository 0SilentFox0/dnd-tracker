import { useId } from 'react';

const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗ';

const GOLD = '#e0b659';

const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);

const MEDALLIONS = [
    { x: 118, y: 168, glyph: 'ᛉ' },
    { x: 482, y: 168, glyph: 'ᛟ' },
];

export function RunicCircle() {
    const pathId = `dv-rune-${useId()}`;

    return (
        <svg viewBox="0 0 600 600" fill="none" stroke={GOLD}>
            <defs>
                <path id={pathId} d="M300 300 m-232 0 a232 232 0 1 1 464 0 a232 232 0 1 1 -464 0" />
            </defs>
            <circle cx="300" cy="300" r="286" strokeWidth="1.6" strokeOpacity="0.9" />
            <circle cx="300" cy="300" r="278" strokeWidth="0.7" strokeOpacity="0.6" />
            <circle cx="300" cy="300" r="196" strokeWidth="1.2" strokeOpacity="0.8" />
            <circle cx="300" cy="300" r="258" strokeWidth="0.8" strokeOpacity="0.7" />
            <g className="dv-band-rev" strokeWidth="1" strokeOpacity="0.6">
                {TICKS.map((a) => (
                    <line
                        key={a}
                        x1="300"
                        y1={a % 15 === 0 ? 16 : 22}
                        x2="300"
                        y2="30"
                        transform={`rotate(${a} 300 300)`}
                    />
                ))}
            </g>
            <g className="dv-band">
                <text
                    fill={GOLD}
                    stroke="none"
                    fontSize="30"
                    letterSpacing="6"
                    opacity="0.85"
                >
                    <textPath href={`#${pathId}`} startOffset="0">
                        {RUNES}
                    </textPath>
                </text>
            </g>
            <path d="M300 14 L316 44 L300 72 L284 44 Z" strokeWidth="1.2" fill="rgba(224,182,89,0.12)" />
            <path d="M60 300 Q300 120 540 300" strokeWidth="0.8" strokeOpacity="0.55" />
            <path d="M60 300 Q300 480 540 300" strokeWidth="0.8" strokeOpacity="0.55" />
            <path d="M120 150 Q300 330 480 150" strokeWidth="0.8" strokeOpacity="0.45" />
            {MEDALLIONS.map((m) => (
                <g key={m.glyph}>
                    <circle cx={m.x} cy={m.y} r="30" strokeWidth="2" fill="rgba(20,13,6,0.8)" />
                    <circle cx={m.x} cy={m.y} r="24" strokeWidth="0.8" strokeOpacity="0.8" />
                    <text x={m.x} y={m.y + 9} textAnchor="middle" fontSize="26" fill={GOLD} stroke="none">
                        {m.glyph}
                    </text>
                </g>
            ))}
        </svg>
    );
}
