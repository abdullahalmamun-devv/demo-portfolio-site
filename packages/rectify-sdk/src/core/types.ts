/** Normalized or pixel 2D coordinate. */
export interface Point {
  x: number;
  y: number;
}

/** Ordered document quadrilateral corners (top-left clockwise to bottom-left). */
export interface CornerQuad {
  topLeft: Point;
  topRight: Point;
  bottomRight: Point;
  bottomLeft: Point;
}

export type ScanFilterMode = "original" | "magic-color" | "grayscale" | "bw-sharp";

export type DocumentAspectPreset = "auto" | "a4" | "id-card" | "original";

export type PortraitAspectRatio = "passport" | "square" | "free";

export type PortraitBackgroundPreset =
  "original" | "white" | "passport-blue" | "sky-blue" | "soft-gray";

export type UploadSlotType = "student" | "guardian" | "birthCert" | "nid";

export type MediaStudioMode = "document" | "portrait";

export interface FilterAdjustments {
  /** -50 to +50 */
  brightness: number;
  /** -50 to +50 */
  contrast: number;
  /** Filter density/strength 0..100 (default 80 for balanced Magic Color) */
  strength?: number;
}

export interface PortraitCropState {
  aspect: PortraitAspectRatio;
  zoom: number;
  /** Fine straighten angle in degrees (-45 to +45). */
  rotation: number;
  /** Offset relative to cropped canvas center (-1 to +1 normalized against overflow). */
  panX: number;
  panY: number;
  /** Studio backdrop replacement (original = untouched). */
  background: PortraitBackgroundPreset;
  /** Studio portrait retouch intensity (0 = off, 1..100 = natural studio retouch). */
  retouch: number;
}

export interface MediaStudioConfirmPayload {
  file: File;
  clientOptimized: boolean;
  wasRawBypass: boolean;
  mode: MediaStudioMode;
  filterMode?: ScanFilterMode;
}
