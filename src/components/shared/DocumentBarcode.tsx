import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrCodeSvg({ value, size = 84 }: { value: string; size?: number }) {
  const [svgHtml, setSvgHtml] = useState<string>('');

  useEffect(() => {
    let active = true;
    void QRCode.toString(value, {
      type: 'svg',
      width: size,
      margin: 1,
      color: { dark: '#101828', light: '#FFFFFF' },
    })
      .then((svg) => {
        if (active) setSvgHtml(svg);
      })
      .catch(() => {
        if (active) setSvgHtml('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!svgHtml) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded border border-border bg-white text-[10px] font-mono text-slate-500"
      >
        QR
      </div>
    );
  }

  return (
    <div
      aria-label={`QR code for ${value}`}
      className="inline-block rounded bg-white p-1"
      dangerouslySetInnerHTML={{ __html: svgHtml }}
    />
  );
}

export function LinearBarcodeSvg({ code }: { code: string }) {
  const chars = code.split('');
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 4;

  chars.forEach((ch, idx) => {
    const val = ch.charCodeAt(0);
    const widths = [
      (val % 3) + 1,
      ((val >> 2) % 2) + 1,
      ((val >> 4) % 3) + 1,
      (idx % 2) + 1,
    ];
    widths.forEach((w, barIdx) => {
      if (barIdx % 2 === 0) {
        bars.push({ x: cursor, w });
      }
      cursor += w + 1;
    });
  });

  const totalWidth = Math.max(120, cursor + 4);

  return (
    <div className="inline-flex flex-col items-center">
      <svg
        width={totalWidth}
        height={32}
        viewBox={`0 0 ${totalWidth} 32`}
        className="bg-white"
        aria-label={`Barcode ${code}`}
      >
        {bars.map((b, i) => (
          <rect key={i} x={b.x} y={2} width={b.w} height={28} fill="#101828" />
        ))}
      </svg>
      <span className="mt-0.5 font-mono text-[10px] tracking-widest text-slate-700">{code}</span>
    </div>
  );
}
