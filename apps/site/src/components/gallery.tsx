"use client";
import { useState } from "react";
import type { ProductImage } from "@naptime/shared";
import { PhotoPlaceholder } from "./photo-placeholder";
export function Gallery({
  images,
  name,
}: {
  images: ProductImage[];
  name?: string;
}) {
  const [selected, setSelected] = useState(0);
  const image = images[selected] ?? images[0];
  return (
    <div>
      {image ? (
        <div className="aspect-square overflow-hidden rounded-[28px] bg-[#eee8e0]">
          <img
            src={image.url}
            alt={image.alt}
            width={900}
            height={900}
            className="h-full w-full object-contain"
          />
        </div>
      ) : (
        <div className="aspect-square overflow-hidden rounded-[28px]">
          <PhotoPlaceholder name={name} />
        </div>
      )}
      <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
        {images.map((i, n) => (
          <button
            key={i.id}
            onClick={() => setSelected(n)}
            aria-label={`View photo ${n + 1}: ${i.alt}`}
            aria-pressed={n === selected}
            className={`size-20 shrink-0 overflow-hidden rounded-xl border-2 ${n === selected ? "border-[#68735a]" : "border-transparent"}`}
          >
            <img
              src={i.url}
              alt=""
              width={80}
              height={80}
              className="h-full w-full object-cover"
            />
          </button>
        ))}
      </div>
    </div>
  );
}
