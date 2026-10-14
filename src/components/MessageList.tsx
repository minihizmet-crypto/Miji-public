import React, { useCallback, useRef } from "react";
import { Msg } from "../types";
import { MessageItem } from "./MessageItem";
import { AdSlot } from "./AdSlot";
import { HighlightText } from "@/components/ui/highlight-text";
import { AIChatInput } from "./ui/mini-chat-input";

export type MessageListProps = {
  messages: Msg[];
  isLoading?: boolean;
  welcomeText: string;
  welcomeDone?: boolean;
  onNewPrompt?: (value: string, options?: { think: boolean; deepSearch: boolean }) => void;
  onAttach?: () => void;
  attachments?: { kind: "image" | "file"; name: string; data: string }[];
  onRemoveAttachment?: (index: number) => void;
  chatEndRef: React.RefObject<HTMLDivElement | null>;
  onImageClick?: (url: string) => void;
  onVideoClick?: (url: string) => void;
  onEditUserMessage?: (text: string) => void;
  onOpenFile?: (path: string) => void;
  onAgentApprove?: (msg: Msg, approved: boolean) => void;
  onRevertAndResend?: (index: number, newText: string) => void;
  onFileDrop?: (files: File[]) => void;
};

export function MessageList({ messages, isLoading, welcomeText, welcomeDone, onNewPrompt, onAttach, attachments, onRemoveAttachment, chatEndRef, onImageClick, onVideoClick, onEditUserMessage, onOpenFile, onAgentApprove, onRevertAndResend, onFileDrop }: MessageListProps) {
  // Mesaj akışı sırasında parent sık render olur. Callback'leri ref üzerinden güncel tutup
  // liste satırlarına sabit fonksiyonlar vererek eski mesajların yeniden render edilmesini engelle.
  const callbacksRef = useRef({
    onImageClick,
    onEditUserMessage,
    onOpenFile,
    onAgentApprove,
    onRevertAndResend,
  });
  callbacksRef.current = {
    onImageClick,
    onEditUserMessage,
    onOpenFile,
    onAgentApprove,
    onRevertAndResend,
  };

  const handleImageClick = useCallback((url: string) => callbacksRef.current.onImageClick?.(url), []);
  const handleEditUserMessage = useCallback((text: string) => callbacksRef.current.onEditUserMessage?.(text), []);
  const handleOpenFile = useCallback((path: string) => callbacksRef.current.onOpenFile?.(path), []);
  const handleAgentApprove = useCallback((msg: Msg, approved: boolean) => callbacksRef.current.onAgentApprove?.(msg, approved), []);
  const handleRevertAndResend = useCallback((index: number, text: string) => callbacksRef.current.onRevertAndResend?.(index, text), []);

  if (messages.length === 0) {
    return (
      <div className="flex min-h-[70vh] w-full flex-col items-center justify-center gap-8 px-4 select-none">
        <p className="mx-auto max-w-xl text-center text-3xl font-semibold leading-relaxed tracking-tight text-stone-900 dark:text-stone-100 sm:text-4xl">
          <HighlightText variant="lime">Ne</HighlightText> yapmak{' '}
          <HighlightText variant="yellow">istersin?</HighlightText>
        </p>
        <div className="w-full max-w-2xl">
          <AIChatInput
            onSend={(value, options) => onNewPrompt?.(value, options)}
            onAttach={onAttach}
            attachments={attachments}
            onRemoveAttachment={onRemoveAttachment}
            onFileDrop={onFileDrop}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {messages.map((m, i) => (
        <React.Fragment key={i}>
          <MessageItem
            message={m}
            messageIndex={i}
            isStreaming={!!isLoading && i === messages.length - 1}
            onImageClick={handleImageClick}
            onEditUserMessage={handleEditUserMessage}
            onOpenFile={handleOpenFile}
            onAgentApprove={handleAgentApprove}
            onRevertAndResend={handleRevertAndResend}
          />
          {m.role === "assistant" && !(isLoading && i === messages.length - 1) && (
            <AdSlot key={"ad-ms" + i} />
          )}
        </React.Fragment>
      ))}
      
      <div ref={chatEndRef} />
    </div>
  );
}