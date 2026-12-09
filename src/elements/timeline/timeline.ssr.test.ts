// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import '../timeline-item/timeline-item.js';
import { TimelineItem } from '../timeline-item/timeline-item.react.js';
import './timeline.js';
import { Timeline } from './timeline.react.js';

it('renders declarative shadow DOM with the events on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-timeline divider
                ><hmi-timeline-item heading="Deployed" time="09:24" variant="success"
                    >Version 2.4 is live.</hmi-timeline-item
                ><hmi-timeline-item heading="Reviewed"></hmi-timeline-item
            ></hmi-timeline>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('Deployed');
    expect(out).toContain('09:24');
    expect(out).toContain('Version 2.4 is live.');
});

/* @lit/react renders the bare tags on the server, and the events are their
   children, so the page holds them before any script runs. */
it('renders the React wrappers on the server, with the events', () => {
    const out = renderToString(
        createElement(
            Timeline,
            null,
            createElement(TimelineItem, { heading: 'Deployed' }, 'Live.'),
        ),
    );
    expect(out).toMatch(
        /^<hmi-timeline[^>]*><hmi-timeline-item[^>]*>Live\.<\/hmi-timeline-item><\/hmi-timeline>$/,
    );
});
