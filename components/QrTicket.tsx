"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

interface QrTicketProps {
  ticketCode: string;
  eventTitle: string;
  status: string;
  checkedInAt: string | null;
}

export function QrTicket({ ticketCode, eventTitle, status, checkedInAt }: QrTicketProps) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    QRCode.toDataURL(ticketCode, {
      width: 200,
      margin: 1,
      color: { dark: "#1B2340", light: "#FFFFFF" },
    })
      .then(setDataUrl)
      .catch(() => setDataUrl(""));
  }, [ticketCode]);

  return (
    <div className="rounded-xl border-2 border-dashed border-[#1B2340] bg-white p-4 text-center">
      <div className="mb-2 inline-block rounded-full bg-[#17795A]/10 px-3 py-1 text-xs font-semibold text-[#17795A]">
        {checkedInAt ? "Checked in" : status === "confirmed" ? "Confirmed ticket" : status}
      </div>
      <p className="font-display text-base font-bold text-[#1B2340]">{eventTitle}</p>
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`QR ticket for ${eventTitle}`}
          className="mx-auto my-3 h-40 w-40 rounded-lg border border-[#1B2340]/15"
        />
      ) : (
        <div className="mx-auto my-3 flex h-40 w-40 items-center justify-center rounded-lg bg-[#FAFBFD] text-xs text-[#1B2340]/60">
          Generating QR…
        </div>
      )}
      <p className="font-mono text-xs text-[#1B2340]/70 break-all">{ticketCode}</p>
    </div>
  );
}
