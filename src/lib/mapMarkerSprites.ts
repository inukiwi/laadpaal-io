import type { StationAvailabilityStatus } from '../types/charging.ts';
import type { MapOverlayPalette } from './mapStyles.ts';

export type ClusterTier = 'small' | 'medium' | 'large';

export interface ClusterSpriteSpec {
  kind: 'cluster';
  tier: ClusterTier;
  label: string;
}

export interface StationSpriteSpec {
  kind: 'station';
  status: StationAvailabilityStatus;
  hasFastDc: boolean;
  isSelected: boolean;
  label: string;
}

export type MapSpriteSpec = ClusterSpriteSpec | StationSpriteSpec;

export interface RenderedMapSprite {
  width: number;
  height: number;
  data: Uint8ClampedArray;
  pixelRatio: number;
}

/**
 * Official Material 3 Expressive shapes sourced from @m3e/web (380×380 coordinate box).
 * Used for cluster indicators so map clusters share the exact expressive shape language
 * as M3eLoadingIndicator, M3eShape, and M3eFab.
 */
const M3E_SHAPE_PATHS: Record<ClusterTier, string> = {
  // Expressive squircle (super-rounded square) for small clusters (< 100)
  small:
    'M350 202C350 246.717 350 269.076 342.978 286.812C332.813 312.485 312.485 332.813 286.812 342.978C269.076 350 246.717 350 202 350H178C133.283 350 110.924 350 93.1875 342.978C67.5145 332.813 47.187 312.485 37.0223 286.812C30 269.076 30 246.717 30 202L30 178C30 133.283 30 110.924 37.0224 93.1875C47.187 67.5145 67.5146 47.187 93.1876 37.0223C110.924 30 133.283 30 178 30L202 30C246.717 30 269.076 30 286.812 37.0224C312.485 47.187 332.813 67.5146 342.978 93.1876C350 110.924 350 133.283 350 178V202Z',
  // 7-sided-cookie for medium clusters (100–999)
  medium:
    'M142.67 51.7842C146.243 48.6394 148.029 47.067 149.671 45.7954C173.425 27.4015 206.575 27.4015 230.329 45.7954C231.971 47.067 233.757 48.6394 237.33 51.7842C238.526 52.8372 239.124 53.3636 239.724 53.8672C248.136 60.9247 258.171 65.7683 268.92 67.9594C269.688 68.1158 270.471 68.2562 272.038 68.537C276.719 69.3756 279.059 69.7949 281.075 70.2889C310.234 77.4346 330.902 103.411 331.364 133.493C331.396 135.573 331.283 137.953 331.057 142.713C330.982 144.307 330.944 145.104 330.925 145.888C330.665 156.88 333.143 167.763 338.136 177.553C338.493 178.252 338.872 178.953 339.63 180.356C341.894 184.547 343.026 186.642 343.897 188.53C356.503 215.834 349.127 248.226 325.949 267.344C324.347 268.666 322.42 270.061 318.566 272.852C317.276 273.787 316.63 274.254 316.007 274.729C307.27 281.377 300.326 290.105 295.803 300.122C295.48 300.837 295.169 301.571 294.547 303.04C292.69 307.427 291.761 309.62 290.832 311.48C277.393 338.382 247.526 352.798 218.162 346.556C216.132 346.124 213.842 345.484 209.262 344.204C207.728 343.776 206.962 343.562 206.203 343.369C195.569 340.668 184.431 340.668 173.797 343.369C173.038 343.562 172.272 343.776 170.738 344.204C166.158 345.484 163.868 346.124 161.838 346.556C132.474 352.798 102.607 338.382 89.168 311.48C88.2388 309.62 87.3102 307.427 85.453 303.04C84.8311 301.571 84.5202 300.837 84.1975 300.122C79.6741 290.105 72.7297 281.377 63.993 274.729C63.3696 274.254 62.7244 273.787 61.434 272.852C57.5801 270.061 55.6532 268.666 54.0507 267.344C30.873 248.226 23.4965 215.834 36.1027 188.53C36.9742 186.642 38.1062 184.547 40.3703 180.356C41.1283 178.953 41.5074 178.252 41.8636 177.553C46.8568 167.763 49.3353 156.88 49.0745 145.888C49.0559 145.104 49.0182 144.307 48.9426 142.713C48.7168 137.953 48.6039 135.573 48.6359 133.493C49.0982 103.411 69.7665 77.4346 98.9252 70.2889C100.941 69.7949 103.281 69.3756 107.962 68.537C109.529 68.2562 110.312 68.1158 111.08 67.9594C121.829 65.7683 131.864 60.9247 140.276 53.8672C140.876 53.3636 141.474 52.8372 142.67 51.7842Z',
  // 12-sided-cookie for large clusters (>= 1000)
  large:
    'M166.697 39.8458C167.238 39.3157 167.508 39.0506 167.743 38.8298C180.246 27.0567 199.754 27.0567 212.257 38.8298C212.492 39.0506 212.762 39.3157 213.303 39.8458C213.628 40.1639 213.79 40.323 213.945 40.4703C221.945 48.1056 233.282 51.1433 244.028 48.5311C244.235 48.4807 244.456 48.4242 244.896 48.311C245.629 48.1224 245.996 48.0282 246.31 47.9542C263.024 44.0098 279.919 53.7642 284.86 70.2114C284.953 70.5199 285.055 70.8847 285.258 71.6143C285.38 72.0522 285.442 72.2711 285.502 72.4758C288.613 83.0884 296.912 91.3875 307.524 94.4985C307.729 94.5585 307.948 94.6195 308.386 94.7417C309.115 94.9452 309.48 95.0469 309.789 95.1396C326.236 100.081 335.99 116.976 332.046 133.69C331.972 134.004 331.878 134.371 331.689 135.104C331.576 135.544 331.519 135.765 331.469 135.972C328.857 146.718 331.894 158.055 339.53 166.055C339.677 166.21 339.836 166.372 340.154 166.697C340.684 167.238 340.949 167.508 341.17 167.743C352.943 180.246 352.943 199.754 341.17 212.257C340.949 212.492 340.684 212.762 340.154 213.303C339.836 213.628 339.677 213.79 339.53 213.945C331.894 221.945 328.857 233.282 331.469 244.028C331.519 244.235 331.576 244.456 331.689 244.896C331.878 245.629 331.972 245.996 332.046 246.31C335.99 263.024 326.236 279.919 309.789 284.86C309.48 284.953 309.115 285.055 308.386 285.258C307.948 285.381 307.729 285.442 307.524 285.502C296.912 288.613 288.613 296.912 285.502 307.524C285.442 307.729 285.381 307.948 285.258 308.386C285.055 309.115 284.953 309.48 284.86 309.789C279.919 326.236 263.024 335.99 246.31 332.046C245.996 331.972 245.629 331.878 244.896 331.689C244.456 331.576 244.235 331.519 244.028 331.469C233.282 328.857 221.945 331.894 213.945 339.53C213.79 339.677 213.628 339.836 213.303 340.154C212.762 340.684 212.492 340.949 212.257 341.17C199.754 352.943 180.246 352.943 167.743 341.17C167.508 340.949 167.238 340.684 166.697 340.154C166.372 339.836 166.21 339.677 166.055 339.53C158.055 331.894 146.718 328.857 135.972 331.469C135.765 331.519 135.544 331.576 135.104 331.689C134.371 331.878 134.004 331.972 133.69 332.046C116.976 335.99 100.081 326.236 95.1396 309.789C95.0469 309.48 94.9452 309.115 94.7417 308.386C94.6195 307.948 94.5585 307.729 94.4985 307.524C91.3875 296.912 83.0884 288.613 72.4758 285.502C72.2711 285.442 72.0522 285.38 71.6143 285.258C70.8847 285.055 70.5199 284.953 70.2114 284.86C53.7642 279.919 44.0098 263.024 47.9542 246.31C48.0282 245.996 48.1224 245.629 48.311 244.896C48.4242 244.456 48.4807 244.235 48.5311 244.028C51.1433 233.282 48.1056 221.945 40.4703 213.945C40.323 213.79 40.1639 213.628 39.8458 213.303C39.3157 212.762 39.0506 212.492 38.8298 212.257C27.0567 199.754 27.0567 180.246 38.8298 167.743C39.0506 167.508 39.3157 167.238 39.8458 166.697C40.1639 166.372 40.323 166.21 40.4703 166.055C48.1056 158.055 51.1433 146.718 48.5311 135.972C48.4807 135.765 48.4242 135.544 48.311 135.104C48.1224 134.371 48.0282 134.004 47.9542 133.69C44.0098 116.976 53.7642 100.081 70.2114 95.1396C70.5199 95.0469 70.8847 94.9452 71.6143 94.7417C72.0522 94.6195 72.2711 94.5585 72.4758 94.4985C83.0884 91.3875 91.3875 83.0884 94.4985 72.4758C94.5585 72.2711 94.6195 72.0522 94.7417 71.6143C94.9452 70.8847 95.0469 70.5199 95.1396 70.2114C100.081 53.7642 116.976 44.0098 133.69 47.9542C134.004 48.0282 134.371 48.1224 135.104 48.311C135.544 48.4242 135.765 48.4807 135.972 48.5311C146.718 51.1433 158.055 48.1056 166.055 40.4703C166.21 40.323 166.372 40.1639 166.697 39.8458Z',
};

