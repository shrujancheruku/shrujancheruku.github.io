/** Pure rules and shader source for the CRT overlay (drawn by src/scripts/crt.ts). */

/** The two dimmer colours of the RGB mask; the third channel of each stripe stays at 1. */
export const MASK_TINT = 0.84;
/** How far the dimmest scanline sits below the brightest. */
export const SCAN_DEPTH = 0.24;
/** The scanline period, in CSS px. */
export const SCAN_PERIOD = 3;

export function shouldDraw(state: { on: boolean; hidden: boolean }): boolean {
  return state.on && !state.hidden;
}

/** Scale factors for the two strobing effects; reduced motion turns both off. */
export function crtMotion(reduced: boolean): { flicker: number; band: number } {
  return reduced ? { flicker: 0, band: 0 } : { flicker: 1, band: 1 };
}

/** The scanline factor at height `y` (in CSS px): 1 - D · (1 - s)², period SCAN_PERIOD. */
export function scanline(y: number): number {
  const s = 0.5 + 0.5 * Math.cos((y * Math.PI * 2) / SCAN_PERIOD);
  return 1 - SCAN_DEPTH * (1 - s) * (1 - s);
}

/** The scanline factor averaged over one period. */
export function scanlineAverage(): number {
  return 1 - SCAN_DEPTH * (3 / 8);
}

/** The RGB mask averaged over its three columns: (1 + t + t) / 3. */
export function maskAverage(): number {
  return (1 + 2 * MASK_TINT) / 3;
}

/**
 * The brightness the page needs under the overlay so that the multiply
 * averages back to 1: the overlay can only darken, so the content is lifted by
 * the inverse of the mask and scanline averages. The vignette, band and flicker
 * keep their own small dimming.
 */
export function brightnessLift(): number {
  return 1 / (maskAverage() * scanlineAverage());
}

export const VERTEX = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

/** A number as a GLSL float literal (an integer alone would be an int). */
const glsl = (n: number): string => (Number.isInteger(n) ? `${n}.` : `${n}`);

/** Scanlines, RGB mask, soft vignette (corners floor at 90%), rolling band, flicker. */
export const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 R;
uniform float T, D, FL, BD;
out vec4 o;
const float K=${glsl(MASK_TINT)};
void main(){
  vec2 uv=gl_FragCoord.xy/R;
  vec2 p=gl_FragCoord.xy/D;
  float s=.5+.5*cos(p.y*6.2831853/${glsl(SCAN_PERIOD)});
  float scan=1.-${SCAN_DEPTH}*(1.-s)*(1.-s);
  float c=mod(floor(p.x),3.);
  vec3 m=c<1.?vec3(1.,K,K):c<2.?vec3(K,1.,K):vec3(K,K,1.);
  float v=mix(.9,1.,pow(16.*uv.x*uv.y*(1.-uv.x)*(1.-uv.y),.35));
  float band=1.-.05*BD*exp(-pow((fract(T*.07)*1.4-.2-(1.-uv.y))*9.,2.));
  float fl=1.-FL*(.012-.012*sin(T*97.)*sin(T*13.));
  o=vec4(m*scan*v*band*fl,1.);
}`;

// ---- the edge of a drain or a fill

/** The widest the soft edge gets, in CSS px. */
export const FEATHER_MAX = 220;
/** The edge's width as a share of its radius while that is small. */
export const FEATHER_SHARE = 0.6;

/** How wide the soft edge is at `radius`: up to FEATHER_MAX, 60% of the radius as it gets small. */
export function feather(radius: number): number {
  return Math.min(FEATHER_MAX, FEATHER_SHARE * radius);
}

/**
 * The radius at which the effect covers the whole picture with no edge on it:
 * the far corner from `centre`, plus the full width of the soft edge.
 */
export function edgeReach(
  box: { width: number; height: number },
  centre: { x: number; y: number },
): number {
  const far = Math.hypot(
    Math.max(centre.x, box.width - centre.x),
    Math.max(centre.y, box.height - centre.y),
  );
  return far + FEATHER_MAX;
}

/** The edge's radius `open` (1 whole, 0 run in) of the way from `reach` to the toggle's own radius `rest`. */
export function edgeRadius(open: number, rest: number, reach: number): number {
  return rest + open * (reach - rest);
}

const px = (n: number): string => `${Math.round(n * 100) / 100}px`;

/**
 * The soft shape of the effect as a `mask-image`: solid inside, clear past
 * `radius`, with no hard edge between (the effect turns the paper theme's
 * cream to grey, so a hard edge would show as a seam).
 */
export function edgeMask(
  centre: { x: number; y: number },
  radius: number,
): string {
  const solid = Math.max(0, radius - feather(radius));
  return `radial-gradient(circle at ${px(centre.x)} ${px(centre.y)}, #000 ${px(solid)}, transparent ${px(radius)})`;
}
