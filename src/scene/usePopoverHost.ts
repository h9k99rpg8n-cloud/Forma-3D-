import {PointerEvent, TouchEvent} from 'react';

export function stopSceneEventBleed(
  e: PointerEvent<HTMLElement> | TouchEvent<HTMLElement>
) {
  e.stopPropagation();
}
