/**
 * Where the 3D character is looking right now (x, y from -1 to 1).
 * One writer: the 3D scene updates it every frame. Readers (the live
 * eye-camera feed) only read it.
 */
export const liveGaze = { x: 0, y: 0 };