/**
 * Official Material Symbols Rounded icon paths (viewBox: 0 -960 960 960),
 * identical to `@m3e/icons/rounded/bolt` and `@m3e/icons/rounded/ev_station`.
 */
const ICON_BOLT_PATH =
  'M360-360H217q-18 0-26.5-16t2.5-31l338-488q8-11 20-15t24 1q12 5 19 16t5 24l-39 309h176q19 0 27 17t-4 32L388-66q-8 10-20.5 13T344-55q-11-5-17.5-16T322-95l38-265Z';

const ICON_EV_STATION_PATH =
  'M220-552h269v-228H220v228Zm299 432H190q-12.75 0-21.37-8.63Q160-137.25 160-150v-630q0-24 18-42t42-18h269q24 0 42 18t18 42v288h65q20.71 0 35.36 14.64Q664-462.71 664-442v219q0 22 17.5 36.5T722-172q23 0 43-14.5t20-36.5v-387h-15q-12.75 0-21.37-8.63Q740-627.25 740-640v-75q0-6 4.5-10.5T755-730h5v-35q0-6 4.5-10.5T775-780q6 0 10.5 4.5T790-765v35h40v-35q0-6 4.5-10.5T845-780q6 0 10.5 4.5T860-765v35h5q6 0 10.5 4.5T880-715v75q0 12.75-8.62 21.37Q862.75-610 850-610h-15v386.69Q835-180 801-150t-79.18 30q-44.16 0-75.99-30T614-223v-219h-65v292q0 12.75-8.62 21.37Q531.75-120 519-120Zm-182-94 88-140h-53v-105l-87 140h52v105Z';

