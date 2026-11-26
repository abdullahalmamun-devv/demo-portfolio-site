export interface ClassicalCornerPoint {
  x: number;
  y: number;
}

export interface ClassicalCornerQuad {
  topLeft: ClassicalCornerPoint;
  topRight: ClassicalCornerPoint;
  bottomRight: ClassicalCornerPoint;
  bottomLeft: ClassicalCornerPoint;
}

export interface ClassicalScanResult {
  success: boolean;
  corners: ClassicalCornerQuad | null;
  confidence?: number | null;
  score?: number | null;
}

export function scanDocument(
  image: HTMLCanvasElement,
  options?: Record<string, unknown>,
): Promise<ClassicalScanResult>;
