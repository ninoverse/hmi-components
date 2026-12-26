/* The component ideas: one module for the index and every group page. Each
   page's mockups are static markup in its index.html; this module mounts the
   shell, registers the elements the mockups are drawn with, and places what
   the markup can't: the overlays measured against the layout, and the
   generated grids, waves and QR modules. */

import './ideas.css';
import '../../src/elements/avatar/avatar.js';
import '../../src/elements/badge/badge.js';
import '../../src/elements/button/button.js';
import '../../src/elements/card/card.js';
import '../../src/elements/checkbox/checkbox.js';
import '../../src/elements/chip/chip.js';
import '../../src/elements/code/code.js';
import '../../src/elements/heading/heading.js';
import '../../src/elements/input/input.js';
import '../../src/elements/kbd/kbd.js';
import '../../src/elements/link/link.js';
import '../../src/elements/switch/switch.js';
import '../../src/elements/text/text.js';
import { subscribe } from '../../src/elements/shared/theme.js';
import { mountShell } from '../shared/shell.js';

mountShell('ideas', document.body.dataset.root ?? '../');

const byId = <T extends Element = HTMLElement>(id: string) =>
    document.getElementById(id) as T | null;

/**
 * A rectangle relative to `frame`, in the frame's own CSS pixels: on a narrow
 * screen the drawing is zoomed, and the client rectangles are zoomed with it.
 */
function relative(element: Element, frame: HTMLElement) {
    const box = element.getBoundingClientRect();
    const origin = frame.getBoundingClientRect();
    const scale = origin.width / frame.offsetWidth || 1;
    return {
        left: (box.left - origin.left) / scale,
        top: (box.top - origin.top) / scale,
        right: (box.right - origin.left) / scale,
        bottom: (box.bottom - origin.top) / scale,
        width: box.width / scale,
        height: box.height / scale,
    };
}

function place(element: HTMLElement | null, box: Record<string, number>) {
    if (!element) return;
    for (const [key, value] of Object.entries(box)) {
        element.style.setProperty(key, `${value}px`);
    }
}

/** A seeded generator, so each mockup draws the same "random" data. */
function seeded(seed: number) {
    let state = seed;
    return () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
    };
}

/** The guided tour: a spotlight on its target and the coach mark below it. */
function tour() {
    const frame = byId('tour2');
    const target = byId('t-alarms');
    const coach = byId('t-coach');
    if (!frame || !target || !coach) return;
    const box = relative(target, frame);
    place(byId('t-spot'), {
        left: box.left - 4,
        top: box.top - 4,
        width: box.width + 8,
        height: box.height + 8,
    });
    const left = box.left - 140;
    place(coach, { left, top: box.bottom + 18 });
    const arrow = left + 300 - (box.left + box.width / 2) - 8;
    coach.style.setProperty('--arrow-right', `${Math.max(20, arrow)}px`);
}

/** The Gantt chart: dependency arrows between bars, and the today line. */
function gantt() {
    const chart = document.querySelector<HTMLElement>('.gantt2');
    const svg = chart?.querySelector('.deps');
    const milestone = chart?.querySelector('.ms');
    const lane = chart?.querySelector('.grp.axis .lane');
    if (!chart || !svg || !milestone || !lane) return;
    svg.setAttribute(
        'viewBox',
        `0 0 ${chart.offsetWidth} ${chart.offsetHeight}`,
    );
    const [first, second, third] = chart.querySelectorAll('.b2:not(.sum)');
    const link = (from: Element, to: Element) => {
        const a = relative(from, chart);
        const b = relative(to, chart);
        const y1 = a.top + a.height / 2;
        const y2 = b.top + b.height / 2;
        return `<path d="M${a.right} ${y1} H${a.right + 6} V${y2} H${b.left - 6}" fill="none" stroke="var(--on-surface-variant)" stroke-width="1.5"/><path d="M${b.left - 7} ${y2 - 4} L${b.left} ${y2} L${b.left - 7} ${y2 + 4}z" fill="var(--on-surface-variant)"/>`;
    };
    if (first && second && third) {
        svg.innerHTML =
            link(first, second) + link(second, third) + link(third, milestone);
    }
    const axis = relative(lane, chart);
    place(byId('today2'), {
        left: axis.left + axis.width * (2.45 / 7),
        top: 42,
    });
}

