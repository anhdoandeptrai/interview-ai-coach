import { BaseLayout } from "@cas/common-ui";
import {
  Avatar,
  AvatarFallback,
  Button,
  Card,
  Field,
  Input,
  Separator,
  Spinner,
  Textarea,
} from "@cas/common-ui/shadcn";
import {
  ArrowLeft01Icon,
  Cancel01Icon,
  ImageAdd01Icon,
  SentIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type {
  Conversation,
  Message,
  MessageAttachment,
} from "@interview/contracts";
import {
  useWorkspaceRefreshListener,
  WorkspaceLoading,
} from "@interview/design-system";
import type { CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "../../i18n";
import { api } from "../../infrastructure/apiClient";
const inboxColors = {
  canvas: "var(--background)",
  panel: "var(--card)",
  panelRaised: "var(--muted)",
  border: "var(--border)",
  text: "var(--foreground)",
  muted: "var(--muted-foreground)",
  outgoing: "var(--primary)",
  selected: "var(--accent)",
  avatar: "var(--accent)",
  avatarText: "var(--primary)",
};
const maxChatImages = 4;
const maxChatImageBytes = 8 * 1024 * 1024;
type SelectedImage = {
  file: File;
  previewUrl: string;
};
type Props = {
  token: string;
  userId: string;
  initialConversationId?: string | null;
};
export function Inbox({ token, userId, initialConversationId }: Props) {
  const { t, locale } = useTranslation();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const initialConversationRef = useRef(initialConversationId);
  const conversationsRef = useRef<Conversation[]>([]);
  const mountedInitialRef = useRef(false);
  const selectedIdRef = useRef<string | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const selectedImagesRef = useRef<SelectedImage[]>([]);
  const messageScrollerRef = useRef<HTMLDivElement | null>(null);
  const isNearLatestMessageRef = useRef(true);
  const forceScrollToLatestRef = useRef(false);
  useEffect(() => {
    selectedImagesRef.current = selectedImages;
  }, [selectedImages]);
  useEffect(
    () => () => {
      for (const image of selectedImagesRef.current)
        URL.revokeObjectURL(image.previewUrl);
    },
    [],
  );
  const loadConversations = useCallback(async () => {
    try {
      setError(null);
      const items = await api.conversations(token);
      setConversations(items);
      setSelected((current) => {
        const requested = initialConversationRef.current
          ? items.find((item) => item.id === initialConversationRef.current)
          : undefined;
        if (requested) {
          initialConversationRef.current = null;
          return requested;
        }
        return current && items.some((item) => item.id === current.id)
          ? (items.find((item) => item.id === current.id) ?? current)
          : null;
      });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("common-something-went-wrong"),
      );
    } finally {
      setLoading(false);
    }
  }, [t, token]);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);
  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);
  useEffect(() => {
    if (!mountedInitialRef.current) {
      mountedInitialRef.current = true;
      return;
    }
    if (!initialConversationId) return;
    initialConversationRef.current = initialConversationId;
    const existing = conversationsRef.current.find(
      (item) => item.id === initialConversationId,
    );
    if (existing) {
      initialConversationRef.current = null;
      setSelected(existing);
    } else {
      void loadConversations();
    }
  }, [initialConversationId, loadConversations]);
  const selectedId = selected?.id;
  selectedIdRef.current = selectedId;
  const canMarkSelectedRead = () =>
    document.visibilityState === "visible" && document.hasFocus();
  const refreshSelectedMessages = useCallback(async () => {
    if (!selectedId) return;
    const targetId = selectedId;
    try {
      const items = await api.messages(token, targetId);
      if (selectedIdRef.current !== targetId) return;
      setMessages(items);
      const hasUnreadIncoming = items.some(
        (message) => message.senderId !== userId && !message.readAt,
      );
      if (hasUnreadIncoming && canMarkSelectedRead()) {
        void api.markConversationRead(token, targetId).catch(() => undefined);
      }
    } catch {
      /* Keep the last successful messages while the connection recovers. */
    }
  }, [selectedId, token, userId]);
  useWorkspaceRefreshListener(() => {
    void loadConversations();
    void refreshSelectedMessages();
  });
  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      setMessagesLoading(false);
      forceScrollToLatestRef.current = false;
      return;
    }
    forceScrollToLatestRef.current = true;
    let cancelled = false;
    setMessagesLoading(true);
    api
      .messages(token, selectedId)
      .then((items) => {
        if (cancelled) return;
        setMessages(items);
        const hasUnreadIncoming = items.some(
          (message) => message.senderId !== userId && !message.readAt,
        );
        if (hasUnreadIncoming && canMarkSelectedRead()) {
          void api
            .markConversationRead(token, selectedId)
            .catch(() => undefined);
        }
      })
      .catch((cause) => {
        if (!cancelled)
          setError(
            cause instanceof Error
              ? cause.message
              : t("common-something-went-wrong"),
          );
      })
      .finally(() => {
        if (!cancelled) setMessagesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, token, userId]);
  useEffect(() => {
    if (!selectedId || messagesLoading) return;
    const shouldScroll =
      forceScrollToLatestRef.current || isNearLatestMessageRef.current;
    if (!shouldScroll) return;
    const frame = window.requestAnimationFrame(() => {
      const scroller = messageScrollerRef.current;
      if (!scroller) return;
      scroller.scrollTo({
        top: scroller.scrollHeight,
        behavior: forceScrollToLatestRef.current ? "auto" : "smooth",
      });
      isNearLatestMessageRef.current = true;
      forceScrollToLatestRef.current = false;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages, messagesLoading, selectedId]);
  useEffect(() => {
    if (!selectedId) return undefined;
    const markReadWhenVisible = () => {
      if (canMarkSelectedRead()) void refreshSelectedMessages();
    };
    document.addEventListener("visibilitychange", markReadWhenVisible);
    window.addEventListener("focus", markReadWhenVisible);
    return () => {
      document.removeEventListener("visibilitychange", markReadWhenVisible);
      window.removeEventListener("focus", markReadWhenVisible);
    };
  }, [refreshSelectedMessages, selectedId]);
  const visibleConversations = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter((item) => {
      const participant =
        item.participants.find((entry) => entry.userId !== userId) ??
        item.participants[0];
      const preview = item.messages[item.messages.length - 1];
      return [
        participant?.user.displayName,
        item.application?.opportunity.title,
        preview?.body,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [conversations, search, userId]);
  async function send() {
    if (!selected || (!body.trim() && selectedImages.length === 0) || sending)
      return;
    const targetId = selected.id;
    const draftBody = body.trim();
    const draftImages = [...selectedImages];
    setSending(true);
    try {
      const attachments: MessageAttachment[] = [];
      for (const image of draftImages) {
        attachments.push(
          await api.uploadConversationImage(token, targetId, image.file),
        );
      }
      const message = await api.sendMessage(
        token,
        targetId,
        draftBody,
        attachments,
      );
      if (selectedIdRef.current === targetId) {
        forceScrollToLatestRef.current = true;
        setMessages((current) =>
          current.some((item) => item.id === message.id)
            ? current
            : [...current, message],
        );
        setBody("");
        clearSelectedImages();
      }
      await loadConversations();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("common-something-went-wrong"),
      );
    } finally {
      setSending(false);
    }
  }
  function clearSelectedImages() {
    for (const image of selectedImagesRef.current)
      URL.revokeObjectURL(image.previewUrl);
    selectedImagesRef.current = [];
    setSelectedImages([]);
  }
  function addSelectedImages(files: FileList | null) {
    if (!files?.length) return;
    const candidates = Array.from(files);
    const remaining = maxChatImages - selectedImages.length;
    const accepted: SelectedImage[] = [];
    let unsupported = false;
    let tooLarge = false;
    let overLimit = candidates.length > remaining;
    for (const file of candidates.slice(0, Math.max(0, remaining))) {
      const supportedType =
        ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
          file.type,
        ) ||
        (!file.type && /\.(jpe?g|png|webp|gif)$/iu.test(file.name));
      if (!supportedType) {
        unsupported = true;
        continue;
      }
      if (file.size === 0 || file.size > maxChatImageBytes) {
        tooLarge = true;
        continue;
      }
      accepted.push({ file, previewUrl: URL.createObjectURL(file) });
    }
    if (accepted.length)
      setSelectedImages((current) => [...current, ...accepted]);
    if (overLimit || tooLarge || unsupported) {
      setError(t("inbox-image-limit"));
    } else {
      setError(null);
    }
  }
  if (loading)
    return (
      <BaseLayout
        fillHeight
        className="interview-page interview-inbox-page"
        contentClassName="interview-inbox-content"
      >
        {<WorkspaceLoading />}
      </BaseLayout>
    );
  const selectedParticipant =
    selected?.participants.find((entry) => entry.userId !== userId) ??
    selected?.participants[0];
  const latestOutgoing = [...messages]
    .reverse()
    .find((message) => message.senderId === userId);
  return (
    <BaseLayout
      fillHeight
      className="interview-page interview-inbox-page"
      contentClassName="interview-inbox-content"
    >
      {
        <div className={"interview-inbox-body iv-702"}>
          <div>
            <h1 className={"interview-type interview-h4 iv-629"}>
              {t("nav-inbox")}
            </h1>
            <div className={"interview-type interview-body1 iv-630"}>
              {t("inbox-dock-hint")}
            </div>
          </div>
          {error && (
            <div className={"interview-type interview-body1 iv-632"}>
              {error}
            </div>
          )}
          {!conversations.length ? (
            <Card className={"interview-card iv-635"}>
              <h2 className={"interview-type interview-h6 iv-633"}>
                {t("inbox-empty-title")}
              </h2>
              <div className={"interview-type interview-body1 iv-634"}>
                {t("inbox-empty-message")}
              </div>
            </Card>
          ) : (
            <Card
              className={"interview-card interview-chat iv-701"}
              style={
                {
                  "--iv-701-0": inboxColors.canvas,
                  "--iv-701-1": inboxColors.text,
                  "--iv-701-2": "1px solid " + inboxColors.border,
                } as CSSProperties
              }
            >
              <div
                className={"iv-653"}
                style={
                  {
                    "--iv-653-0": selected ? "none" : "flex",
                    "--iv-653-1": inboxColors.panel,
                    "--iv-653-2": "1px solid " + inboxColors.border,
                  } as CSSProperties
                }
              >
                <div className={"iv-640"}>
                  <div className={"iv-637"}>
                    <h2
                      className={"interview-type interview-h6 iv-636"}
                      style={
                        { "--iv-636-0": inboxColors.text } as CSSProperties
                      }
                    >
                      {t("inbox-messages-title")}
                    </h2>
                  </div>
                  <Field className="interview-field">
                    <Input
                      {...{ "aria-label": t("inbox-search") }}
                      id={"field-inbox-638"}
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder={t("inbox-search")}
                      className={"interview-input"}
                    ></Input>
                  </Field>
                </div>
                <Separator
                  className={"iv-641"}
                  style={{ "--iv-641-0": inboxColors.border } as CSSProperties}
                ></Separator>
                <div className={"iv-652"}>
                  {visibleConversations.map((item) => {
                    const preview = item.messages[item.messages.length - 1];
                    const participant =
                      item.participants.find(
                        (entry) => entry.userId !== userId,
                      ) ?? item.participants[0];
                    const previewText =
                      preview?.body ||
                      (preview?.attachments?.length
                        ? t("inbox-image")
                        : t("inbox-start-conversation"));
                    const unread =
                      !!preview &&
                      preview.senderId !== userId &&
                      !preview.readAt;
                    const selectedItem = selected?.id === item.id;
                    return (
                      <Button
                        variant={"ghost"}
                        type={"button"}
                        key={item.id}
                        onClick={() => {
                          if (selected?.id !== item.id) {
                            setBody("");
                            clearSelectedImages();
                          }
                          setSelected(item);
                          setError(null);
                        }}
                        className={"interview-full-width iv-650"}
                        style={
                          {
                            "--iv-650-0": inboxColors.text,
                            "--iv-650-1": selectedItem
                              ? inboxColors.selected
                              : "transparent",
                            "--iv-650-2": selectedItem
                              ? inboxColors.selected
                              : inboxColors.panelRaised,
                          } as CSSProperties
                        }
                      >
                        <Avatar
                          className={"iv-642"}
                          style={
                            {
                              "--iv-642-0": inboxColors.avatar,
                              "--iv-642-1": inboxColors.avatarText,
                            } as CSSProperties
                          }
                        >
                          <AvatarFallback>
                            {(participant?.user.displayName ?? "U")
                              .trim()
                              .slice(0, 1)
                              .toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className={"iv-649"}>
                          <div className={"iv-645"}>
                            <div
                              className={
                                "interview-type interview-body1 interview-truncate iv-643"
                              }
                              style={
                                {
                                  "--iv-643-0": unread ? 800 : 650,
                                  "--iv-643-1": inboxColors.text,
                                } as CSSProperties
                              }
                            >
                              {participant?.user.displayName ??
                                t("inbox-conversation")}
                            </div>
                            {preview && (
                              <span
                                className={
                                  "interview-type interview-caption iv-644"
                                }
                                style={
                                  {
                                    "--iv-644-0": inboxColors.muted,
                                  } as CSSProperties
                                }
                              >
                                {formatTime(preview.createdAt, locale)}
                              </span>
                            )}
                          </div>
                          <div className={"iv-648"}>
                            <div
                              className={
                                "interview-type interview-body2 interview-truncate iv-646"
                              }
                              style={
                                {
                                  "--iv-646-0": unread
                                    ? inboxColors.text
                                    : inboxColors.muted,
                                  "--iv-646-1": unread ? 650 : 400,
                                } as CSSProperties
                              }
                            >
                              {preview?.senderId === userId
                                ? `${t("inbox-you-prefix")} `
                                : ""}
                              {previewText}
                            </div>
                            {unread && <div className={"iv-647"}></div>}
                          </div>
                        </div>
                      </Button>
                    );
                  })}
                  {!visibleConversations.length && (
                    <div
                      className={"interview-type interview-body2 iv-651"}
                      style={
                        { "--iv-651-0": inboxColors.muted } as CSSProperties
                      }
                    >
                      {t("inbox-search-empty-message")}
                    </div>
                  )}
                </div>
              </div>

              <div
                onDragEnter={(event) => {
                  if (
                    !selected ||
                    !Array.from(event.dataTransfer.types).includes("Files")
                  )
                    return;
                  event.preventDefault();
                  setIsDragOver(true);
                }}
                onDragOver={(event) => {
                  if (
                    !selected ||
                    !Array.from(event.dataTransfer.types).includes("Files")
                  )
                    return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "copy";
                  setIsDragOver(true);
                }}
                onDragLeave={(event) => {
                  if (!Array.from(event.dataTransfer.types).includes("Files"))
                    return;
                  const nextTarget = event.relatedTarget;
                  if (
                    !(nextTarget instanceof Node) ||
                    !event.currentTarget.contains(nextTarget)
                  ) {
                    setIsDragOver(false);
                  }
                }}
                onDrop={(event) => {
                  if (!Array.from(event.dataTransfer.types).includes("Files"))
                    return;
                  event.preventDefault();
                  setIsDragOver(false);
                  addSelectedImages(event.dataTransfer.files);
                }}
                className={"iv-700"}
                style={
                  {
                    "--iv-700-0": selected ? "flex" : "none",
                    "--iv-700-1": inboxColors.canvas,
                  } as CSSProperties
                }
              >
                {selected ? (
                  <>
                    <div
                      className={"iv-660"}
                      style={
                        {
                          "--iv-660-0": "1px solid " + inboxColors.border,
                          "--iv-660-1": inboxColors.panel,
                        } as CSSProperties
                      }
                    >
                      <Button
                        variant={"ghost"}
                        size={"icon"}
                        type={"button"}
                        aria-label={t("inbox-back")}
                        onClick={() => setSelected(null)}
                        className={"interview-icon-button iv-655"}
                        style={
                          { "--iv-655-0": inboxColors.text } as CSSProperties
                        }
                      >
                        <HugeiconsIcon
                          icon={ArrowLeft01Icon}
                          size={20}
                        ></HugeiconsIcon>
                      </Button>
                      <Avatar
                        className={"iv-656"}
                        style={
                          {
                            "--iv-656-0": inboxColors.avatar,
                            "--iv-656-1": inboxColors.avatarText,
                          } as CSSProperties
                        }
                      >
                        <AvatarFallback>
                          {(selectedParticipant?.user.displayName ?? "U")
                            .trim()
                            .slice(0, 1)
                            .toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className={"iv-659"}>
                        <div
                          className={
                            "interview-type interview-body1 interview-truncate iv-657"
                          }
                          style={
                            { "--iv-657-0": inboxColors.text } as CSSProperties
                          }
                        >
                          {selectedParticipant?.user.displayName ??
                            t("inbox-conversation")}
                        </div>
                        <span
                          className={
                            "interview-type interview-caption interview-truncate iv-658"
                          }
                          style={
                            { "--iv-658-0": inboxColors.muted } as CSSProperties
                          }
                        >
                          {selected.application?.opportunity.title ??
                            t("inbox-conversation")}
                        </span>
                      </div>
                    </div>
                    <div
                      ref={messageScrollerRef}
                      onScroll={(event) => {
                        const element = event.currentTarget;
                        isNearLatestMessageRef.current =
                          element.scrollHeight -
                            element.scrollTop -
                            element.clientHeight <=
                          96;
                      }}
                      className={"iv-675"}
                      style={
                        { "--iv-675-0": inboxColors.canvas } as CSSProperties
                      }
                    >
                      {messagesLoading ? (
                        <div className={"iv-662"}>
                          <Spinner
                            aria-hidden={true}
                            className={"iv-661"}
                          ></Spinner>
                        </div>
                      ) : messages.length === 0 ? (
                        <div className={"iv-664"}>
                          <div
                            className={"interview-type interview-body1 iv-663"}
                            style={
                              {
                                "--iv-663-0": inboxColors.muted,
                              } as CSSProperties
                            }
                          >
                            {t("inbox-start-conversation")}
                          </div>
                        </div>
                      ) : (
                        messages.map((message, index) => {
                          const isMine = message.senderId === userId;
                          const previous = messages[index - 1];
                          const next = messages[index + 1];
                          const samePrevious =
                            previous?.senderId === message.senderId;
                          const sameNext = next?.senderId === message.senderId;
                          const isLastIncomingGroup = !isMine && !sameNext;
                          const showReadStatus =
                            isMine && message.id === latestOutgoing?.id;
                          return (
                            <div
                              key={message.id}
                              className={"iv-674"}
                              style={
                                {
                                  "--iv-674-0": isMine
                                    ? "flex-end"
                                    : "flex-start",
                                  "--iv-674-1":
                                    (sameNext ? 0.4 : 1.05) * 8 + "px",
                                } as CSSProperties
                              }
                            >
                              {!isMine &&
                                (isLastIncomingGroup ? (
                                  <Avatar
                                    className={"iv-665"}
                                    style={
                                      {
                                        "--iv-665-0": inboxColors.avatar,
                                        "--iv-665-1": inboxColors.avatarText,
                                      } as CSSProperties
                                    }
                                  >
                                    <AvatarFallback>
                                      {(message.sender.displayName || "U")
                                        .trim()
                                        .slice(0, 1)
                                        .toUpperCase()}
                                    </AvatarFallback>
                                  </Avatar>
                                ) : (
                                  <div className={"iv-666"}></div>
                                ))}
                              <Card
                                className={"interview-card iv-673"}
                                style={
                                  {
                                    "--iv-673-0":
                                      (message.attachments?.length
                                        ? 0.6
                                        : 1.5) *
                                        8 +
                                      "px",
                                    "--iv-673-1":
                                      (message.attachments?.length
                                        ? 0.6
                                        : 1.05) *
                                        8 +
                                      "px",
                                    "--iv-673-2": isMine
                                      ? inboxColors.outgoing
                                      : inboxColors.panelRaised,
                                    "--iv-673-3": isMine
                                      ? "var(--primary-foreground)"
                                      : inboxColors.text,
                                    "--iv-673-4": isMine
                                      ? `${samePrevious ? 7 : 18}px ${sameNext ? 7 : 18}px ${sameNext ? 7 : 18}px 18px`
                                      : `${samePrevious ? 7 : 18}px 18px 18px ${sameNext ? 7 : 18}px`,
                                  } as CSSProperties
                                }
                              >
                                {(message.attachments ?? []).map(
                                  (attachment, imageIndex) => (
                                    <a
                                      key={`${message.id}-image-${imageIndex}`}
                                      href={attachment.url}
                                      target={"_blank"}
                                      rel={"noreferrer"}
                                      className={"iv-668"}
                                      style={
                                        {
                                          "--iv-668-0":
                                            (message.body ? 0.7 : 0) * 8 + "px",
                                        } as CSSProperties
                                      }
                                    >
                                      <img
                                        src={
                                          attachment.thumbnailUrl ??
                                          attachment.url
                                        }
                                        alt={t("inbox-image")}
                                        loading={"lazy"}
                                        className={"iv-667"}
                                      />
                                    </a>
                                  ),
                                )}
                                {message.body && (
                                  <div
                                    className={
                                      "interview-type interview-body2 iv-669"
                                    }
                                    style={
                                      {
                                        "--iv-669-0": isMine
                                          ? "var(--primary-foreground)"
                                          : inboxColors.text,
                                        "--iv-669-1":
                                          (message.attachments?.length
                                            ? 0.8
                                            : 0) *
                                            8 +
                                          "px",
                                      } as CSSProperties
                                    }
                                  >
                                    {message.body}
                                  </div>
                                )}
                                <div
                                  className={"iv-672"}
                                  style={
                                    {
                                      "--iv-672-0":
                                        (message.body ||
                                        message.attachments?.length
                                          ? 0.65
                                          : 0) *
                                          8 +
                                        "px",
                                      "--iv-672-1":
                                        (message.attachments?.length
                                          ? 0.8
                                          : 0) *
                                          8 +
                                        "px",
                                    } as CSSProperties
                                  }
                                >
                                  <span
                                    className={
                                      "interview-type interview-caption iv-670"
                                    }
                                    style={
                                      {
                                        "--iv-670-0": isMine
                                          ? "var(--primary-foreground)"
                                          : inboxColors.muted,
                                      } as CSSProperties
                                    }
                                  >
                                    {formatTime(message.createdAt, locale)}
                                  </span>
                                  {showReadStatus && (
                                    <span
                                      className={
                                        "interview-type interview-caption iv-671"
                                      }
                                      style={
                                        {
                                          "--iv-671-0": message.readAt
                                            ? "var(--primary-foreground)"
                                            : "var(--primary-foreground)",
                                        } as CSSProperties
                                      }
                                    >
                                      {message.readAt
                                        ? t("inbox-seen")
                                        : t("inbox-sent")}
                                    </span>
                                  )}
                                </div>
                              </Card>
                            </div>
                          );
                        })
                      )}
                    </div>
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        void send();
                      }}
                      className={"iv-692"}
                      style={
                        {
                          "--iv-692-0": "1px solid " + inboxColors.border,
                          "--iv-692-1": inboxColors.panel,
                        } as CSSProperties
                      }
                    >
                      <input
                        ref={fileInputRef}
                        hidden
                        type={"file"}
                        accept={"image/jpeg,image/png,image/webp,image/gif"}
                        multiple
                        aria-label={t("inbox-choose-images")}
                        onChange={(event) => {
                          addSelectedImages(event.currentTarget.files);
                          event.currentTarget.value = "";
                        }}
                      />
                      {selectedImages.length > 0 && (
                        <div className={"iv-682"}>
                          {selectedImages.map((image, index) => (
                            <div
                              key={`${image.file.name}-${image.file.lastModified}-${index}`}
                              className={"iv-680"}
                            >
                              <img
                                src={image.previewUrl}
                                alt={image.file.name}
                                className={"iv-677"}
                                style={
                                  {
                                    "--iv-677-0":
                                      "1px solid " + inboxColors.border,
                                  } as CSSProperties
                                }
                              />
                              <Button
                                variant={"ghost"}
                                size={"icon"}
                                type={"button"}
                                aria-label={t("inbox-remove-image")}
                                onClick={() => {
                                  URL.revokeObjectURL(image.previewUrl);
                                  setSelectedImages((current) =>
                                    current.filter(
                                      (_, itemIndex) => itemIndex !== index,
                                    ),
                                  );
                                }}
                                className={"interview-icon-button iv-679"}
                              >
                                <HugeiconsIcon
                                  icon={Cancel01Icon}
                                  size={20}
                                  className={"iv-678"}
                                ></HugeiconsIcon>
                              </Button>
                            </div>
                          ))}
                          <span
                            className={
                              "interview-type interview-caption iv-681"
                            }
                            style={
                              {
                                "--iv-681-0": inboxColors.muted,
                              } as CSSProperties
                            }
                          >
                            {selectedImages.length}/{maxChatImages}
                          </span>
                        </div>
                      )}
                      <div className={"iv-690"}>
                        <Button
                          variant={"ghost"}
                          size={"icon"}
                          type={"button"}
                          aria-label={t("inbox-attach-image")}
                          title={t("inbox-attach-image")}
                          disabled={
                            sending || selectedImages.length >= maxChatImages
                          }
                          onClick={() => fileInputRef.current?.click()}
                          className={"interview-icon-button iv-684"}
                        >
                          <HugeiconsIcon
                            icon={ImageAdd01Icon}
                            size={20}
                          ></HugeiconsIcon>
                        </Button>
                        <Field className="interview-field">
                          <Textarea
                            {...{ "aria-label": t("inbox-write-message") }}
                            id={"field-inbox-685"}
                            value={body}
                            onChange={(event) => setBody(event.target.value)}
                            onKeyDown={(event) => {
                              if (
                                event.key === "Enter" &&
                                !event.shiftKey &&
                                !event.nativeEvent.isComposing
                              ) {
                                event.preventDefault();
                                void send();
                              }
                            }}
                            placeholder={t("inbox-write-message")}
                            className={"interview-input iv-686"}
                            style={
                              {
                                "--iv-686-0": inboxColors.muted,
                              } as CSSProperties
                            }
                          ></Textarea>
                        </Field>
                        <Button
                          variant={"ghost"}
                          size={"icon"}
                          aria-label={t("inbox-send-message")}
                          disabled={
                            sending ||
                            (!body.trim() && selectedImages.length === 0)
                          }
                          type={"submit"}
                          className={"interview-icon-button iv-689"}
                          style={
                            {
                              "--iv-689-0": inboxColors.outgoing,
                            } as CSSProperties
                          }
                        >
                          {sending ? (
                            <Spinner aria-hidden={true}></Spinner>
                          ) : (
                            <HugeiconsIcon
                              icon={SentIcon}
                              size={18}
                              className={"iv-688"}
                            ></HugeiconsIcon>
                          )}
                        </Button>
                      </div>
                      <span
                        className={"interview-type interview-caption iv-691"}
                        style={
                          { "--iv-691-0": inboxColors.muted } as CSSProperties
                        }
                      >
                        {t("inbox-image-hint")}
                      </span>
                    </form>
                  </>
                ) : (
                  <div className={"iv-697"}>
                    <div className={"iv-696"}>
                      <Avatar
                        className={"iv-694"}
                        style={
                          {
                            "--iv-694-0": inboxColors.panelRaised,
                            "--iv-694-1": inboxColors.muted,
                          } as CSSProperties
                        }
                      >
                        <AvatarFallback>
                          <HugeiconsIcon
                            icon={SentIcon}
                            size={20}
                          ></HugeiconsIcon>
                        </AvatarFallback>
                      </Avatar>
                      <div
                        className={"interview-type interview-body1 iv-695"}
                        style={
                          { "--iv-695-0": inboxColors.text } as CSSProperties
                        }
                      >
                        {t("inbox-select-conversation")}
                      </div>
                    </div>
                  </div>
                )}
                {selected && isDragOver && (
                  <div aria-live={"polite"} className={"iv-699"}>
                    <div className={"interview-type interview-body1 iv-698"}>
                      {t("inbox-drop-images")}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      }
    </BaseLayout>
  );
}
function formatTime(value: string, locale: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
