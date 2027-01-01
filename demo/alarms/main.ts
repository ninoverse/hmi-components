/* One machine's alarm limits, edited in a table: an engineer sets each
   signal's low and high limits, its delay and its priority, switches the
   selected alarms on or off, and sends the limits to the press. The press
   and its readings are simulated in this file. */

import './alarms.css';
import { html, nothing, render } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import '../../src/elements/alert/alert.js';
import '../../src/elements/badge/badge.js';
import '../../src/elements/banner/banner.js';
import '../../src/elements/button/button.js';
import '../../src/elements/card/card.js';
import '../../src/elements/confirm-dialog/confirm-dialog.js';
import '../../src/elements/heading/heading.js';
import '../../src/elements/table/table.js';
import '../../src/elements/text/text.js';
import '../../src/elements/timeline/timeline.js';
import '../../src/elements/timeline-item/timeline-item.js';
import type {
    HmiTable,
    TableCellChangeDetail,
    TableColumn,
    TableRow,
    TableSelectionChangeDetail,
} from '../../src/elements/table/table.js';
import { toast } from '../../src/elements/toast/toast.js';
import { mountShell } from '../shared/shell.js';

mountShell('alarms', '../');

const app = document.getElementById('app') as HTMLElement;

interface Signal extends TableRow {
    tag: string;
    signal: string;
    unit: string;
    now: number;
    low: number;
    high: number;
    delay: number;
    priority: string;
    alarm: 'On' | 'Off';
}

const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

// The limits the press holds: what Discard goes back to.
let saved: Signal[] = [
    {
        tag: 'PT-201',
        signal: 'Main cylinder pressure',
        unit: 'bar',
        now: 142,
        low: 20,
        high: 180,
        delay: 2,
        priority: 'Critical',
        alarm: 'On',
    },
    {
        tag: 'PT-202',
        signal: 'Return line pressure',
        unit: 'bar',
        now: 6,
        low: 2,
        high: 12,
        delay: 5,
        priority: 'Medium',
        alarm: 'On',
    },
    {
        tag: 'TT-210',
        signal: 'Oil temperature',
        unit: '°C',
        now: 52,
        low: 25,
        high: 60,
        delay: 10,
        priority: 'High',
        alarm: 'On',
    },
    {
        tag: 'TT-211',
        signal: 'Motor winding temperature',
        unit: '°C',
        now: 71,
        low: 0,
        high: 95,
        delay: 5,
        priority: 'High',
        alarm: 'On',
    },
    {
        tag: 'LT-220',
        signal: 'Oil tank level',
        unit: '%',
        now: 82,
        low: 30,
        high: 98,
        delay: 30,
        priority: 'Medium',
        alarm: 'On',
    },
    {
        tag: 'FT-230',
        signal: 'Cooling water flow',
        unit: 'l/min',
        now: 38,
        low: 25,
        high: 60,
        delay: 10,
        priority: 'Medium',
        alarm: 'On',
    },
    {
        tag: 'ST-240',
        signal: 'Ram speed',
        unit: 'mm/s',
        now: 0,
        low: 0,
        high: 120,
        delay: 1,
        priority: 'Low',
        alarm: 'Off',
    },
    {
        tag: 'VT-250',
        signal: 'Pump vibration',
        unit: 'mm/s',
        now: 3.1,
        low: 0,
        high: 7.1,
        delay: 15,
        priority: 'Low',
        alarm: 'On',
    },
];

// What the table shows: the saved limits with the engineer's edits.
let draft: Signal[] = saved;
let selected: readonly string[] = [];
let confirmSave = false;

interface LogEntry {
    id: number;
    heading: string;
    time: string;
    datetime: string;
    description: string;
}

let log: LogEntry[] = [];
let logged = 0;

const LIMITS = ['low', 'high', 'delay', 'priority', 'alarm'] as const;
const LABELS: Record<(typeof LIMITS)[number], string> = {
    low: 'low',
    high: 'high',
    delay: 'delay',
    priority: 'priority',
    alarm: 'alarm',
};

// A value and its unit stay on one line.
const NOWRAP = { whiteSpace: 'nowrap' };

