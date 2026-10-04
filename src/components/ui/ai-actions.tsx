import {
  CopyIcon,
  RefreshCcwIcon,
  ShareIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from "lucide-react";

import { Action, Actions } from "@/components/ui/actions";
import { Conversation, ConversationContent } from "@/components/ui/conversation";
import { Message, MessageContent } from "@/components/ui/message";

const messages: {
  id: string;
  from: "user" | "assistant";
  content: string;
  avatar: string;
  name: string;
}[] = [
  {
    id: "1",
    from: "user",
    content: "Merhaba, nasılsın?",
    avatar: "https://api.dicebear.com/7.x/thumbs/svg?seed=user",
    name: "Sen",
  },
  {
    id: "2",
    from: "assistant",
    content: "İyiyim teşekkür ederim! Sana nasıl yardımcı olabilirim?",
    avatar: "/mini-avatar.png",
    name: "Mini AI",
  },
];

export function Example() {
  const actions = [
    { icon: RefreshCcwIcon, label: "Yeniden Dene" },
    { icon: ThumbsUpIcon, label: "Beğen" },
    { icon: ThumbsDownIcon, label: "Beğenme" },
    { icon: CopyIcon, label: "Kopyala" },
    { icon: ShareIcon, label: "Paylaş" },
  ];

  return (
    <div className="flex h-full w-full max-w-lg items-center justify-center p-4">
      <Conversation className="relative w-full">
        <ConversationContent>
          {messages.map((message) => (
            <Message
              key={message.id}
              from={message.from}
              className={`flex flex-col gap-2 ${message.from === "assistant" ? "items-start" : "items-end"}`}
            >
              <img
                src={message.avatar}
                alt={message.name}
                width={32}
                height={32}
                className="h-8 w-8 rounded-full object-cover bg-stone-200 dark:bg-zinc-700"
              />
              <MessageContent>{message.content}</MessageContent>
              {message.from === "assistant" && (
                <Actions className="mt-1">
                  {actions.map((action) => (
                    <Action key={action.label} label={action.label}>
                      <action.icon className="size-4" />
                    </Action>
                  ))}
                </Actions>
              )}
            </Message>
          ))}
        </ConversationContent>
      </Conversation>
    </div>
  );
}

export default Example;
