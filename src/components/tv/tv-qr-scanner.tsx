"use client";

import { useEffect, useRef, useState } from "react";
import { linkCodeFromQr } from "@/components/tv/pair-codes";

/** The part of the browser's BarcodeDetector this scanner uses; TypeScript's DOM types do not ship it yet. */
type Detector = { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type DetectorConstructor = new (options: { formats: string[] }) => Detector;

/** Why the camera could not start, in words the host can act on. */
function cameraError(error: unknown) {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Izin kamera ditolak. Izinkan kamera untuk situs ini di pengaturan browser, atau ketik kode dari TV.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "Kamera tidak ditemukan di perangkat ini. Ketik kode dari TV.";
  if (name === "NotReadableError") return "Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu coba lagi.";
  return "Kamera belum bisa dibuka. Ketik kode dari TV.";
}

/**
 * Scans the QR code on a waiting TV with the back camera and hands over the TV's link code. The browser asks for
 * camera permission when this opens; the stream stops as soon as a code is read or the scanner closes. Uses the
 * browser's BarcodeDetector when it has one and the small jsQR decoder otherwise. Cameras need HTTPS (or localhost).
 */
export function TvQrScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(() => typeof navigator !== "undefined" && !navigator.mediaDevices?.getUserMedia
    ? "Kamera hanya bisa dipakai lewat HTTPS. Ketik kode dari TV."
    : "");
  const [hint, setHint] = useState("");
  const onCodeRef = useRef(onCode);
  useEffect(() => { onCodeRef.current = onCode; }, [onCode]);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) return;
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      } catch (caught) {
        if (!stopped) setError(cameraError(caught));
        return;
      }
      const video = videoRef.current;
      if (stopped || !video) { stream.getTracks().forEach((track) => track.stop()); return; }
      video.srcObject = stream;
      await video.play().catch(() => undefined);

      const Native = (window as unknown as { BarcodeDetector?: DetectorConstructor }).BarcodeDetector;
      let detector: Detector | null = null;
      if (Native) { try { detector = new Native({ formats: ["qr_code"] }); } catch { detector = null; } }
      const jsQR = detector ? null : (await import("jsqr")).default;

      const read = async (): Promise<string | null> => {
        if (video.readyState < video.HAVE_ENOUGH_DATA || !video.videoWidth) return null;
        if (detector) return (await detector.detect(video))[0]?.rawValue ?? null;
        if (!jsQR || !context) return null;
        // A smaller frame keeps the fallback decoder fast on older phones; a TV's QR code still fills plenty of it.
        const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        return jsQR(image.data, image.width, image.height, { inversionAttempts: "dontInvert" })?.data ?? null;
      };

      const tick = async () => {
        if (stopped) return;
        const text = await read().catch(() => null);
        if (stopped) return;
        if (text) {
          const code = linkCodeFromQr(text, window.location.origin);
          if (code) { stopped = true; stream?.getTracks().forEach((track) => track.stop()); onCodeRef.current(code); return; }
          setHint("Itu bukan QR dari layar TV PartyQuest. Arahkan kamera ke QR di TV.");
        }
        frame = window.setTimeout(() => void tick(), 180);
      };
      void tick();
    }

    void start();
    return () => {
      stopped = true;
      window.clearTimeout(frame);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return <div className="tv-scan">
    {error ? <p className="tv-scan-error" role="alert">{error}</p> : <>
      <div className="tv-scan-view">
        <video ref={videoRef} className="tv-scan-video" muted playsInline aria-label="Tampilan kamera untuk memindai QR di TV" />
        <span className="tv-scan-target" aria-hidden="true" />
      </div>
      <p className="tv-scan-hint" role="status">{hint || "Arahkan kamera ke QR di layar TV."}</p>
    </>}
    <button type="button" className="tv-link-alt" onClick={onClose}>Tutup kamera</button>
  </div>;
}
