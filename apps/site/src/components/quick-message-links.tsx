import { Camera as Instagram, MessageCircle, ArrowUpRight } from "lucide-react";
import { brand } from "../content/brand";

export function QuickMessageLinks({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`quick-message-links${compact ? " quick-message-links--compact" : ""}`}
    >
      <a
        className="button-primary"
        href={`https://ig.me/m/${brand.instagram}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Instagram size={17} aria-hidden="true" />
        Message on Instagram
        <ArrowUpRight size={16} aria-hidden="true" />
      </a>
      {brand.facebookUrl && (
        <a
          className="button-secondary"
          href={brand.facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-channel="facebook"
        >
          <MessageCircle size={17} aria-hidden="true" />
          Message on Facebook
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
