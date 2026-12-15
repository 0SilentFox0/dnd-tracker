import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'public/hud/frames';

const THEMES = {
    tavern: {
        bronze: ['#e3c482', '#7d6336', '#c9a560', '#6a532e', '#dcbb76'],
        fill: ['#221a13', '#140f0b'],
        fillOpacity: 0.97,
        hair: '#a88a4e',
        hairOpacity: 0.5,
        outer: '#050403',
        curl: '#1a130d',
        litFill: ['#221608', '#47300f', '#8a5a17'],
        litEdge: ['#ffe9a6', '#d9a441', '#ffd978'],
        litHair: '#ffd978',
        litHairOpacity: 0.32,
    },
    parchment: {
        bronze: ['#a98238', '#6a4d12', '#8f6b1f', '#5a420a', '#a98238'],
        fill: ['#f8f3e8', '#ebe2cf'],
        fillOpacity: 0.97,
        hair: '#7a5a0e',
        hairOpacity: 0.45,
        outer: '#3a2a14',
        curl: '#efe5cf',
        litFill: ['#f7e0a0', '#ecc366', '#d49a2e'],
        litEdge: ['#7a5a0e', '#a47a1c', '#6f5110'],
        litHair: '#fff6d6',
        litHairOpacity: 0.7,
    },
};

const stops = (list) =>
    list
        .map(
            (c, i) =>
                `<stop offset='${i / (list.length - 1)}' stop-color='${c}'/>`
        )
        .join('');

const defs = (t, w, h) =>
    `<defs><linearGradient id='b' gradientUnits='userSpaceOnUse' x1='0' y1='0' x2='${w}' y2='${h}'>${stops(t.bronze)}</linearGradient>` +
    `<linearGradient id='f' x1='0' y1='0' x2='0' y2='1'>${stops(t.fill).replaceAll("stop-color='", `stop-opacity='${t.fillOpacity}' stop-color='`)}</linearGradient>` +
    `<linearGradient id='g' gradientUnits='userSpaceOnUse' x1='0' y1='0' x2='${w}' y2='${h}'>${stops(t.litEdge)}</linearGradient>` +
    `<linearGradient id='a' x1='0' y1='0' x2='0' y2='1'>${stops(t.litFill)}</linearGradient></defs>`;

const svg = (t, w, h, body) =>
    `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${defs(t, w, h)}${body}</svg>\n`;

const cham = (w, h, o, c) =>
    `M${o} ${o + c}L${o + c} ${o}H${w - o - c}L${w - o} ${o + c}V${h - o - c}L${w - o - c} ${h - o}H${o + c}L${o} ${h - o - c}Z`;

const curl = (t, x, y, r, c) =>
    `<ellipse cx='${x}' cy='${y}' rx='${c * 0.8}' ry='2.7' transform='rotate(${r} ${x} ${y})' fill='${t.curl}' stroke='url(#b)' stroke-width='1.1'/>`;

const panel = (t, w, h) => {
    const p = 6.5;

    return (
        `<path d='${cham(w, h, 1.5, 8)}' fill='url(#f)' stroke='${t.outer}' stroke-width='3'/>` +
        `<path d='${cham(w, h, 3, 7)}' fill='none' stroke='url(#b)' stroke-width='1.3'/>` +
        `<path d='${cham(w, h, 7, 5)}' fill='none' stroke='${t.hair}' stroke-opacity='${t.hairOpacity}' stroke-width='1'/>` +
        curl(t, p, p, -45, 7) +
        curl(t, w - p, p, 45, 7) +
        curl(t, p, h - p, 45, 7) +
        curl(t, w - p, h - p, -45, 7)
    );
};

const lit = (t, w, h) =>
    `<path d='${cham(w, h, 1.5, 7)}' fill='url(#a)' stroke='url(#g)' stroke-width='1.8'/>` +
    `<path d='${cham(w, h, 4.5, 5.5)}' fill='none' stroke='${t.litHair}' stroke-opacity='${t.litHairOpacity}' stroke-width='1'/>`;

const next = (t) =>
    panel(t, 160, 50) +
    `<path d='M11 25 23 8.5H137L149 25 137 41.5H23Z' fill='url(#a)' stroke='url(#g)' stroke-width='1.7' stroke-linejoin='round'/>` +
    `<path d='M15.5 25 25 12H135L144.5 25 135 38H25Z' fill='none' stroke='${t.litHair}' stroke-opacity='${t.litHairOpacity - 0.02}' stroke-width='1'/>`;

const dock = (t) =>
    `<path d='M3 52 30 2.5H121V101.5H30Z' fill='url(#f)' stroke='${t.outer}' stroke-width='3'/>` +
    `<path d='M4.5 52 31 4H121M121 100H31L4.5 52' fill='none' stroke='url(#b)' stroke-width='1.3'/>` +
    `<path d='M10 52 33.5 8.5H121M121 95.5H33.5L10 52' fill='none' stroke='${t.hair}' stroke-opacity='${t.hairOpacity}' stroke-width='1'/>` +
    curl(t, 31, 6, -30, 6) +
    curl(t, 31, 98, 30, 6) +
    `<path d='M4.5 47 9 52 4.5 57 0.5 52Z' fill='${t.curl}' stroke='url(#b)' stroke-width='1.1'/>`;

for (const [name, t] of Object.entries(THEMES)) {
    const dir = join(OUT, name);

    mkdirSync(dir, { recursive: true });

    writeFileSync(join(dir, 'panel.svg'), svg(t, 64, 64, panel(t, 64, 64)));
    writeFileSync(join(dir, 'lit.svg'), svg(t, 64, 64, lit(t, 64, 64)));
    writeFileSync(join(dir, 'next.svg'), svg(t, 160, 50, next(t)));
    writeFileSync(join(dir, 'dock.svg'), svg(t, 120, 104, dock(t)));
}
