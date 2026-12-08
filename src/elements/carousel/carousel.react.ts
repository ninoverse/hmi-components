import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { type CarouselIndexChangeDetail, HmiCarousel } from './carousel.js';

export type { CarouselIndexChangeDetail } from './carousel.js';

/**
 * React wrapper for `<hmi-carousel>`.
 *
 * The slides are `CarouselItem` children. `onIndexChange` receives the event:
 * read `event.detail.index`. Set `index` from state to control it. To veto a
 * change, call `event.preventDefault()`: setting the prop back changes nothing
 * when your state did not change. `noLoop`, `hideArrows` and `hideDots` turn
 * the defaults off. Give it a `label`, which makes it a region landmark.
 *
 * @example
 * <Carousel label="Highlights" autoPlay={5000}><CarouselItem>…</CarouselItem><CarouselItem>…</CarouselItem></Carousel>
 */
export const Carousel = createComponent({
    tagName: 'hmi-carousel',
    elementClass: HmiCarousel,
    react: React,
    displayName: 'Carousel',
    events: {
        onIndexChange: 'hmi-index-change' as EventName<
            CustomEvent<CarouselIndexChangeDetail>
        >,
    },
});
