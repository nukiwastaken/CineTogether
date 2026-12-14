"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "./ui";

const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function BannerCropper({ image, onApply, onCancel }: {
  image: ImageBitmap;
  onApply: (value: string) => void;
  onCancel: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0.5, y: 0.5 });
  const [error, setError] = useState("");
  const width = Math.min(image.width, image.height * 4) / zoom;
  const height = width / 4;
  const overflowX = image.width - width;
  const overflowY = image.height - height;

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(image, overflowX * position.x, overflowY * position.y, width, height, 0, 0, 1600, 400);
  }, [image, width, height, overflowX, overflowY, position]);

  return <div className="space-y-3 rounded-2xl border border-line p-3">
    <p className="text-sm font-semibold">Выберите видимую область</p>
    <p id="banner-crop-help" className="text-xs text-muted">Перетаскивайте изображение мышью или пальцем. Масштаб и положение также можно настроить ползунками.</p>
    <canvas ref={canvas} width={1600} height={400} aria-label="Предпросмотр кадрирования баннера" aria-describedby="banner-crop-help"
      className="block aspect-[4/1] w-full touch-none cursor-grab rounded-xl bg-bg active:cursor-grabbing"
      onPointerDown={(event) => {
        if (drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: position.x, top: position.y };
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (!start || start.id !== event.pointerId) return;
        const scale = width / event.currentTarget.getBoundingClientRect().width;
        setPosition({
          x: overflowX > 0 ? clamp(start.left - (event.clientX - start.x) * scale / overflowX) : 0.5,
          y: overflowY > 0 ? clamp(start.top - (event.clientY - start.y) * scale / overflowY) : 0.5,
        });
      }}
      onPointerUp={(event) => { if (drag.current?.id === event.pointerId) drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }} />
    <label className="block text-xs text-muted">Масштаб · {zoom.toFixed(1)}×
      <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(event) => setZoom(Number(event.target.value))} className="mt-2 block w-full accent-accent-fg" />
    </label>
    <div className="grid grid-cols-2 gap-4">
      {(["x", "y"] as const).map((axis) => <label key={axis} className="block text-xs text-muted">{axis === "x" ? "По горизонтали" : "По вертикали"}
        <input type="range" min={0} max={1} step={0.001} value={position[axis]} disabled={(axis === "x" ? overflowX : overflowY) < 0.001} onChange={(event) => setPosition((current) => ({ ...current, [axis]: Number(event.target.value) }))} className="mt-2 block w-full accent-accent-fg disabled:opacity-40" />
      </label>)}
    </div>
    {error && <p role="alert" className="text-sm text-love">{error}</p>}
    <div className="flex flex-wrap justify-end gap-2">
      <Button type="button" variant="ghost" onClick={onCancel}>Отмена кадрирования</Button>
      <Button type="button" onClick={() => {
        const ctx = canvas.current?.getContext("2d");
        if (!ctx || !canvas.current) { setError("Не удалось обработать изображение."); return; }
        // Draw synchronously so the exported crop always matches the latest controls.
        ctx.drawImage(image, overflowX * position.x, overflowY * position.y, width, height, 0, 0, 1600, 400);
        const value = canvas.current.toDataURL("image/webp", 0.85);
        if (value.length > 800000) { setError("Изображение слишком большое. Выберите другую область или другое изображение."); return; }
        onApply(value);
      }}>Применить</Button>
    </div>
  </div>;
}