const columns: TableColumn[] = [
    { key: 'tag', label: 'Tag', style: { whiteSpace: 'nowrap' } },
    { key: 'signal', label: 'Signal', rowHeader: true },
    {
        key: 'now',
        label: 'Now',
        align: 'end',
        kind: 'badge',
        format: '{value} {unit}',
        style: NOWRAP,
        badgeVariant: (value, row) =>
            outside(row as Signal, value as number) ? 'danger' : 'default',
    },
    {
        key: 'low',
        label: 'Low',
        align: 'end',
        format: '{value} {unit}',
        style: NOWRAP,
        editable: true,
        editor: 'number',
        required: true,
        validate: (value, row) =>
            (value as number) >= (row.high as number)
                ? `Keep it under the high limit, ${row.high} ${row.unit}`
                : null,
    },
    {
        key: 'high',
        label: 'High',
        align: 'end',
        format: '{value} {unit}',
        style: NOWRAP,
        editable: true,
        editor: 'number',
        required: true,
        validate: (value, row) =>
            (value as number) <= (row.low as number)
                ? `Keep it over the low limit, ${row.low} ${row.unit}`
                : null,
    },
    {
        key: 'delay',
        label: 'Delay',
        align: 'end',
        format: '{value} s',
        style: NOWRAP,
        editable: true,
        editor: 'number',
        required: true,
        min: 0,
        max: 60,
        step: 0.5,
    },
    {
        key: 'priority',
        label: 'Priority',
        editable: true,
        editor: 'text',
        required: true,
        validate: (value) =>
            PRIORITIES.includes(String(value))
                ? null
                : 'Low, Medium, High or Critical',
    },
    {
        key: 'alarm',
        label: 'Alarm',
        kind: 'badge',
        badgeDot: true,
        badgeVariant: { On: 'success', Off: 'default' },
    },
];

const outside = (row: Signal, value = row.now) =>
    row.alarm === 'On' && (value < row.low || value > row.high);

const byTag = (rows: Signal[]) => new Map(rows.map((row) => [row.tag, row]));

/** Each limit that differs from what the press holds, as `TAG low 20 → 25`. */
function pending(): { tag: string; text: string }[] {
    const held = byTag(saved);
    return draft.flatMap((row) => {
        const before = held.get(row.tag);
        if (!before) return [];
        return LIMITS.filter((key) => before[key] !== row[key]).map((key) => ({
            tag: row.tag,
            text: `${row.tag} ${LABELS[key]} ${before[key]} → ${row[key]}`,
        }));
    });
}

const clock = () =>
    new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
    });

const table = () => app.querySelector<HmiTable>('hmi-table');

function onCellChange(event: CustomEvent<TableCellChangeDetail>): void {
    draft = (event.currentTarget as HmiTable).rows as Signal[];
    update();
}

function onSelectionChange(
    event: CustomEvent<TableSelectionChangeDetail>,
): void {
    selected = event.detail.selected;
    update();
}

function setAlarm(state: Signal['alarm']): void {
    const picked = new Set(selected);
    draft = draft.map((row) =>
        picked.has(row.tag) ? { ...row, alarm: state } : row,
    );
    toast.info(
        `Alarms ${state === 'On' ? 'on' : 'off'}`,
        `${picked.size} signal${picked.size === 1 ? '' : 's'}, until you send or discard.`,
    );
    selected = [];
    update();
}

function resetSelected(): void {
    const picked = new Set(selected);
    const held = byTag(saved);
    draft = draft.map((row) =>
        picked.has(row.tag)
            ? { ...(held.get(row.tag) as Signal), now: row.now }
            : row,
    );
    selected = [];
    update();
}

function discard(): void {
    const now = byTag(draft);
    draft = saved.map((row) => ({
        ...row,
        now: now.get(row.tag)?.now ?? row.now,
    }));
    table()?.clearChanges();
    toast.info('Edits discarded', 'The table shows the limits Press 2 holds.');
    update();
}

function send(): void {
    confirmSave = false;
    const changes = pending();
    saved = draft;
    table()?.clearChanges();
    log = [
        {
            id: logged++,
            heading: `Sent ${changes.length} change${changes.length === 1 ? '' : 's'}`,
            time: clock(),
            datetime: new Date().toISOString(),
            description: changes.map((change) => change.text).join(', '),
        },
        ...log,
    ].slice(0, 5);
    toast.success('Limits sent', 'Press 2 applies them from its next cycle.');
    update();
}

