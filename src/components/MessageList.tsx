import React, { useState, useEffect } from "react";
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
  onVoice?: () => void;
  attachments?: { kind: "image" | "file"; name: string; data: string }[];
  onRemoveAttachment?: (index: number) => void;
  chatEndRef: React.RefObject<HTMLDivElement | null>;
  onImageClick?: (url: string) => void;
  onVideoClick?: (url: string) => void;
  onEditUserMessage?: (text: string) => void;
  onOpenFile?: (path: string) => void;
  onAgentApprove?: (msg: Msg, approved: boolean) => void;
};

export function MessageList({ messages, isLoading, welcomeText, welcomeDone, onNewPrompt, onAttach, onVoice, attachments, onRemoveAttachment, chatEndRef, onImageClick, onVideoClick, onEditUserMessage, onOpenFile, onAgentApprove }: MessageListProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!isLoading) {
      setElapsedSeconds(0);
      return;
    }
    const start = Date.now();
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [isLoading]);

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
            onVoice={onVoice}
            attachments={attachments}
            onRemoveAttachment={onRemoveAttachment}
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
            isStreaming={!!isLoading && i === messages.length - 1} 
            onImageClick={onImageClick}
            onEditUserMessage={onEditUserMessage}
            onOpenFile={onOpenFile}
            onAgentApprove={onAgentApprove}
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