import { base44 } from "@/api/base44Client";

// Trigger a browser download for an attachment URL.
export function downloadUrl(url, name) {
  if (!url) return;
  const a = document.createElement("a");
  a.href = url;
  a.download = name || "download";
  a.target = "_blank";
  a.rel = "noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// Add / remove the current user's reaction on a message.
// reaction: { key, kind: "emoji" | "image", url, name }
export async function toggleMessageReaction(msg, meId, reaction) {
  if (!msg || msg.pending) return;
  const list = msg.reactions || [];
  const existing = list.find((r) => r.key === reaction.key);
  let next;
  if (!existing) {
    next = [
      ...list,
      {
        key: reaction.key,
        kind: reaction.kind || "emoji",
        url: reaction.url || "",
        name: reaction.name || "",
        user_ids: [meId],
      },
    ];
  } else if (existing.user_ids?.includes(meId)) {
    next = list
      .map((r) => (r.key === reaction.key ? { ...r, user_ids: r.user_ids.filter((u) => u !== meId) } : r))
      .filter((r) => r.user_ids.length > 0);
  } else {
    next = list.map((r) =>
      r.key === reaction.key ? { ...r, user_ids: [...(r.user_ids || []), meId] } : r
    );
  }
  await base44.entities.Message.update(msg.id, { reactions: next });
}