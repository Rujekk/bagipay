'use client';

import { useEffect, useState } from 'react';
import QRCodeLib from 'qrcode';

/** Renders a QR code for `value` as an <img> (data URL generated locally). */
export default function QrImage({
  value,
  size = 192,
  label,
}: {
  value: string;
  size?: number;
  label?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCodeLib.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: { dark: '#0b1526', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setSrc(null);
      });
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!src) {
    return (
      <div
        className="skeleton"
        style={{ width: size, height: size }}
        aria-label={label ?? 'QR code loading'}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      width={size}
      height={size}
      alt={label ?? 'QR code'}
      className="rounded-xl border border-black/10 bg-white p-1"
    />
  );
}