const FONT_STACK = "'Roboto Flex', system-ui, -apple-system, sans-serif";

/**
 * Logical offset below the station pin tip to accommodate the M3 elevation drop shadow
 * without clipping. Compensated via MapLibre's `icon-offset: [0, STATION_PIN_BOTTOM_PAD]`.
 */
export const STATION_PIN_BOTTOM_PAD = 14;

let cachedPaths: {
  small: Path2D;
  medium: Path2D;
  large: Path2D;
  bolt: Path2D;
  evStation: Path2D;
} | null = null;

function getPaths() {
  if (!cachedPaths) {
    cachedPaths = {
      small: new Path2D(M3E_SHAPE_PATHS.small),
      medium: new Path2D(M3E_SHAPE_PATHS.medium),
      large: new Path2D(M3E_SHAPE_PATHS.large),
      bolt: new Path2D(ICON_BOLT_PATH),
      evStation: new Path2D(ICON_EV_STATION_PATH),
    };
  }
  return cachedPaths;
}

export function getClusterTier(locationCount: number): ClusterTier {
  if (locationCount >= 1000) return 'large';
  if (locationCount >= 100) return 'medium';
  return 'small';
}

export function buildClusterSpriteKey(tier: ClusterTier, label: string): string {
  return `m3e-cluster:${tier}:${label}`;
}

