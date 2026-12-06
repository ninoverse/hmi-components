import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import './file-upload.js';
import type {
    FileUploadChangeDetail,
    FileUploadRejectDetail,
    HmiFileUpload,
} from './file-upload.js';
import { FileUpload } from './file-upload.react.js';

async function mount(template: ReturnType<typeof html>): Promise<HTMLElement> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    for (const el of host.querySelectorAll<HmiFileUpload>('hmi-file-upload')) {
        await el.updateComplete;
    }
    return host;
}

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiFileUpload> {
    const host = await mount(template);
    return host.querySelector('hmi-file-upload') as HmiFileUpload;
}

const part = (el: HmiFileUpload, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const parts = (el: HmiFileUpload, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>(`[part~="${name}"]`) ?? [],
    );
const picker = (el: HmiFileUpload) =>
    el.shadowRoot?.querySelector('input') as HTMLInputElement;
/** The zone's button, the field's control. */
const zone = (el: HmiFileUpload) => part(el, 'control') as HTMLButtonElement;
/** The zone around the button, which draws the edge. */
const box = (el: HmiFileUpload) => part(el, 'zone');
const status = (el: HmiFileUpload) =>
    el.shadowRoot?.querySelector('[role="status"]')?.textContent?.trim();
const focused = (el: HmiFileUpload) => el.shadowRoot?.activeElement;

const file = (name: string, type = 'text/plain', size = 1) =>
    new File(['x'.repeat(size)], name, { type, lastModified: 1 });

async function pick(el: HmiFileUpload, ...files: File[]) {
    const data = new DataTransfer();
    for (const f of files) data.items.add(f);
    picker(el).files = data.files;
    picker(el).dispatchEvent(new Event('change'));
    await el.updateComplete;
}

/** A drag event as the browser sends it: carrying files, or the text given. */
function drag(type: string, files: File[], text?: string) {
    const data = new DataTransfer();
    for (const f of files) data.items.add(f);
    if (text) data.setData('text/plain', text);
    return new DragEvent(type, {
        dataTransfer: data,
        bubbles: true,
        cancelable: true,
        composed: true,
    });
}

async function drop(
    el: HmiFileUpload,
    target: HTMLElement,
    ...files: File[]
): Promise<DragEvent> {
    const event = drag('drop', files);
    target.dispatchEvent(event);
    await el.updateComplete;
    return event;
}

const names = (el: HmiFileUpload) => el.files.map((f) => f.name);

/** The names Chromium computes for the nodes of `role`. */
async function axNames(role: string): Promise<string[]> {
    /* The tests run in a frame of the runner's page. */
    const { frameTree } = (await cdp().send('Page.getFrameTree')) as {
        frameTree: { childFrames: { frame: { id: string } }[] };
    };
    const [frame] = frameTree.childFrames;
    const { nodes } = (await cdp().send(
        'Accessibility.getFullAXTree',
        frame ? { frameId: frame.frame.id } : {},
    )) as { nodes: { role?: { value: string }; name?: { value: string } }[] };
    return nodes
        .filter((node) => node.role?.value === role)
        .map((node) => node.name?.value ?? '');
}

async function withMedia(
    features: { name: string; value: string }[],
    check: () => void | Promise<void>,
) {
    const session = cdp();
    await session.send('Emulation.setEmulatedMedia', { features });
    try {
        await check();
    } finally {
        await session.send('Emulation.setEmulatedMedia', { features: [] });
    }
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-file-upload', () => {
    it('registers', () => {
        expect(customElements.get('hmi-file-upload')).toBeDefined();
    });

    it('has defaults and an empty list', async () => {
        const el = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        expect(el.files).toEqual([]);
        expect(el.multiple).toBe(false);
        expect(el.removeLabel).toBe('Remove {name}');
        expect(el.addedLabel).toBe('{files} added');
        expect(el.removedLabel).toBe('{name} removed');
        expect(el.typeRejectedLabel).toBe(
            'Not an accepted file type: {files}.',
        );
        expect(el.countRejectedLabel).toBe(
            'Only one file can be added. Left out: {files}.',
        );
        expect(part(el, 'list')).toBeNull();
        expect(part(el, 'hint')).toBeNull();
        expect(part(el, 'label')).toBeNull();
    });

    /* FU1, FU14 */
    it('prompts inside the zone, for one file or several', async () => {
        const one = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        expect(zone(one).contains(part(one, 'prompt'))).toBe(true);
        expect(part(one, 'prompt').textContent).toBe(
            'Choose a file or drop it here',
        );
        const many = await fixture(
            html`<hmi-file-upload multiple></hmi-file-upload>`,
        );
        expect(part(many, 'prompt').textContent).toBe(
            'Choose files or drop them here',
        );
        const own = await fixture(
            html`<hmi-file-upload multiple prompt="Drop scans"></hmi-file-upload>`,
        );
        expect(part(own, 'prompt').textContent).toBe('Drop scans');
    });

    /* FU1 */
    it('shows the label above the zone, and the hint inside it as a description', async () => {
        const el = await fixture(
            html`<hmi-file-upload label="Resume" hint="PDF only" required></hmi-file-upload>`,
        );
        const label = part(el, 'label');
        const hint = part(el, 'hint');
        expect(zone(el).contains(label)).toBe(false);
        expect(label.textContent).toContain('Resume');
        expect(label.querySelector('.required')).not.toBeNull();
        expect(
            label.getBoundingClientRect().bottom <=
                box(el).getBoundingClientRect().top,
        ).toBe(true);
        expect(box(el).contains(hint)).toBe(true);
        expect(zone(el).contains(hint)).toBe(false);
        expect(hint.textContent).toBe('PDF only');
        /* A click on the hint, or anywhere on the zone, reaches the button. */
        const at = hint.getBoundingClientRect();
        expect(
            el.shadowRoot?.elementFromPoint(
                at.left + at.width / 2,
                at.top + at.height / 2,
            ),
        ).toBe(zone(el));
        expect(zone(el).ariaDescribedByElements).toEqual([hint]);
    });

    /* FU1 */
    it('keeps the hint in the zone and shows the error below it', async () => {
        const el = await fixture(
            html`<hmi-file-upload label="Resume" hint="PDF only" error="Too big"></hmi-file-upload>`,
        );
        const error = part(el, 'error');
        expect(box(el).contains(part(el, 'hint'))).toBe(true);
        expect(
            error.getBoundingClientRect().top >=
                box(el).getBoundingClientRect().bottom,
        ).toBe(true);
        expect(zone(el).ariaDescribedByElements).toEqual([
            part(el, 'hint'),
            error,
        ]);
    });

    it('opens the picker when the zone is clicked', async () => {
        const el = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        let clicked = 0;
        picker(el).addEventListener('click', (e) => {
            e.preventDefault();
            clicked++;
        });
        zone(el).click();
        expect(clicked).toBe(1);
    });

    /* The picker is for no one: the zone is the control, so the input takes
       no box and is left out of the accessibility tree. */
    it('keeps the picker out of the layout', async () => {
        const el = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        expect(picker(el).hidden).toBe(true);
        expect(getComputedStyle(picker(el)).display).toBe('none');
    });

    /* FU1, FU2 */
    it('names the zone as a native field is named, then by its prompt', async () => {
        await mount(html`
            <hmi-file-upload label="Resume"></hmi-file-upload>
            <hmi-file-upload aria-label="Attachments" multiple></hmi-file-upload>
            <label for="fu-for">Photo</label><hmi-file-upload id="fu-for"></hmi-file-upload>
            <label>Scan <hmi-file-upload hint="PDF only"></hmi-file-upload></label>
            <span id="fu-ext">Invoice</span><hmi-file-upload aria-labelledby="fu-ext"></hmi-file-upload>
            <hmi-file-upload hint="Not a name"></hmi-file-upload>
        `);
        /* The tree lists them in no set order. */
        expect((await axNames('button')).sort()).toEqual(
            [
                'Resume Choose a file or drop it here',
                'Attachments Choose files or drop them here',
                'Photo Choose a file or drop it here',
                'Scan Choose a file or drop it here',
                'Invoice',
                'Choose a file or drop it here',
            ].sort(),
        );
    });

    /* FU2 */
    it('follows a changed aria-label, and takes the host aria-describedby after the hint', async () => {
        const host = await mount(
            html`<hmi-file-upload aria-label="Old" hint="PDF only" aria-describedby="fu-d"></hmi-file-upload><span id="fu-d">Up to 10 MB</span>`,
        );
        const el = host.querySelector('hmi-file-upload') as HmiFileUpload;
        el.setAttribute('aria-label', 'New');
        /* The host's attributes are watched by a mutation observer. */
        await new Promise((resolve) => setTimeout(resolve));
        await el.updateComplete;
        expect(zone(el).getAttribute('aria-label')).toBe(
            'New Choose a file or drop it here',
        );
        expect(zone(el).ariaDescribedByElements).toEqual([
            part(el, 'hint'),
            host.querySelector('#fu-d'),
        ]);
    });

    it('forwards accept and multiple to the picker', async () => {
        const el = await fixture(
            html`<hmi-file-upload accept="image/*" multiple></hmi-file-upload>`,
        );
        expect(picker(el).accept).toBe('image/*');
        expect(picker(el).multiple).toBe(true);
    });

    it('lists a picked file, fires hmi-change with descriptors, and resets the picker', async () => {
        const el = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        const seen: FileUploadChangeDetail[] = [];
        el.addEventListener('hmi-change', (e) =>
            seen.push((e as CustomEvent<FileUploadChangeDetail>).detail),
        );
        await pick(el, file('a.png', 'image/png', 2048));
        expect(seen).toEqual([
            { value: [{ name: 'a.png', size: 2048, type: 'image/png' }] },
        ]);
        expect(names(el)).toEqual(['a.png']);
        expect(el.files[0]).toBeInstanceOf(File);
        expect(parts(el, 'item')).toHaveLength(1);
        expect(part(el, 'file-name').textContent).toBe('a.png');
        expect(picker(el).value).toBe('');
    });

    /* FU8 */
    it('writes sizes in the page language, in decimal units', async () => {
        const host = await mount(html`
            <div lang="en"><hmi-file-upload multiple></hmi-file-upload></div>
            <div lang="it"><hmi-file-upload multiple></hmi-file-upload></div>
        `);
        const [en, it] = Array.from(
            host.querySelectorAll<HmiFileUpload>('hmi-file-upload'),
        ) as [HmiFileUpload, HmiFileUpload];
        const sizes = [1, 500, 2000, 1_500_000];
        await pick(en, ...sizes.map((s) => file(`${s}`, 'text/plain', s)));
        await pick(it, file('x', 'text/plain', 1_500_000));
        expect(parts(en, 'size').map((s) => s.textContent)).toEqual([
            '1 byte',
            '500 bytes',
            '2 kB',
            '1.5 MB',
        ]);
        expect(part(it, 'size').textContent).toBe('1,5 MB');
    });

    /* FU8 */
    it('keeps a size in its own order on a right-to-left page', async () => {
        const el = await fixture(
            html`<div dir="rtl" lang="en"><hmi-file-upload></hmi-file-upload></div>`,
        );
        await pick(el, file('a', 'text/plain', 2000));
        const text = [...part(el, 'size').childNodes].find(
            (node) => node instanceof Text && node.length > 0,
        ) as Text;
        const at = (i: number) => {
            const range = document.createRange();
            range.setStart(text, i);
            range.setEnd(text, i + 1);
            return range.getBoundingClientRect().left;
        };
        /* "2 kB", not "kB 2": the number stays left of its unit. */
        expect(at(0)).toBeLessThan(at(text.length - 1));
    });

    it('replaces the selection without multiple', async () => {
        const el = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        await pick(el, file('a'));
        await pick(el, file('c'));
        expect(names(el)).toEqual(['c']);
    });

    it('merges with multiple, skipping duplicates', async () => {
        const el = await fixture(
            html`<hmi-file-upload multiple></hmi-file-upload>`,
        );
        await pick(el, file('a'), file('b'));
        await pick(el, file('b'), file('c'));
        expect(names(el)).toEqual(['a', 'b', 'c']);
    });

    it('removes a file with its button, which is named after it', async () => {
        const el = await fixture(
            html`<hmi-file-upload multiple></hmi-file-upload>`,
        );
        await pick(el, file('a'), file('b'));
        const seen: string[][] = [];
        el.addEventListener('hmi-change', (e) =>
            seen.push(
                (e as CustomEvent<FileUploadChangeDetail>).detail.value.map(
                    (f) => f.name,
                ),
            ),
        );
        const remove = parts(el, 'remove');
        expect(remove[0]?.getAttribute('aria-label')).toBe('Remove a');
        remove[0]?.click();
        await el.updateComplete;
        expect(names(el)).toEqual(['b']);
        expect(seen).toEqual([['b']]);
    });

    it('takes remove-label for the remove buttons', async () => {
        const el = await fixture(
            html`<hmi-file-upload remove-label="Quitar {name}"></hmi-file-upload>`,
        );
        await pick(el, file('a'));
        expect(part(el, 'remove').getAttribute('aria-label')).toBe('Quitar a');
    });

    /* FU4 */
    it('keeps focus in the list after a removal, then gives it to the zone', async () => {
        const el = await fixture(
            html`<hmi-file-upload multiple></hmi-file-upload>`,
        );
        await pick(el, file('a'), file('b'), file('c'));
        parts(el, 'remove')[1]?.focus();
        await userEvent.keyboard('{Enter}');
        await el.updateComplete;
        expect(names(el)).toEqual(['a', 'c']);
        expect(focused(el)?.getAttribute('aria-label')).toBe('Remove c');
        await userEvent.keyboard('{Enter}');
        await el.updateComplete;
        expect(focused(el)?.getAttribute('aria-label')).toBe('Remove a');
        await userEvent.keyboard('{Enter}');
        await el.updateComplete;
        expect(el.files).toEqual([]);
        expect(focused(el)).toBe(zone(el));
    });

    /* FU5 */
    it('tells a screen reader what was added and removed', async () => {
        const el = await fixture(
            html`<hmi-file-upload multiple removed-label="{name} tolto"></hmi-file-upload>`,
        );
        expect(status(el)).toBe('');
        await pick(el, file('a.pdf'), file('b.pdf'));
        expect(status(el)).toBe('a.pdf and b.pdf added');
        parts(el, 'remove')[0]?.click();
        await el.updateComplete;
        expect(status(el)).toBe('a.pdf tolto');
    });

    it('adds dropped files, and marks the field while a drag is over it', async () => {
        const el = await fixture(
            html`<hmi-file-upload multiple></hmi-file-upload>`,
        );
        const base = part(el, 'base');
        zone(el).dispatchEvent(drag('dragenter', [file('a')]));
        await el.updateComplete;
        expect(base.classList.contains('drag-over')).toBe(true);
        const event = await drop(el, zone(el), file('a'), file('b'));
        expect(event.defaultPrevented).toBe(true);
        expect(base.classList.contains('drag-over')).toBe(false);
        expect(names(el)).toEqual(['a', 'b']);
    });

    it('keeps the drag mark while the drag moves onto a child of the field', async () => {
        const el = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        zone(el).dispatchEvent(drag('dragenter', [file('a')]));
        await el.updateComplete;
        zone(el).dispatchEvent(
            new DragEvent('dragleave', {
                bubbles: true,
                cancelable: true,
                relatedTarget: part(el, 'prompt'),
            }),
        );
        await el.updateComplete;
        expect(part(el, 'base').classList.contains('drag-over')).toBe(true);
        zone(el).dispatchEvent(
            new DragEvent('dragleave', { bubbles: true, cancelable: true }),
        );
        await el.updateComplete;
        expect(part(el, 'base').classList.contains('drag-over')).toBe(false);
    });

    /* FU7 */
    it('takes a drop on its file list, not only on the zone', async () => {
        const el = await fixture(
            html`<hmi-file-upload multiple></hmi-file-upload>`,
        );
        await pick(el, file('a'));
        const over = drag('dragover', [file('b')]);
        part(el, 'item').dispatchEvent(over);
        expect(over.defaultPrevented).toBe(true);
        const event = await drop(el, part(el, 'item'), file('b'));
        expect(event.defaultPrevented).toBe(true);
        expect(names(el)).toEqual(['a', 'b']);
    });

    /* FU7 */
    it('leaves a drag of text alone', async () => {
        const el = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        const enter = drag('dragenter', [], 'hello');
        zone(el).dispatchEvent(enter);
        await el.updateComplete;
        expect(enter.defaultPrevented).toBe(false);
        expect(part(el, 'base').classList.contains('drag-over')).toBe(false);
    });

    /* FU7 */
    it('refuses a drop while disabled, without letting the browser open the file', async () => {
        const el = await fixture(
            html`<hmi-file-upload disabled></hmi-file-upload>`,
        );
        const over = drag('dragover', [file('a')]);
        part(el, 'base').dispatchEvent(over);
        expect(over.defaultPrevented).toBe(true);
        const event = await drop(el, part(el, 'base'), file('a'));
        expect(event.defaultPrevented).toBe(true);
        expect(el.files).toEqual([]);
    });

    /* FU6 */
    it('filters picked and dropped files alike by accept: extension, MIME type and wildcard', async () => {
        const el = await fixture(
            html`<hmi-file-upload multiple accept="image/*, .pdf, text/csv"></hmi-file-upload>`,
        );
        await drop(
            el,
            zone(el),
            file('a.png', 'image/png'),
            file('b.PDF', 'application/pdf'),
            file('c.csv', 'text/csv'),
            file('d.txt', 'text/plain'),
        );
        await pick(el, file('e.txt'), file('f.jpg', 'image/jpeg'));
        expect(names(el)).toEqual(['a.png', 'b.PDF', 'c.csv', 'f.jpg']);
    });

    /* FU6 */
    it('says which files it left out, and fires hmi-reject with why', async () => {
        const el = await fixture(
            html`<hmi-file-upload accept=".pdf" hint="PDF only"></hmi-file-upload>`,
        );
        const rejected: FileUploadRejectDetail[] = [];
        let changed = 0;
        el.addEventListener('hmi-reject', (e) =>
            rejected.push((e as CustomEvent<FileUploadRejectDetail>).detail),
        );
        el.addEventListener('hmi-change', () => changed++);
        await pick(el, file('a.txt'), file('b.doc'));
        expect(changed).toBe(0);
        expect(el.files).toEqual([]);
        expect(rejected).toEqual([
            {
                reason: 'type',
                value: [
                    { name: 'a.txt', size: 1, type: 'text/plain' },
                    { name: 'b.doc', size: 1, type: 'text/plain' },
                ],
            },
        ]);
        const notice = part(el, 'notice');
        expect(notice.textContent).toBe(
            'Not an accepted file type: a.txt and b.doc.',
        );
        expect(part(el, 'hint').textContent).toBe('PDF only');
        expect(zone(el).ariaDescribedByElements).toEqual([
            part(el, 'hint'),
            notice,
        ]);
        expect(status(el)).toBe('Not an accepted file type: a.txt and b.doc.');
        await pick(el, file('c.pdf'));
        expect(part(el, 'notice')).toBeNull();
        expect(status(el)).toBe('c.pdf added');
    });

    /* FU6 */
    it('keeps the first file of several on a single-file field, and says so', async () => {
        const el = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        const reasons: string[] = [];
        el.addEventListener('hmi-reject', (e) =>
            reasons.push(
                (e as CustomEvent<FileUploadRejectDetail>).detail.reason,
            ),
        );
        await drop(el, zone(el), file('a'), file('b'), file('c'));
        expect(names(el)).toEqual(['a']);
        expect(reasons).toEqual(['count']);
        expect(part(el, 'notice').textContent).toBe(
            'Only one file can be added. Left out: b and c.',
        );
        expect(status(el)).toBe(
            'a added. Only one file can be added. Left out: b and c.',
        );
    });

    /* FU6 */
    it('leaves the message to the page when it prevents hmi-reject', async () => {
        const el = await fixture(
            html`<hmi-file-upload accept=".pdf"></hmi-file-upload>`,
        );
        el.addEventListener('hmi-reject', (e) => e.preventDefault());
        await pick(el, file('a.txt'));
        expect(part(el, 'notice')).toBeNull();
        expect(status(el)).toBe('');
    });

    it('lets files be set from outside, without firing hmi-change', async () => {
        const el = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        let fired = 0;
        el.addEventListener('hmi-change', () => fired++);
        el.files = [file('a')];
        await el.updateComplete;
        expect(parts(el, 'item')).toHaveLength(1);
        expect(fired).toBe(0);
    });

    it('disables the zone, the picker and the remove buttons', async () => {
        const el = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        el.files = [file('a')];
        el.disabled = true;
        await el.updateComplete;
        expect(zone(el).disabled).toBe(true);
        expect(picker(el).disabled).toBe(true);
        expect((part(el, 'remove') as HTMLButtonElement).disabled).toBe(true);
        await drop(el, zone(el), file('b'));
        expect(names(el)).toEqual(['a']);
    });

    /* FU9 */
    it('mutes the remove buttons of a disabled field with the zone, and keeps the hint and names readable', async () => {
        const el = await fixture(
            html`<hmi-file-upload disabled hint="PDF only" style="--state-disabled-opacity: 0.4"></hmi-file-upload>`,
        );
        el.files = [file('a')];
        await el.updateComplete;
        expect(getComputedStyle(part(el, 'remove')).opacity).toBe('0.4');
        expect(getComputedStyle(part(el, 'hint')).opacity).toBe('1');
        expect(getComputedStyle(box(el)).opacity).toBe('1');
        expect(getComputedStyle(zone(el)).opacity).toBe('0.4');
        expect(getComputedStyle(part(el, 'file-name')).opacity).toBe('1');
    });

    /* FU10 */
    it('gives each remove button a 32px target', async () => {
        const el = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        await pick(el, file('a'));
        const box = part(el, 'remove').getBoundingClientRect();
        expect([box.width, box.height]).toEqual([32, 32]);
    });

    /* FU11 */
    it('marks a drag with a solid edge, in Highlight under forced colours', async () => {
        const el = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        zone(el).dispatchEvent(drag('dragenter', [file('a')]));
        await el.updateComplete;
        expect(getComputedStyle(box(el)).borderTopStyle).toBe('solid');
        await withMedia([{ name: 'forced-colors', value: 'active' }], () => {
            const probe = document.createElement('div');
            probe.style.color = 'Highlight';
            document.body.append(probe);
            expect(getComputedStyle(box(el)).borderTopColor).toBe(
                getComputedStyle(probe).color,
            );
        });
    });

    /* FU12 */
    it('stops its transitions under reduced motion', async () => {
        const el = await fixture(html`<hmi-file-upload></hmi-file-upload>`);
        await withMedia(
            [{ name: 'prefers-reduced-motion', value: 'reduce' }],
            () => {
                expect(getComputedStyle(box(el)).transitionProperty).toBe(
                    'none',
                );
            },
        );
    });

    /* FU13 */
    it('shows a long file name whole', async () => {
        const host = await mount(
            html`<div style="width: 240px"><hmi-file-upload></hmi-file-upload></div>`,
        );
        const el = host.querySelector('hmi-file-upload') as HmiFileUpload;
        await pick(el, file('a-very-long-file-name-for-the-board-meeting.pdf'));
        const name = part(el, 'file-name');
        expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
        expect(
            part(el, 'item').getBoundingClientRect().right <=
                host.getBoundingClientRect().right,
        ).toBe(true);
    });

    it('is disabled by an ancestor fieldset', async () => {
        const host = await mount(
            html`<fieldset><hmi-file-upload name="n"></hmi-file-upload></fieldset>`,
        );
        const el = host.querySelector('hmi-file-upload') as HmiFileUpload;
        (host.querySelector('fieldset') as HTMLFieldSetElement).disabled = true;
        await el.updateComplete;
        expect(zone(el).disabled).toBe(true);
    });

    describe('form', () => {
        async function formFixture(inner: ReturnType<typeof html>) {
            const host = await mount(html`<form>${inner}</form>`);
            const el = host.querySelector('hmi-file-upload') as HmiFileUpload;
            return { form: host.querySelector('form') as HTMLFormElement, el };
        }

        it('submits the real files under its name', async () => {
            const { form, el } = await formFixture(
                html`<hmi-file-upload name="docs" multiple></hmi-file-upload>`,
            );
            await pick(el, file('a.txt'), file('b.txt'));
            const sent = new FormData(form).getAll('docs');
            expect(sent).toHaveLength(2);
            expect(sent.every((f) => f instanceof File)).toBe(true);
            expect((sent[0] as File).name).toBe('a.txt');
        });

        it('submits nothing without a selection or a name', async () => {
            const named = await formFixture(
                html`<hmi-file-upload name="docs"></hmi-file-upload>`,
            );
            expect(new FormData(named.form).has('docs')).toBe(false);
            const anonymous = await formFixture(
                html`<hmi-file-upload></hmi-file-upload>`,
            );
            await pick(anonymous.el, file('a'));
            expect(Array.from(new FormData(anonymous.form).keys())).toEqual([]);
        });

        it('clears the selection and its message on reset', async () => {
            const { form, el } = await formFixture(
                html`<hmi-file-upload name="docs" accept=".pdf"></hmi-file-upload>`,
            );
            await pick(el, file('a.pdf'), file('b.txt'));
            form.reset();
            await el.updateComplete;
            expect(el.files).toEqual([]);
            expect(part(el, 'list')).toBeNull();
            expect(part(el, 'notice')).toBeNull();
        });

        it('is invalid while required and empty, and focuses the zone', async () => {
            const { el } = await formFixture(
                html`<hmi-file-upload name="docs" required></hmi-file-upload>`,
            );
            expect(el.checkValidity()).toBe(false);
            expect(el.validity.valueMissing).toBe(true);
            el.reportValidity();
            expect(el.shadowRoot?.activeElement).toBe(zone(el));
            await pick(el, file('a'));
            expect(el.checkValidity()).toBe(true);
        });

        /* FU3 */
        it('draws and reads as invalid after a failed submit, until a file is picked', async () => {
            const { form, el } = await formFixture(
                html`<hmi-file-upload name="docs" label="CV" required></hmi-file-upload>`,
            );
            expect(zone(el).hasAttribute('aria-invalid')).toBe(false);
            expect(el.matches(':state(user-invalid)')).toBe(false);
            form.requestSubmit();
            await el.updateComplete;
            expect(zone(el).getAttribute('aria-invalid')).toBe('true');
            expect(el.matches(':state(user-invalid)')).toBe(true);
            expect(part(el, 'base').classList.contains('invalid')).toBe(true);
            await pick(el, file('a'));
            await el.updateComplete;
            expect(zone(el).hasAttribute('aria-invalid')).toBe(false);
            expect(el.matches(':state(user-invalid)')).toBe(false);
        });

        /* FU3 */
        it('draws as invalid once the user removes the only file of a required field', async () => {
            const { el } = await formFixture(
                html`<hmi-file-upload name="docs" required></hmi-file-upload>`,
            );
            await pick(el, file('a'));
            part(el, 'remove').click();
            await el.updateComplete;
            await el.updateComplete;
            expect(zone(el).getAttribute('aria-invalid')).toBe('true');
        });

        it('is invalid with the error text, shown below the zone', async () => {
            const { el } = await formFixture(
                html`<hmi-file-upload name="docs" error="Too big"></hmi-file-upload>`,
            );
            expect(el.validity.customError).toBe(true);
            expect(el.validationMessage).toBe('Too big');
            expect(part(el, 'error').textContent?.trim()).toBe('Too big');
            expect(zone(el).getAttribute('aria-invalid')).toBe('true');
            expect(zone(el).ariaDescribedByElements).toEqual([
                part(el, 'error'),
            ]);
        });
    });
});

describe('FileUpload (React wrapper)', () => {
    it('maps onChange to hmi-change and onReject to hmi-reject', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: string[][] = [];
        const reasons: string[] = [];
        await act(async () => {
            root.render(
                createElement(FileUpload, {
                    multiple: true,
                    accept: '.txt',
                    onChange: (e) =>
                        seen.push(e.detail.value.map((f) => f.name)),
                    onReject: (e) => reasons.push(e.detail.reason),
                }),
            );
        });
        const el = host.querySelector('hmi-file-upload') as HmiFileUpload;
        await el.updateComplete;
        await pick(
            el,
            file('a.txt'),
            file('b.txt'),
            file('c.png', 'image/png'),
        );
        expect(seen).toEqual([['a.txt', 'b.txt']]);
        expect(reasons).toEqual(['type']);
        await act(async () => root.unmount());
    });
});
