import React, { useCallback, useEffect, useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { ChevronLeft, Send, Users, Settings, Search, Paperclip, X, Loader2, Phone, MessageSquareReply, Sticker } from "lucide-react";
import MessageItem from "@/components/cc/MessageItem";
import { Image } from "@/components/ui/image";
import { BACKGROUNDS, createNotification } from "@/lib/ccUtils";
import { usePullToRefresh } from "@/lib/usePullToRefresh";
import { toggleMessageReaction } from "@/lib/messageActions";
import ReactionPicker from "@/components/cc/ReactionPicker";
import StickerPickerModal from "@/components/cc/StickerPickerModal";
import ForwardMessageModal from "@/components/cc/ForwardMessageModal";

export default function ChatView({ channel, title, subtitle, me, chatBg, onBack, onToggleMembers, canManageChannel, canSend = true, variant = "full", onToggleCall }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [reactTarget, setReactTarget] = useState(null);
  const [forwardTarget, setForwardTarget] = useState(null);
  const [stickerOpen, setStickerOpen] = useState(false);
  const fileRef = useRef(null);
  const channelIdRef = useRef(channel.id);
  const countRef = useRef(0);

  useEffect(() => {
    channelIdRef.current = channel.id;
  }, [channel.id]);

  const fetchMessages = useCallback(async () => {
    const msgs = await base44.entities.Message.filter({ channel_id: channel.id }, "-created_date", 200);
    setMessages(msgs.reverse());
  }, [channel.id]);

  const { ref: scrollRef, pull, refreshing: refreshingMsgs } = usePullToRefresh(fetchMessages);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setReplyTo(null);
    setReactTarget(null);
    setForwardTarget(null);
    setStickerOpen(false);
    fetchMessages().finally(() => {
      if (active) setLoading(false);
    });
    const unsub = base44.entities.Message.subscribe((event) => {
      if (event.data?.channel_id !== channelIdRef.current) return;
      if (event.type === "create") {
        setMessages((prev) => (prev.some((m) => m.id === event.data.id) ? prev : [...prev, event.data]));
      } else if (event.type === "delete") {
        setMessages((prev) => prev.filter((m) => m.id !== event.data.id));
      } else if (event.type === "update") {
        setMessages((prev) => prev.map((m) => (m.id === event.data.id ? event.data : m)));
      }
    });
    return () => {
      active = false;
      unsub && unsub();
    };
  }, [channel.id]);

  useEffect(() => {
    const grew = messages.length > countRef.current;
    countRef.current = messages.length;
    if (grew && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  const send = async (e) => {
    e?.preventDefault();
    const content = text.trim();
    if ((!content && !pendingFile) || uploading) return;
    setText("");
    const replySnapshot = replyTo
      ? {
          id: replyTo.id,
          author_username: replyTo.author_username,
          content: (replyTo.content || "").slice(0, 140),
          sticker_url: replyTo.sticker_url || "",
        }
      : null;
    setReplyTo(null);
    let attachments = [];
    if (pendingFile) {
      setUploading(true);
      try {
        const { file_url } = await base44.integrations.Core.UploadFile({ file: pendingFile.file });
        attachments = [{ url: file_url, name: pendingFile.name, kind: pendingFile.kind }];
      } finally {
        setUploading(false);
        setPendingFile(null);
      }
    }
    // Optimistic send: show the message instantly (dimmed), swap in the real
    // record once the backend confirms.
    const optimisticId = `local-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: optimisticId,
        channel_id: channel.id,
        author_id: me.id,
        author_username: me.username,
        author_avatar: me.avatar,
        content,
        attachments,
        reply_to: replySnapshot,
        pending: true,
        created_date: new Date().toISOString(),
      },
    ]);
    try {
      const created = await base44.entities.Message.create({
        channel_id: channel.id,
        author_id: me.id,
        author_username: me.username,
        author_avatar: me.avatar,
        content,
        attachments,
        reply_to: replySnapshot,
      });
      setMessages((prev) => {
        const rest = prev.filter((m) => m.id !== optimisticId);
        return created && !rest.some((m) => m.id === created.id) ? [...rest, created] : rest;
      });
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setText(content);
      throw err;
    }

    // notify anyone @mentioned in this message
    const tokens = [...new Set((content.match(/@([a-zA-Z0-9_.]{2,20})/g) || []).map((t) => t.slice(1).toLowerCase()))]
      .filter((t) => t !== me.username?.toLowerCase());
    for (const t of tokens) {
      const p = (await base44.entities.Profile.filter({ username: t }, "-created_date", 1))[0];
      if (p && p.user_id !== me.id) {
        await createNotification({
          user_id: p.user_id,
          type: "mention",
          actor_username: me.username,
          actor_avatar: me.avatar,
          title: "You were mentioned",
          body: `@${me.username} in ${channel.type === "text" ? "#" + title : title}: ${content.slice(0, 100)}`,
          channel_id: channel.id,
          server_id: channel.server_id || "",
        });
      }
    }
  };

  const sendSticker = async (st) => {
    await base44.entities.Message.create({
      channel_id: channel.id,
      author_id: me.id,
      author_username: me.username,
      author_avatar: me.avatar,
      content: "",
      sticker_url: st.image_url,
      sticker_name: st.name,
      attachments: [],
    });
  };

  const deleteMessage = async (m) => {
    if (!window.confirm("Delete this message?")) return;
    setMessages((prev) => prev.filter((x) => x.id !== m.id));
    await base44.entities.Message.delete(m.id);
  };

  const q = search.trim().toLowerCase();
  const visible = q ? messages.filter((m) => (m.content || "").toLowerCase().includes(q)) : messages;

  const bg = BACKGROUNDS.find((b) => b.id === chatBg) || BACKGROUNDS[0];
  const customBg = /^https?:\/\//.test(chatBg || "") ? chatBg : null;
  const isVideo = /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(customBg || "");

  return (
    <div
      className={
        variant === "call"
          ? "h-[38%] md:h-[42%] flex flex-col min-w-0 border-t border-[var(--cc-border)]"
          : "flex-1 flex flex-col min-w-0 h-full"
      }
    >
      {variant === "full" && (
      <div className="min-h-14 cc-safe-top flex items-center gap-3 px-3 border-b border-[var(--cc-border)] bg-[var(--cc-sidebar)]">
        <button
          onClick={() => setSearchOpen((o) => !o)}
          title="Search messages"
          className="p-1.5 text-[var(--cc-muted)] hover:text-[var(--cc-text)] hover:bg-[var(--cc-hover)] rounded-lg"
        >
          <Search className="w-5 h-5" />
        </button>
        <button onClick={onBack} className="md:hidden text-[var(--cc-muted)] hover:text-[var(--cc-text)]">
          <ChevronLeft className="w-5 h-5" />
        </button>
        {channel.type === "text" && <span className="text-[var(--cc-accent)] font-semibold">#</span>}
        <div className="min-w-0">
          <div className="font-semibold text-[var(--cc-text)] truncate">{title}</div>
          <div className="text-xs text-[var(--cc-muted)] truncate">{subtitle}</div>
        </div>
        {canManageChannel && (
          <Link
            to={`/channel-settings?channel=${channel.id}`}
            title="Channel settings"
            className="ml-auto p-1.5 text-[var(--cc-muted)] hover:text-[var(--cc-text)] hover:bg-[var(--cc-hover)] rounded-lg"
          >
            <Settings className="w-5 h-5" />
          </Link>
        )}
        <button
          onClick={onToggleMembers}
          title="Toggle member list"
          className={`${canManageChannel ? "" : "ml-auto"} p-1.5 text-[var(--cc-muted)] hover:text-[var(--cc-text)] hover:bg-[var(--cc-hover)] rounded-lg`}
        >
          <Users className="w-5 h-5" />
        </button>
        {onToggleCall && (
          <button
            onClick={onToggleCall}
            title="Start a call"
            className="p-1.5 text-[var(--cc-muted)] hover:text-[var(--cc-accent)] hover:bg-[var(--cc-hover)] rounded-lg"
          >
            <Phone className="w-5 h-5" />
          </button>
        )}
      </div>
      )}

      {variant === "full" && searchOpen && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--cc-border)] bg-[var(--cc-sidebar)]">
          <Search className="w-4 h-4 text-[var(--cc-muted)] flex-shrink-0" />
          <input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search messages in ${title}`}
            className="flex-1 h-8 px-2 rounded-md bg-[var(--cc-input)] border border-[var(--cc-border)] text-base md:text-sm text-[var(--cc-text)] placeholder-[var(--cc-muted)] outline-none focus:border-[var(--cc-accent)]"
          />
          {q && (
            <span className="text-xs text-[var(--cc-muted)] whitespace-nowrap">
              {visible.length} result{visible.length === 1 ? "" : "s"}
            </span>
          )}
          <button
            onClick={() => {
              setSearch("");
              setSearchOpen(false);
            }}
            className="p-1 text-[var(--cc-muted)] hover:text-[var(--cc-text)]"
            title="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="relative flex-1 min-h-0" style={bg.style}>
        {customBg && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {isVideo ? (
              <video
                src={customBg}
                autoPlay
                loop
                muted
                playsInline
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <Image src={customBg} alt="" className="absolute inset-0 w-full h-full" fittingType="fill" />
            )}
            <div className="absolute inset-0 bg-black/40" />
          </div>
        )}
        {(pull > 0 || refreshingMsgs) && (
          <div
            className="absolute top-2 left-1/2 z-10 pointer-events-none text-[var(--cc-muted)]"
            style={{
              transform: `translate(-50%, ${Math.max(pull, refreshingMsgs ? 12 : 0)}px)`,
              opacity: refreshingMsgs ? 1 : Math.min(pull / 48, 1),
            }}
          >
            <Loader2 className={`w-5 h-5 ${refreshingMsgs ? "animate-spin text-[var(--cc-accent)]" : ""}`} />
          </div>
        )}
        <div ref={scrollRef} className="absolute inset-0 overflow-y-auto py-3">
          {loading ? (
            <div className="flex items-center justify-center h-full text-[var(--cc-muted)] text-sm">
              Loading messages…
            </div>
          ) : messages.length === 0 ? (
            <div className="flex items-center justify-center h-full text-[var(--cc-muted)] text-sm">
              No messages yet. Say hi!
            </div>
          ) : visible.length === 0 ? (
            <div className="flex items-center justify-center h-full text-[var(--cc-muted)] text-sm">
              No messages match "{search.trim()}".
            </div>
          ) : (
            visible.map((m) => (
              <MessageItem
                key={m.id}
                msg={m}
                highlight={q || null}
                meId={me.id}
                onReply={setReplyTo}
                onReact={setReactTarget}
                onForward={setForwardTarget}
                onDelete={deleteMessage}
              />
            ))
          )}
        </div>
      </div>

      <form
        onSubmit={send}
        className="p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] border-t border-[var(--cc-border)] bg-[var(--cc-sidebar)]"
      >
        {replyTo && (
          <div className="flex items-center gap-2 mb-2 px-3 py-1.5 rounded-lg bg-[var(--cc-surface)] border border-[var(--cc-border)]">
            <MessageSquareReply className="w-3.5 h-3.5 text-[var(--cc-accent)] flex-shrink-0" />
            <span className="text-xs text-[var(--cc-muted)] truncate flex-1">
              Replying to <span className="text-[var(--cc-text)] font-medium">@{replyTo.author_username}</span>
            </span>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="p-0.5 text-[var(--cc-muted)] hover:text-[var(--cc-text)]"
              title="Cancel reply"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {pendingFile && (
          <div className="flex items-center gap-2 mb-2 px-3 py-2 rounded-lg bg-[var(--cc-surface)] border border-[var(--cc-border)]">
            <Paperclip className="w-4 h-4 text-[var(--cc-accent)] flex-shrink-0" />
            <span className="text-xs text-[var(--cc-text)] truncate flex-1">{pendingFile.name}</span>
            <button
              type="button"
              onClick={() => setPendingFile(null)}
              className="p-1 text-[var(--cc-muted)] hover:text-[var(--cc-text)]"
              title="Remove attachment"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-2 bg-[var(--cc-input)] rounded-xl px-3 py-2 border border-[var(--cc-border)] focus-within:border-[var(--cc-accent)]">
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "file";
              setPendingFile({ file, name: file.name, kind });
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={!canSend}
            title="Attach an image, GIF, video, or file"
            className="text-[var(--cc-muted)] hover:text-[var(--cc-text)] disabled:opacity-40 flex-shrink-0"
          >
            <Paperclip className="w-5 h-5" />
          </button>
          {channel.server_id && (
            <button
              type="button"
              onClick={() => setStickerOpen(true)}
              disabled={!canSend}
              title="Send a sticker"
              className="text-[var(--cc-muted)] hover:text-[var(--cc-text)] disabled:opacity-40 flex-shrink-0"
            >
              <Sticker className="w-5 h-5" />
            </button>
          )}
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={!canSend}
            placeholder={
              canSend
                ? `Message ${channel.type === "text" ? "#" + title : title}`
                : "Only server admins can post here"
            }
            className="flex-1 bg-transparent outline-none text-[var(--cc-text)] placeholder-[var(--cc-muted)] text-base md:text-sm disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={(!text.trim() && !pendingFile) || !canSend || uploading}
            className="text-[var(--cc-accent)] disabled:opacity-40"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </form>

      <ReactionPicker
        open={!!reactTarget}
        onClose={() => setReactTarget(null)}
        serverId={channel.server_id || ""}
        onPick={(r) => {
          if (reactTarget) toggleMessageReaction(reactTarget, me.id, r);
          setReactTarget(null);
        }}
      />
      <StickerPickerModal
        open={stickerOpen}
        onClose={() => setStickerOpen(false)}
        serverId={channel.server_id || ""}
        onPick={(st) => {
          sendSticker(st);
          setStickerOpen(false);
        }}
      />
      <ForwardMessageModal
        open={!!forwardTarget}
        onClose={() => setForwardTarget(null)}
        message={forwardTarget}
        me={me}
      />
    </div>
  );
}