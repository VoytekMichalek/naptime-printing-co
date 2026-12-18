import { Camera } from "lucide-react";
export function PhotoPlaceholder({ name }: { name?: string }) {
  return (
    <div
      className={`photo-placeholder ${name?.includes("Dog") ? "placeholder-lilac" : "placeholder-peach"}`}
    >
      <div className="placeholder-medallion" aria-hidden="true">
        <Camera size={40} strokeWidth={1.3} />
      </div>
      <span className="placeholder-note">Photos coming soon</span>
    </div>
  );
}
