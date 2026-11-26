import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Camera, CameraOff, Loader2, RefreshCw, SwitchCamera, Upload, X } from "lucide-react";
import { cn } from "../../lib/utils";

export interface RectifyCameraModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
  onFallbackSelectFile?: () => void;
  title?: string;
}

type FacingMode = "environment" | "user";

function describeCameraError(error: unknown): string {
  if (error instanceof DOMException) {
    switch (error.name) {
      case "NotAllowedError":
      case "PermissionDeniedError":
        return "Camera permission was denied. Allow camera access in your browser settings and try again.";
      case "NotFoundError":
      case "DevicesNotFoundError":
        return "No camera was found on this device. You can select an existing photo instead.";
      case "NotReadableError":
      case "TrackStartError":
        return "Your camera is already in use by another application. Close it and try again.";
      case "OverconstrainedError":
        return "This device does not support the requested camera lens. Try switching cameras or selecting a photo.";
      case "SecurityError":
        return "Camera access requires a secure HTTPS connection.";
      default:
        break;
    }
  }
  return "Could not access the camera. Check permissions or select a photo from your device.";
}

export function RectifyCameraModal({
  open,
  onClose,
  onCapture,
  onFallbackSelectFile,
  title = "Take Photo",
}: RectifyCameraModalProps) {
  const titleId = useId();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<FacingMode>("environment");
  const [retryNonce, setRetryNonce] = useState(0);
  const [isStarting, setIsStarting] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resolution, setResolution] = useState<{ width: number; height: number } | null>(null);

  const stopStream = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    const video = videoRef.current;
    if (video && video.srcObject) {
      video.srcObject = null;
    }
  }, []);

  const handleClose = useCallback(() => {
    stopStream();
    onClose();
  }, [stopStream, onClose]);

  // Manage live MediaStream lifecycle: start when open, stop cleanly on close/flip/unmount
  useEffect(() => {
    if (!open) {
      stopStream();
      setIsStarting(false);
      setIsReady(false);
      setIsCapturing(false);
      setErrorMessage(null);
      setResolution(null);
      setFacingMode("environment");
      return;
    }

    let cancelled = false;
    stopStream();
    setIsStarting(true);
    setIsReady(false);
    setIsCapturing(false);
    setErrorMessage(null);
    setResolution(null);

    const startCamera = async () => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) {
          setErrorMessage(
            "Live camera capture is not supported in this browser. Select a photo from your device instead.",
          );
          setIsStarting(false);
        }
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });

        if (cancelled) {
          for (const track of stream.getTracks()) {
            track.stop();
          }
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          try {
            await video.play();
          } catch {
            // Muted inline playback is allowed on modern browsers; metadata events still fire
          }
          if (!cancelled && video.videoWidth > 0 && video.videoHeight > 0) {
            setResolution({ width: video.videoWidth, height: video.videoHeight });
            setIsReady(true);
            setIsStarting(false);
          }
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(describeCameraError(error));
          setIsStarting(false);
          setIsReady(false);
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, facingMode, retryNonce, stopStream]);

  // Guarantee hardware stream cleanup on unmount
  useEffect(() => () => stopStream(), [stopStream]);

  // Close on Escape and prevent background scroll while modal is open
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        handleClose();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, handleClose]);

  const handleVideoReady = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) return;
    setResolution({ width: video.videoWidth, height: video.videoHeight });
    setIsReady(true);
    setIsStarting(false);
  }, []);

  const handleFlipCamera = useCallback(() => {
    if (isCapturing) return;
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  }, [isCapturing]);

  const handleRetry = useCallback(() => {
    setRetryNonce((prev) => prev + 1);
  }, []);

  const handleFallbackSelect = useCallback(() => {
    stopStream();
    onFallbackSelectFile?.();
    onClose();
  }, [stopStream, onFallbackSelectFile, onClose]);

  const handleCapture = useCallback(() => {
    if (isCapturing || !isReady) return;
    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) return;

    setIsCapturing(true);
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setIsCapturing(false);
      setErrorMessage("Could not capture the camera frame. Please try again.");
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setIsCapturing(false);
          setErrorMessage("Could not encode the captured photo. Please try again.");
          return;
        }
        const file = new File([blob], "camera-scan.jpg", { type: "image/jpeg" });
        stopStream();
        setIsCapturing(false);
        onCapture(file);
      },
      "image/jpeg",
      0.94,
    );
  }, [isCapturing, isReady, stopStream, onCapture]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6"
    >
      <div className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-black/[0.08] bg-white text-[#111318] shadow-[0_24px_64px_rgba(15,23,42,0.28)] dark:border-white/[0.09] dark:bg-[#111318] dark:text-[#f4f5f7] dark:shadow-[0_28px_72px_rgba(0,0,0,0.72)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#e2e6ee] bg-[#fafbfc] px-4 py-3 sm:px-5 dark:border-white/[0.08] dark:bg-[#111318]">
          <div className="flex min-w-0 items-center gap-2.5">
            <h2
              id={titleId}
              className="truncate text-sm font-semibold tracking-[-0.01em] text-[#111318] dark:text-[#f4f5f7]"
            >
              {title}
            </h2>
            {isReady && resolution ? (
              <span className="hidden font-mono text-[11px] text-[#64748b] tabular-nums sm:inline dark:text-[#8f97a6]">
                {resolution.width} × {resolution.height}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleFlipCamera}
              disabled={isStarting || isCapturing}
              title="Flip camera"
              aria-label="Flip camera"
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-2.5 text-xs font-medium text-[#111318] transition-colors hover:border-black/[0.16] hover:bg-[#f4f6f9] disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/[0.09] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:hover:border-white/[0.18] dark:hover:bg-[#1e222b]"
            >
              <SwitchCamera className="h-3.5 w-3.5 text-[#5c6472] dark:text-[#9098a6]" />
              <span className="hidden sm:inline">Flip</span>
            </button>

            <button
              type="button"
              onClick={handleClose}
              title="Close camera (Esc)"
              aria-label="Close camera"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-black/[0.08] bg-white text-[#4b5362] transition-colors hover:border-black/[0.16] hover:bg-[#f4f6f9] hover:text-[#111318] dark:border-white/[0.09] dark:bg-[#171a21] dark:text-[#9ba3b2] dark:hover:border-white/[0.18] dark:hover:bg-[#1e222b] dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Optical Viewfinder */}
        <div className="relative flex aspect-[4/3] max-h-[62dvh] w-full items-center justify-center overflow-hidden bg-[#090a0d] sm:aspect-[16/10]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={handleVideoReady}
            onCanPlay={handleVideoReady}
            className={cn(
              "h-full w-full object-contain transition-opacity duration-200",
              isReady && !errorMessage ? "opacity-100" : "opacity-0",
            )}
          />

          {/* Subtle Corner Alignment Brackets */}
          {isReady && !errorMessage ? (
            <div aria-hidden="true" className="pointer-events-none absolute inset-5 sm:inset-8">
              <span className="absolute top-0 left-0 h-6 w-6 rounded-tl-[2px] border-t-2 border-l-2 border-white/80" />
              <span className="absolute top-0 right-0 h-6 w-6 rounded-tr-[2px] border-t-2 border-r-2 border-white/80" />
              <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-[2px] border-b-2 border-l-2 border-white/80" />
              <span className="absolute right-0 bottom-0 h-6 w-6 rounded-br-[2px] border-r-2 border-b-2 border-white/80" />
            </div>
          ) : null}

          {/* Loading State */}
          {isStarting && !isReady && !errorMessage ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 px-6 text-center">
              <Loader2 className="h-5 w-5 animate-spin text-white/80" />
              <p className="text-xs font-medium text-[#b5bcc8]">Starting camera…</p>
            </div>
          ) : null}

          {/* Graceful Error State */}
          {errorMessage ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] text-[#c7cdd8]">
                <CameraOff className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-[#f4f5f7]">Camera unavailable</p>
              <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#9ca3b2]">
                {errorMessage}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleRetry}
                  className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/[0.14] bg-white/[0.08] px-3.5 text-xs font-medium text-[#f4f5f7] transition-colors hover:bg-white/[0.14]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Try Again
                </button>
                {onFallbackSelectFile ? (
                  <button
                    type="button"
                    onClick={handleFallbackSelect}
                    className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#f4f5f7] px-3.5 text-xs font-medium text-[#0b0d10] transition-colors hover:bg-white"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Select Photo from Device
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        {/* Tactile Shutter Bar */}
        <div className="flex items-center justify-between gap-3 border-t border-[#e2e6ee] bg-[#fafbfc] px-4 py-3.5 sm:px-5 dark:border-white/[0.08] dark:bg-[#111318]">
          <div className="flex flex-1 items-center">
            {onFallbackSelectFile ? (
              <button
                type="button"
                onClick={handleFallbackSelect}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#5c6472] transition-colors hover:bg-black/[0.05] hover:text-[#111318] dark:text-[#8f97a6] dark:hover:bg-white/[0.07] dark:hover:text-[#f4f5f7]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">From Device</span>
              </button>
            ) : (
              <span className="hidden text-xs text-[#64748b] sm:inline dark:text-[#8f97a6]">
                Align document inside brackets
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleCapture}
            disabled={!isReady || isCapturing || Boolean(errorMessage)}
            title="Capture photo"
            aria-label="Capture photo"
            className="group inline-flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[#111318]/25 bg-white p-[3px] shadow-[0_2px_10px_rgba(15,23,42,0.12)] transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/30 dark:bg-[#161920] dark:shadow-[0_4px_16px_rgba(0,0,0,0.45)]"
          >
            <span className="flex h-full w-full items-center justify-center rounded-full bg-[#111318] text-white transition-colors group-hover:bg-[#232834] dark:bg-[#f4f5f7] dark:text-[#0b0d10] dark:group-hover:bg-white">
              {isCapturing ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Camera className="h-5 w-5" />
              )}
            </span>
          </button>

          <div className="flex flex-1 items-center justify-end">
            <span className="text-[11px] font-medium text-[#64748b] dark:text-[#8f97a6]">
              {facingMode === "environment" ? "Rear lens" : "Front lens"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