/** A QR code's look: three finder patterns and seeded modules. */
function qr() {
    const canvas = byId<HTMLCanvasElement>('qr');
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const count = 29;
    const size = canvas.width / count;
    const random = seeded(7);
    context.fillStyle = '#111';
    for (let y = 0; y < count; y++) {
        for (let x = 0; x < count; x++) {
            const finder =
                (x < 8 && y < 8) ||
                (x > count - 9 && y < 8) ||
                (x < 8 && y > count - 9);
            if (!finder && random() > 0.52) {
                context.fillRect(x * size, y * size, size + 0.3, size + 0.3);
            }
        }
    }
    const finder = (x: number, y: number) => {
        context.fillRect(x * size, y * size, 7 * size, 7 * size);
        context.clearRect((x + 1) * size, (y + 1) * size, 5 * size, 5 * size);
        context.fillRect((x + 2) * size, (y + 2) * size, 3 * size, 3 * size);
    };
    finder(0, 0);
    finder(count - 7, 0);
    finder(0, count - 7);
}

/** The media player's waveform, the first part already played. */
function wave() {
    const element = byId('wave');
    if (!element) return;
    const random = seeded(3);
    for (let index = 0; index < 60; index++) {
        const bar = document.createElement('i');
        if (index < 22) bar.className = 'p';
        bar.style.height = `${20 + random() * 80}%`;
        element.append(bar);
    }
}

function cell(className: string, text = '') {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    return span;
}

/** The slot grid twice: rooms booked by the half hour, and a shift rota. */
function slotGrids() {
    const rooms = byId('sgA');
    if (rooms) {
        rooms.append(cell(''));
        for (let index = 0; index < 16; index++) {
            const hour = index % 2 === 0 ? String(8 + index / 2) : '';
            rooms.append(cell('ch', hour.padStart(hour ? 2 : 0, '0')));
        }
        const bookings: Record<string, [number, number, string][]> = {
            'Room A': [
                [2, 6, 'Stand-up'],
                [10, 13, 'Review'],
            ],
            'Room B': [[0, 3, 'Training']],
            Lab: [[5, 7, 'Test']],
            Hall: [],
        };
        for (const [room, booked] of Object.entries(bookings)) {
            rooms.append(cell('rh', room));
            let index = 0;
            while (index < 16) {
                const booking = booked.find(([start]) => start === index);
                if (booking) {
                    const [start, end, label] = booking;
                    const span = cell('c b', label);
                    span.style.gridColumn = `span ${end - start}`;
                    rooms.append(span);
                    index = end;
                    continue;
                }
                let state = '';
                if (room === 'Room B' && index >= 7 && index < 10)
                    state = 'mine';
                if (room === 'Hall' && index >= 12) state = 'x';
                rooms.append(cell(`c ${state}`));
                index++;
            }
        }
    }
    const rota = byId('sgB');
    if (rota) {
        rota.append(cell(''));
        for (const day of [
            'Mon 28',
            'Tue 29',
            'Wed 30',
            'Thu 31',
            'Fri 1',
            'Sat 2',
            'Sun 3',
        ]) {
            rota.append(cell('ch', day));
        }
        const shifts: Record<string, string> = {
            Anna: 'EELLOON',
            Marco: 'LLONNEO',
            Sara: 'NNOEELL',
            Luca: 'OOEELLN',
        };
        const names: Record<string, string> = {
            E: 'Early',
            L: 'Late',
            N: 'Night',
            O: 'Off',
        };
        for (const [person, week] of Object.entries(shifts)) {
            rota.append(cell('rh', person));
            for (const shift of week)
                rota.append(cell(`c ${shift}`, names[shift]));
        }
        // Marco's early shift straight after a night breaks the rest rule.
        rota.querySelectorAll('.c')[12]?.classList.add('warn');
    }
}

/** The inspector's highlight and its tooltip, on the first button. */
function inspector() {
    const frame = document.querySelector<HTMLElement>('.insp-wrap');
    const button = byId('ib');
    if (!frame || !button) return;
    const box = relative(button, frame);
    place(byId('ihl'), {
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
    });
    place(byId('itip'), { left: box.left, top: box.bottom + 10 });
}

