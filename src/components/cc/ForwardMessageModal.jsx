import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import Modal from "@/components/cc/Modal";
import { Hash, Volume2, Users } from "lucide-react";

// Forward a message to any DM, group chat, or channel you belong to.
export default function ForwardMessageModal({ open, onClose, message, me }) {
  const [targets, setTargets] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open || !me) return;
    setDone(false);
    setTargets(null);
    (async () => {
      const [channels, servers] = await Promise.all([
        base44.entities.Channel.list("-created_date", 500),
        base44.entities.Server.list("-created_date", 200),
      ]);
      const myServers = servers.filter((s) => s.member_ids?.includes(me.id));
      const serverIds = new Set(myServers.map((s) => s.id));
      const dms = channels.filter(
        (c) => (c.type === "dm" || c.type === "group") && c.member_ids?.includes(me.id)
      );
      const serverChans = channels.filter(
        (c) => serverIds.has(c.server_id) && ["text", "voice", "stage"].includes(c.type)
      );
      setTargets({ dms, servers: myServers, serverChans });
    })();
  }, [open, me]);

  const forward = async (ch) => {
    if (!message || busyId) return;
    setBusyId(ch.id);
    try {
      await base44.entities.Message.create({
        channel_id: ch.id,
        author_id: me.id,
        author_username: me.username,
        author_avatar: me.avatar,
        content: message.content || "",
        attachments: message.attachments || [],
        sticker_url: message.sticker_url || "",
        sticker_name: message.sticker_name || "",
        forwarded_from: message.author_username || "",
      });
      setDone(true);
      setTimeout(onClose, 700);
    } finally {
      setBusyId(null);
    }
  };

  const Row = ({ ch, icon }) => (
    <button
      onClick={() => forward(ch)}
      disabled={busyId === ch.id || done}
      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[var(--cc-hover)] text-left disabled:opacity-60"
    >
      {icon}
      <span className="text-sm text-[var(--cc-text)] truncate flex-1">{ch.name || "Direct message"}</span>
      <span className="text-xs text-[var(--cc-muted)]">{busyId === ch.id ? "Sending…" : ""}</span>
    </button>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Forward message"
      subtitle="Pick where to send it."
      maxWidth="max-w-sm"
    >
      {targets === null ? (
        <div className="flex justify-center py-8">
          <div className="w-7 h-7 border-4 border-[var(--cc-border)] border-t-[var(--cc-accent)] rounded-full animate-spin" />
        </div>
      ) : done ? (
        <p className="text-sm text-[var(--cc-accent)] text-center py-6">Forwarded!</p>
      ) : (
        <div className="space-y-4">
          {targets.dms.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--cc-muted)] mb-1">
                Direct messages & groups
              </div>
              {targets.dms.map((c) => (
                <Row key={c.id} ch={c} icon={<Users className="w-4 h-4 text-[var(--cc-muted)] flex-shrink-0" />} />
              ))}
            </div>
          )}
          {targets.servers.map((sv) => {
            const chans = targets.serverChans.filter((c) => c.server_id === sv.id);
            if (!chans.length) return null;
            return (
              <div key={sv.id}>
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--cc-muted)] mb-1">
                  {sv.name}
                </div>
                {chans.map((c) => (
                  <Row
                    key={c.id}
                    ch={c}
                    icon={
                      c.type === "text" ? (
                        <Hash className="w-4 h-4 text-[var(--cc-muted)] flex-shrink-0" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-[var(--cc-muted)] flex-shrink-0" />
                      )
                    }
                  />
                ))}
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}