export function buildStationSpriteKey(
  status: StationAvailabilityStatus,
  hasFastDc: boolean,
  isSelected: boolean,
  label: string,
): string {
  return `m3e-station:${status}:${hasFastDc ? 1 : 0}:${isSelected ? 1 : 0}:${label}`;
}

export function parseSpriteKey(id: string): MapSpriteSpec | null {
  if (id.startsWith('m3e-cluster:')) {
    const rest = id.slice('m3e-cluster:'.length);
    const sepIdx = rest.indexOf(':');
    if (sepIdx <= 0) return null;
    const tier = rest.slice(0, sepIdx);
    const label = rest.slice(sepIdx + 1);
    if (tier !== 'small' && tier !== 'medium' && tier !== 'large') return null;
    if (!label) return null;
    return { kind: 'cluster', tier, label };
  }

  if (id.startsWith('m3e-station:')) {
    const rest = id.slice('m3e-station:'.length);
    const firstSep = rest.indexOf(':');
    if (firstSep <= 0) return null;
    const status = rest.slice(0, firstSep);
    if (status !== 'available' && status !== 'occupied' && status !== 'unknown') {
      return null;
    }
    const afterStatus = rest.slice(firstSep + 1);
    const secondSep = afterStatus.indexOf(':');
    if (secondSep <= 0) return null;
    const fastStr = afterStatus.slice(0, secondSep);

    const afterFast = afterStatus.slice(secondSep + 1);
    const thirdSep = afterFast.indexOf(':');
    if (thirdSep <= 0) return null;
    const selStr = afterFast.slice(0, thirdSep);
    const label = afterFast.slice(thirdSep + 1);
    if (!label) return null;

    return {
      kind: 'station',
      status,
      hasFastDc: fastStr === '1',
      isSelected: selStr === '1',
      label,
    };
  }

  return null;
}

/**
 * Draws a continuous Material 3 Expressive rounded pill-pin silhouette:
 * a pill/squircle body smoothly flowing into a soft rounded pointer beak at the bottom center.
 */
function traceExpressivePinPath(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  width: number,
  bodyHeight: number,
  cornerRadius: number,
  tailHeight: number,
  tailHalfWidth: number,
): void {
  const right = left + width;
  const bottom = top + bodyHeight;
  const cx = left + width / 2;
  const r = Math.min(cornerRadius, bodyHeight / 2, width / 2);
  const clampedTailHalf = Math.min(tailHalfWidth, Math.max(3, (width - r * 2) / 2 + 2.5));
  const tailLeft = cx - clampedTailHalf;
  const tailRight = cx + clampedTailHalf;
  const tipY = bottom + tailHeight;

  ctx.beginPath();
  ctx.moveTo(left + r, top);
  ctx.lineTo(right - r, top);
  ctx.arcTo(right, top, right, top + r, r);
  ctx.lineTo(right, bottom - r);
  ctx.arcTo(right, bottom, right - r, bottom, r);

  // Smooth expressive curve from bottom edge into a softly rounded bottom pointer
  ctx.lineTo(tailRight, bottom);
  ctx.bezierCurveTo(
    tailRight - clampedTailHalf * 0.34,
    bottom,
    cx + 1.9,
    tipY - 0.7,
    cx,
    tipY,
  );
  ctx.bezierCurveTo(
    cx - 1.9,
    tipY - 0.7,
    tailLeft + clampedTailHalf * 0.34,
    bottom,
    tailLeft,
    bottom,
  );

  ctx.lineTo(left + r, bottom);
  ctx.arcTo(left, bottom, left, bottom - r, r);
  ctx.lineTo(left, top + r);
  ctx.arcTo(left, top, left + r, top, r);
  ctx.closePath();
}

function drawMaterialSymbol(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  ctx.save();
  // Material Symbols use viewBox "0 -960 960 960"
  const scale = size / 960;
  ctx.translate(x, y + size);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.fill(path);
  ctx.restore();
}

function getPixelRatio(): number {
  if (typeof window === 'undefined') return 2;
  return Math.min(Math.max(window.devicePixelRatio || 2, 2), 3);
}

