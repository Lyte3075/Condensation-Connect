import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import Modal from "@/components/cc/Modal";

// Pick a server sticker to send as a message.
export default function StickerPickerModal({ open, onClose, onPick, serverId }) {
  const [stickers, setStickers] = useState(null);

  useEffect(() => {
    if (!open) return;
    setStickers(null);
    if (!serverId) {
      setStickers([]);
      return;
    }
    base44.entities.Sticker
      .filter({ server_id: serverId }, "created_date", 100)
      .then(setStickers)
      .catch(() => setStickers([]));
  }, [open, serverId]);

  const packs = (stickers || []).reduce((acc, st) => {
    const key = st.pack?.trim() || "General";
    (acc[key] = acc[key] || []).push(st);
    return acc;
  }, {});

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Send a sticker"
      subtitle="Stickers added by the server owner."
      maxWidth="max-w-sm"
    >
      {stickers === null ? (
        <div className="flex justify-center py-8">
          <div className="w-7 h-7 border-4 border-[var(--cc-border)] border-t-[var(--cc-accent)] rounded-full animate-spin" />
        </div>
      ) : stickers.length === 0 ? (
        <p className="text-sm text-[var(--cc-muted)] text-center py-6">
          No stickers in this server yet. Server owners can add them in server settings.
        </p>
      ) : (
        <div className="max-h-[60vh] overflow-y-auto space-y-4">
          {Object.entries(packs).map(([pack, list]) => (
            <div key={pack}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--cc-muted)] mb-1.5">
                {pack}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {list.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => onPick(st)}
                    title={st.name}
                    className="rounded-xl bg-[var(--cc-input)] border border-[var(--cc-border)] hover:border-[var(--cc-accent)] p-1.5 flex items-center justify-center"
                  >
                    <img src={st.image_url} alt={st.name} className="w-14 h-14 object-contain" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}