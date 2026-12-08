import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiAccordion } from './accordion.js';

export type {
    AccordionItemOpenChangeDetail,
    AccordionLevel,
} from './accordion.js';

/**
 * React wrapper for `<hmi-accordion>`. Its children are `AccordionItem`s, from
 * `@ninoverse/hmi-components/react/accordion-item`, each with its own `open`
 * and `onOpenChange`.
 *
 * @example
 * <Accordion level={2}>
 *     <AccordionItem heading="Shipping" open={open} onOpenChange={(e) => setOpen(e.detail.open)}>Ships in two days.</AccordionItem>
 * </Accordion>
 */
export const Accordion = createComponent({
    tagName: 'hmi-accordion',
    elementClass: HmiAccordion,
    react: React,
    displayName: 'Accordion',
});
