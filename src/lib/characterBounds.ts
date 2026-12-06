import type { Rect } from "./placement";

/**
 * The 3D character's box on screen, in viewport pixels.
 * One writer: the 3D scene updates it every frame it renders. Readers (the
 * floating explainer card) only read it.
 */
export const characterBounds: { visible: boolean; rect: Rect } = {
  visible: false,
  rect: { x: 0, y: 0, w: 0, h: 0 },
};
