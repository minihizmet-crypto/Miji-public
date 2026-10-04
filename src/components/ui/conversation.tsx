import * as React from "react";
import { cn } from "@/lib/utils";

export function Conversation({ className, children }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col", className)}>{children}</div>;
}

export function ConversationContent({ className, children }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("space-y-4", className)}>{children}</div>;
}
