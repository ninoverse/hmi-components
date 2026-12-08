import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiCarouselItem } from './carousel-item.js';

/**
 * React wrapper for `<hmi-carousel-item>`: one slide of a `Carousel`.
 *
 * `label` names the slide; unset, it is named by its place, "2 of 5".
 *
 * @example
 * <CarouselItem label="Line 2 at dawn"><img src="line-2.jpg" alt="" /></CarouselItem>
 */
export const CarouselItem = createComponent({
    tagName: 'hmi-carousel-item',
    elementClass: HmiCarouselItem,
    react: React,
    displayName: 'CarouselItem',
});