const view = () => {
    const changes = pending();
    const alarms = draft.filter((row) => outside(row));
    const off = draft.filter((row) => row.alarm === 'Off');
    return html`
        <div class="demo-page-head">
            <div>
                <div class="alm-title">
                    <hmi-heading level="1" size="xlarge">Press 2 · Alarm limits</hmi-heading>
                    <hmi-badge variant=${changes.length > 0 ? 'warning' : 'success'} dot
                        >${changes.length > 0 ? `${changes.length} unsent` : 'In step with the press'}</hmi-badge
                    >
                </div>
                <hmi-text tone="muted">Line 3, station Press · maintenance engineer L. Conti</hmi-text>
            </div>
        </div>

        <hmi-banner variant="info">
            <span slot="title">Edits stay here until you send them</span>
            Double-click a limit, tap it twice on a phone, or move to it and press Enter, to change it. A low limit must stay under its high
            one. Select rows to switch their alarms on or off together.
        </hmi-banner>

        <section class="alm-grid">
            <hmi-card>
                <hmi-heading slot="header" level="2" size="small">Signals</hmi-heading>
                <hmi-table
                    column-lines
                    editable
                    selectable
                    row-key="tag"
                    label="Alarm limits of Press 2"
                    selection-label="{count} of {total} signals selected"
                    .columns=${columns}
                    .rows=${draft}
                    .selected=${selected}
                    @hmi-cell-change=${onCellChange}
                    @hmi-selection-change=${onSelectionChange}
                >
                    <div slot="bulk-actions" class="alm-bulk">
                        <hmi-button size="small" variant="secondary" @click=${() => setAlarm('On')}>Alarm on</hmi-button>
                        <hmi-button size="small" variant="secondary" @click=${() => setAlarm('Off')}>Alarm off</hmi-button>
                        <hmi-button size="small" variant="ghost" @click=${resetSelected}>Undo edits</hmi-button>
                    </div>
                </hmi-table>
                <div class="alm-actions">
                    <hmi-text size="small" tone="muted"
                        >${changes.length > 0 ? `${changes.length} change${changes.length === 1 ? '' : 's'} not yet on the press.` : 'Every limit matches the press.'}</hmi-text
                    >
                    <hmi-button variant="ghost" ?disabled=${changes.length === 0} @click=${discard}>Discard</hmi-button>
                    <hmi-button
                        variant="primary"
                        ?disabled=${changes.length === 0}
                        @click=${() => {
                            confirmSave = true;
                            update();
                        }}
                        >Send to Press 2</hmi-button
                    >
                </div>
            </hmi-card>

            <div class="alm-side">
                <hmi-card>
                    <hmi-heading slot="header" level="2" size="small">Live check</hmi-heading>
                    <div class="alm-checks">
                        ${
                            alarms.length > 0
                                ? alarms.map(
                                      (row) =>
                                          html`<hmi-alert variant="danger"
                                              ><span slot="title">${row.tag} out of limits</span>${row.signal} reads
                                              ${row.now} ${row.unit}, outside ${row.low} to ${row.high}.</hmi-alert
                                          >`,
                                  )
                                : html`<hmi-alert variant="success">Every signal reads inside its limits.</hmi-alert>`
                        }
                        ${
                            off.length > 0
                                ? html`<hmi-alert variant="warning"
                                      ><span slot="title">${off.length} alarm${off.length === 1 ? '' : 's'} off</span
                                      >${off.map((row) => row.tag).join(', ')} won't raise an alarm.</hmi-alert
                                  >`
                                : nothing
                        }
                    </div>
                </hmi-card>

                <hmi-card>
                    <hmi-heading slot="header" level="2" size="small">Sent to the press</hmi-heading>
                    ${
                        log.length > 0
                            ? html`<hmi-timeline>
                                  ${repeat(
                                      log,
                                      (entry) => entry.id,
                                      (entry) =>
                                          html`<hmi-timeline-item
                                              heading=${entry.heading}
                                              time=${entry.time}
                                              datetime=${entry.datetime}
                                              variant="success"
                                              >${entry.description}</hmi-timeline-item
                                          >`,
                                  )}
                              </hmi-timeline>`
                            : html`<hmi-text tone="muted">Nothing sent yet in this session.</hmi-text>`
                    }
                </hmi-card>
            </div>
        </section>

        <hmi-confirm-dialog
            ?open=${confirmSave}
            heading="Send ${changes.length} change${changes.length === 1 ? '' : 's'} to Press 2?"
            description=${changes.map((change) => change.text).join(', ')}
            confirm-label="Send"
            @hmi-confirm=${send}
            @hmi-cancel=${() => {
                confirmSave = false;
                update();
            }}
        ></hmi-confirm-dialog>
    `;
};

function update(): void {
    render(view(), app);
}

// The press, every 2 s: each reading drifts around where it sits.
const drift = (row: Signal) => {
    const span = Math.max(1, row.high - row.low);
    const step = span * 0.02 * (Math.random() - 0.5);
    const decimals = row.unit === 'mm/s' && row.tag === 'VT-250' ? 1 : 0;
    const factor = 10 ** decimals;
    return Math.round((row.now + step) * factor) / factor;
};

window.setInterval(() => {
    const now = new Map(draft.map((row) => [row.tag, drift(row)]));
    draft = draft.map((row) => ({ ...row, now: now.get(row.tag) ?? row.now }));
    saved = saved.map((row) => ({ ...row, now: now.get(row.tag) ?? row.now }));
    update();
}, 2000);

update();
