"use client";

import { useEffect, useId, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";

interface QrScannerProps {
  onScan: (ticketCode: string) => void;
  onError?: (message: string) => void;
  onClose: () => void;
}

export function QrScanner({ onScan, onError, onClose }: QrScannerProps) {
  const regionId = useId().replace(/:/g, "");
  const containerId = `qr-reader-${regionId}`;
  const scannedRef = useRef(false);

  useEffect(() => {
    let active = true;
    const scanner = new Html5Qrcode(containerId);

    scanner
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          if (!active || scannedRef.current) return;
          scannedRef.current = true;
          onScan(decodedText.trim());
          scanner.stop().catch(() => {});
        },
        () => {
          // Ignore per-frame decode misses
        }
      )
      .catch((err) => {
        if (!active) return;
        onError?.(
          err instanceof Error
            ? `Camera unavailable: ${err.message}`
            : "Camera unavailable. Paste the ticket UUID instead."
        );
      });

    return () => {
      active = false;
      if (scanner.isScanning) {
        scanner.stop().catch(() => {});
      }
    };
  }, [containerId, onScan, onError]);

  return (
    <div className="space-y-2 rounded-xl border border-[#1B2340]/20 bg-[#FAFBFD] p-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-[#1B2340]">Point camera at student QR ticket</p>
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-semibold text-[#B93A32] hover:underline"
        >
          Close camera
        </button>
      </div>
      <div id={containerId} className="overflow-hidden rounded-lg bg-black/5" />
    </div>
  );
}
