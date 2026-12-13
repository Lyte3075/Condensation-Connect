import React, { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import Modal from "@/components/cc/Modal";
import { Upload } from "lucide-react";

const EMOJIS = [
  "👍", "👎", "❤️", "😂", "😮", "😢", "😡", "🎉",
  "🔥", "💯", "👏", "🙏", "😎", "🥳", "😍", "🤔",
  "😭", "🤯", "🫡", "✨", "⚡", "🍕", "🍔", "🐸",
  "🐱", "🐶", "🦄", "👻", "💀", "🤖", "🌈", "⭐",
  "🌟", "🍀", "🎁", "🚀", "🎮", "🎧", "☕", "❄️",
  "☀️", "🌙", "💜", "💚", "🧠", "👀", "🥺", "😤",
];

// Pick a reaction: any emoji, a server sticker, or a custom/uploaded image.
export default function ReactionPicker({ open, onClose, onPick, serverId }) {
  const [stickers, setStickers] = useState([]);
  const [url, setUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open || !serverId) return;
    setStickers([]);
    base44.entities.Sticker
      .filter({ server_id: serverId }, "created_date", 100)
      .then(setStickers)
      .catch(() => setStickers([]));
  }, [open, serverId]);

  const pick = (r) => {
    onPick(r);
    onClose();
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      pick({ key: file_url, kind: "image", url: file_url, name: file.name });
    } finally {
      setUploading(false);
    }
  };

  const validUrl = /^https?:\/\//.test(url.trim());

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a reaction"
      subtitle="Any emoji, sticker, or image."
      maxWidth="max-w-sm"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-8 gap-1">
          {EMOJIS.map((em) => (
            <button
              key={em}
              onClick={() => pick({ key: em, kind: "emoji" })}
              className="w-9 h-9 rounded-lg hover:bg-[var(--cc-hover)] text-xl flex items-center justify-center"
            >
              {em}
            </button>
          ))}
        </div>

        {serverId && stickers.length > 0 && (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--cc-muted)] mb-2">
              Server stickers
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {stickers.map((st) => (
                <button
                  key={st.id}
                  onClick={() => pick({ key: st.image_url, kind: "image", url: st.image_url, name: st.name })}
                  title={st.name}
                  className="w-11 h-11 rounded-xl bg-[var(--cc-input)] border border-[var(--cc-border)] hover:border-[var(--cc-accent)] flex items-center justify-center overflow-hidden"
                >
                  <img src={st.image_url} alt={st.name} className="w-9 h-9 object-contain" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--cc-muted)] mb-2">
            Custom image
          </div>
          <div className="flex gap-2">
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste an image URL"
              className="flex-1 h-9 px-3 rounded-lg bg-[var(--cc-input)] border border-[var(--cc-border)] text-[var(--cc-text)] text-base md:text-sm outline-none focus:border-[var(--cc-accent)]"
            />
            <button
              onClick={() => validUrl && pick({ key: url.trim(), kind: "image", url: url.trim(), name: "image" })}
              disabled={!validUrl}
              className="px-3 h-9 rounded-lg bg-[var(--cc-accent)] text-black text-sm font-medium disabled:opacity-50"
            >
              Use
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              title="Upload an image"
              className="px-3 h-9 rounded-lg bg-[var(--cc-hover)] text-[var(--cc-text)] text-sm font-medium flex items-center gap-1.5 disabled:opacity-60"
            >
              <Upload className="w-4 h-4" /> {uploading ? "…" : "Upload"}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
          </div>
        </div>
      </div>
    </Modal>
  );
}