/**
 * Renders a Material 3 Expressive cluster indicator (squircle / 7-sided-cookie / 12-sided-cookie)
 * with M3 tonal hierarchy, soft elevation shadow, and Roboto Flex typography.
 */
export function renderClusterSprite(
  spec: ClusterSpriteSpec,
  palette: MapOverlayPalette,
): RenderedMapSprite {
  const pixelRatio = getPixelRatio();
  const paths = getPaths();

  const config =
    spec.tier === 'large'
      ? {
          shapeSize: 58,
          fontSize: 14,
          fontWeight: 700,
          fill: palette.primary,
          text: palette.onPrimary,
          stroke: palette.isDark ? palette.surfaceContainerLow : palette.surfaceContainerLowest,
          strokeWidth: 2,
          haloColor: palette.primary,
          haloAlpha: palette.isDark ? 0.24 : 0.16,
          shadowBlur: 10,
          shadowOffsetY: 3,
          path: paths.large,
        }
      : spec.tier === 'medium'
        ? {
            shapeSize: 48,
            fontSize: 13,
            fontWeight: 700,
            fill: palette.primaryContainer,
            text: palette.onPrimaryContainer,
            stroke: palette.isDark ? palette.surfaceContainerLow : palette.surfaceContainerLowest,
            strokeWidth: 2,
            haloColor: null,
            haloAlpha: 0,
            shadowBlur: 8,
            shadowOffsetY: 2.5,
            path: paths.medium,
          }
        : {
            shapeSize: 40,
            fontSize: 12,
            fontWeight: 700,
            fill: palette.secondaryContainer,
            text: palette.onSecondaryContainer,
            stroke: palette.isDark ? palette.surfaceContainerLow : palette.surfaceContainerLowest,
            strokeWidth: 1.75,
            haloColor: null,
            haloAlpha: 0,
            shadowBlur: 7,
            shadowOffsetY: 2,
            path: paths.small,
          };

  const pad = 16;
  const logicalSize = config.shapeSize + pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(logicalSize * pixelRatio);
  canvas.height = Math.ceil(logicalSize * pixelRatio);

  const ctx = canvas.getContext('2d')!;
  ctx.scale(pixelRatio, pixelRatio);

  // @m3e/web SHAPE_PATHS are authored on a 380×380 box with shapes spanning ~[30..350] (width ~320)
  const shapeScale = config.shapeSize / 320;
  const drawShape = (scaleMultiplier = 1) => {
    ctx.save();
    ctx.translate(logicalSize / 2, logicalSize / 2);
    const s = shapeScale * scaleMultiplier;
    ctx.scale(s, s);
    ctx.translate(-190, -190);
    ctx.fill(config.path);
    ctx.restore();
  };

  // Optional soft expressive outer halo for large hubs (>= 1000 locations)
  if (config.haloColor && config.haloAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = config.haloAlpha;
    ctx.fillStyle = config.haloColor;
    drawShape(1.14);
    ctx.restore();
  }

  // M3 Elevation shadow + surface contour backing
  ctx.save();
  ctx.shadowColor = palette.isDark ? 'rgba(0, 0, 0, 0.48)' : 'rgba(12, 28, 25, 0.24)';
  ctx.shadowBlur = config.shadowBlur;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = config.shadowOffsetY;
  ctx.fillStyle = config.stroke;
  drawShape(1 + (config.strokeWidth * 2) / config.shapeSize);
  ctx.restore();

  // Crisp secondary ambient contact shadow
  ctx.save();
  ctx.shadowColor = palette.isDark ? 'rgba(0, 0, 0, 0.3)' : 'rgba(12, 28, 25, 0.14)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = config.fill;
  drawShape(1);
  ctx.restore();

  // Crisp inner hairline on tonal containers in light mode so pale containers pop over roads
  if (!palette.isDark && spec.tier !== 'large') {
    ctx.save();
    ctx.translate(logicalSize / 2, logicalSize / 2);
    ctx.scale(shapeScale, shapeScale);
    ctx.translate(-190, -190);
    ctx.strokeStyle = palette.outlineVariant;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1 / shapeScale;
    ctx.stroke(config.path);
    ctx.restore();
  }

  // Centered Roboto Flex numeric count
  ctx.save();
  ctx.font = `${config.fontWeight} ${config.fontSize}px ${FONT_STACK}`;
  ctx.fillStyle = config.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.label, logicalSize / 2, logicalSize / 2 + 0.5);
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return {
    width: canvas.width,
    height: canvas.height,
    data: imgData.data,
    pixelRatio,
  };
}