/** The redlines and pins over the reviewed card. */
function annotations() {
    const frame = document.querySelector<HTMLElement>('.ann-wrap');
    const card = byId('acard');
    const row = byId('arow');
    const stop = byId('astop');
    if (!frame || !card || !row || !stop) return;
    const c = relative(card, frame);
    const r = relative(row, frame);
    const s = relative(stop, frame);
    place(byId('rl1'), {
        left: c.left + 180,
        top: c.bottom,
        height: r.top - c.bottom,
    });
    place(byId('rt1'), {
        left: c.left + 186,
        top: c.bottom + (r.top - c.bottom) / 2 - 8,
    });
    place(byId('rl2'), { left: c.right + 8, top: c.top, height: c.height });
    place(byId('rt2'), { left: c.right + 12, top: c.top + c.height / 2 - 8 });
    const height = byId('rt2');
    if (height) height.textContent = `${Math.round(c.height)}px`;
    place(byId('pn1'), { left: s.right - 8, top: s.top - 16 });
    place(byId('pn2'), { left: c.right - 18, top: c.top - 12 });
}

/** An sRGB colour's channels, from any CSS colour the canvas can parse. */
function channels(colour: string): number[] {
    const context = document.createElement('canvas').getContext('2d');
    if (!context) return [0, 0, 0];
    context.fillStyle = colour;
    const parsed = String(context.fillStyle);
    if (parsed.startsWith('#')) {
        return [1, 3, 5].map((index) =>
            Number.parseInt(parsed.slice(index, index + 2), 16),
        );
    }
    return (parsed.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
}

function luminance(colour: string) {
    const [r = 0, g = 0, b = 0] = channels(colour).map((value) => {
        const unit = value / 255;
        return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The token table: each token's live value, and each pair's contrast. */
function tokens() {
    const table = document.querySelector('.tt');
    if (!table) return;
    const style = getComputedStyle(document.documentElement);
    const value = (name: string) => style.getPropertyValue(name).trim();
    for (const cellElement of table.querySelectorAll<HTMLElement>('.tv')) {
        const code = document.createElement('code');
        code.textContent = value(cellElement.dataset.v ?? '');
        cellElement.replaceChildren(code);
    }
    for (const row of table.querySelectorAll('tbody tr')) {
        const badge = row.querySelector('hmi-badge');
        const cells = (row as HTMLTableRowElement).cells;
        const token = cells[1]?.textContent?.trim() ?? '';
        const pair = cells[3]?.textContent?.trim() ?? '';
        if (!badge || !pair.startsWith('--')) continue;
        const a = luminance(value(token));
        const b = luminance(value(pair));
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        badge.textContent = `${ratio.toFixed(1)} ${ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'low'}`;
        badge.setAttribute('variant', ratio >= 4.5 ? 'success' : 'danger');
    }
}

/**
 * The width, in --hmi-base, of the drawing in each mockup's card: 70 bases,
 * less the card's padding and border in the default structure.
 */
const DRAWN_WIDTH = 64.75;

/**
 * Scales each mockup's drawing down to fit a card narrower than the one it
 * was drawn for, so a phone shows the whole drawing; its heading and
 * description wrap at full size instead.
 */
function fitDrawings() {
    const base =
        Number.parseFloat(
            getComputedStyle(document.documentElement).getPropertyValue(
                '--hmi-base',
            ),
        ) || 8;
    for (const section of document.querySelectorAll<HTMLElement>('.idea')) {
        const head = section.querySelector<HTMLElement>('.head');
        if (!head) continue;
        const zoom = Math.min(1, head.clientWidth / (DRAWN_WIDTH * base));
        section.style.setProperty('--idea-zoom', String(zoom));
    }
}

wave();
qr();
slotGrids();

/* The overlays measure the layout, so they wait for the elements to render
   and the fonts to load, and follow it when it changes. */
const measure = () => {
    fitDrawings();
    tour();
    gantt();
    inspector();
    annotations();
    tokens();
};
document.fonts.ready.then(() => requestAnimationFrame(measure));
window.addEventListener('resize', () => requestAnimationFrame(measure));
subscribe(() => requestAnimationFrame(measure));
