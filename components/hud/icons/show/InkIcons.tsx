import type { GameIconProps } from '../battle/game/types';
import { PaletteSvg as Svg } from '../PaletteSvg';

function Bars({ className, width }: GameIconProps & { width: number }) {
    return (
        <Svg className={className}>
            <path d="M4 7h16M4 12h16M4 17h16" strokeWidth={width} />
        </Svg>
    );
}

export const InkWidthSIcon = ({ className }: GameIconProps) => (
    <Bars className={className} width={1} />
);

export const InkWidthMIcon = ({ className }: GameIconProps) => (
    <Bars className={className} width={2.2} />
);

export const InkWidthLIcon = ({ className }: GameIconProps) => (
    <Bars className={className} width={3.6} />
);
