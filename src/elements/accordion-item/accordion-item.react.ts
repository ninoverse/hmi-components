import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    type AccordionItemOpenChangeDetail,
    HmiAccordionItem,
} from './accordion-item.js';

export type {
    AccordionItemOpenChangeDetail,
    AccordionLevel,
} from './accordion-item.js';

/**
 * React wrapper for `<hmi-accordion-item>`, a section of `Accordion`.
 *
 * `onOpenChange` receives the event: read `event.detail.open`. Set `open` from
 * state to control it. To veto a toggle, call `event.preventDefault()`: setting
 * the prop back changes nothing when your state did not change. Inside an
 * `Accordion` without `multiple`, opening a section closes the others, and each
 * of those calls its own `onOpenChange` with `open: false`. A rich heading is a
 * child with `slot="heading"`.
 *
 * @example
 * <AccordionItem heading="Shipping" open={open} onOpenChange={(e) => setOpen(e.detail.open)}>Ships in two days.</AccordionItem>
 */
export const AccordionItem = createComponent({
    tagName: 'hmi-accordion-item',
    elementClass: HmiAccordionItem,
    react: React,
    displayName: 'AccordionItem',
    events: {
        onOpenChange: 'hmi-open-change' as EventName<
            CustomEvent<AccordionItemOpenChangeDetail>
        >,
    },
});