/**
 * Renders a Material 3 Expressive charging station indicator:
 * an elevated rounded squircle/pill map pin with crisp Material Symbols Rounded
 * iconography, live M3E tonal colors, and an expressive strong-focus selected state.
 */
export function renderStationSprite(
  spec: StationSpriteSpec,
  palette: MapOverlayPalette,
): RenderedMapSprite {
  const pixelRatio = getPixelRatio();
  const paths = getPaths();

  const isSelected = spec.isSelected;
  const showBolt = spec.hasFastDc;
  const showEvIcon = !showBolt && isSelected;
  const hasIcon = showBolt || showEvIcon;

  const bodyHeight = isSelected ? 32 : 25;
  const tailHeight = isSelected ? 6.5 : 5;
  const tailHalfWidth = isSelected ? 6.5 : 5.2;
  const cornerRadius = isSelected ? 12 : 9.5;
  const fontSize = isSelected ? 13 : 11.5;
  const fontWeight = isSelected ? 700 : 600;
  const iconSize = isSelected ? 15 : 13.5;
  // Material Symbols `bolt` has narrower horizontal ink bounds than `ev_station`
  const iconVisualWidth = showBolt ? iconSize * 0.68 : showEvIcon ? iconSize * 0.86 : 0;
  const iconGap = showBolt ? 1.5 : showEvIcon ? 2.5 : 0;
  const horizontalPad = isSelected ? 9.5 : hasIcon ? 7.5 : 7;

  // Measure label text width accurately before sizing canvas
  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d')!;
  measureCtx.font = `${fontWeight} ${fontSize}px ${FONT_STACK}`;
  const textWidth = Math.ceil(measureCtx.measureText(spec.label).width);

  const contentWidth = (hasIcon ? iconVisualWidth + iconGap : 0) + textWidth;
  const minBodyWidth = isSelected ? 36 : 26;
  const bodyWidth = Math.max(minBodyWidth, Math.ceil(contentWidth + horizontalPad * 2));

  const sidePad = isSelected ? 14 : 9;
  const topPad = isSelected ? 12 : 7;
  const bottomPad = STATION_PIN_BOTTOM_PAD;

  const logicalWidth = bodyWidth + sidePad * 2;
  const logicalHeight = topPad + bodyHeight + tailHeight + bottomPad;

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(logicalWidth * pixelRatio);
  canvas.height = Math.ceil(logicalHeight * pixelRatio);

  const ctx = canvas.getContext('2d')!;
  ctx.scale(pixelRatio, pixelRatio);

  const surfaceContour = palette.isDark
    ? palette.surfaceContainerLow
    : palette.surfaceContainerLowest;

  let fillColor: string;
  let inkColor: string;
  let innerStrokeColor: string | null = null;
  let innerStrokeAlpha = 0;
  let focusRingColor: string;

  if (spec.status === 'available') {
    fillColor = palette.primary;
    inkColor = palette.onPrimary;
    focusRingColor = palette.primary;
  } else if (spec.status === 'occupied') {
    fillColor = palette.errorContainer;
    inkColor = palette.onErrorContainer;
    innerStrokeColor = palette.error;
    innerStrokeAlpha = palette.isDark ? 0.35 : 0.28;
    focusRingColor = palette.error;
  } else {
    fillColor = palette.surfaceContainerHighest;
    inkColor = palette.onSurfaceVariant;
    innerStrokeColor = palette.outline;
    innerStrokeAlpha = palette.isDark ? 0.45 : 0.32;
    focusRingColor = palette.primary;
  }

  const left = sidePad;
  const top = topPad;

  // Expressive M3 strong-focus outer glow ring when selected
  if (isSelected) {
    ctx.save();
    traceExpressivePinPath(
      ctx,
      left - 3,
      top - 3,
      bodyWidth + 6,
      bodyHeight + 6,
      cornerRadius + 3,
      tailHeight + 1.5,
      tailHalfWidth + 1.5,
    );
    ctx.fillStyle = focusRingColor;
    ctx.globalAlpha = palette.isDark ? 0.34 : 0.24;
    ctx.fill();
    ctx.restore();
  }

  // Elevated pin body with M3 key shadow + crisp surface contour
  ctx.save();
  traceExpressivePinPath(
    ctx,
    left,
    top,
    bodyWidth,
    bodyHeight,
    cornerRadius,
    tailHeight,
    tailHalfWidth,
  );
  ctx.shadowColor = palette.isDark
    ? isSelected
      ? 'rgba(0, 0, 0, 0.58)'
      : 'rgba(0, 0, 0, 0.45)'
    : isSelected
      ? 'rgba(12, 28, 25, 0.32)'
      : 'rgba(12, 28, 25, 0.22)';
  ctx.shadowBlur = isSelected ? 11 : 6;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = isSelected ? 3.5 : 2;
  ctx.fillStyle = fillColor;
  ctx.fill();

  // Crisp surface contour separates overlapping pins cleanly
  ctx.shadowColor = 'transparent';
  ctx.lineJoin = 'round';
  ctx.lineWidth = isSelected ? 2.5 : 1.75;
  ctx.strokeStyle = surfaceContour;
  ctx.stroke();
  ctx.restore();

  // Subtle tonal border on occupied/unknown pins so soft containers stay sharp on Positron/Fiord
  if (innerStrokeColor && innerStrokeAlpha > 0) {
    ctx.save();
    traceExpressivePinPath(
      ctx,
      left + 0.75,
      top + 0.75,
      bodyWidth - 1.5,
      bodyHeight - 1.5,
      Math.max(4, cornerRadius - 0.75),
      Math.max(2, tailHeight - 1),
      Math.max(2.5, tailHalfWidth - 0.75),
    );
    ctx.strokeStyle = innerStrokeColor;
    ctx.globalAlpha = innerStrokeAlpha;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // Strong M3 focus border around contour when selected
  if (isSelected) {
    ctx.save();
    traceExpressivePinPath(
      ctx,
      left - 1.75,
      top - 1.75,
      bodyWidth + 3.5,
      bodyHeight + 3.5,
      cornerRadius + 1.75,
      tailHeight + 1,
      tailHalfWidth + 1,
    );
    ctx.strokeStyle = focusRingColor;
    ctx.lineWidth = 1.75;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // Draw crisp Material Symbols Rounded icon + Roboto Flex count centered in the capsule body
  const centerY = top + bodyHeight / 2;
  const startX = left + (bodyWidth - contentWidth) / 2;

  if (showBolt) {
    drawMaterialSymbol(
      ctx,
      paths.bolt,
      startX - (iconSize - iconVisualWidth) / 2,
      centerY - iconSize / 2,
      iconSize,
      inkColor,
    );
  } else if (showEvIcon) {
    drawMaterialSymbol(
      ctx,
      paths.evStation,
      startX - (iconSize - iconVisualWidth) / 2,
      centerY - iconSize / 2,
      iconSize,
      inkColor,
    );
  }

  ctx.save();
  ctx.font = `${fontWeight} ${fontSize}px ${FONT_STACK}`;
  ctx.fillStyle = inkColor;
  ctx.textBaseline = 'middle';
  if (hasIcon) {
    ctx.textAlign = 'left';
    ctx.fillText(spec.label, startX + iconVisualWidth + iconGap, centerY + 0.5);
  } else {
    ctx.textAlign = 'center';
    ctx.fillText(spec.label, left + bodyWidth / 2, centerY + 0.5);
  }
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return {
    width: canvas.width,
    height: canvas.height,
    data: imgData.data,
    pixelRatio,
  };
}

export function renderMapSpriteById(
  id: string,
  palette: MapOverlayPalette,
): RenderedMapSprite | null {
  const spec = parseSpriteKey(id);
  if (!spec) return null;
  return spec.kind === 'cluster'
    ? renderClusterSprite(spec, palette)
    : renderStationSprite(spec, palette);
}
