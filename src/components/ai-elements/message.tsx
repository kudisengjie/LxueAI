import type { ComponentProps } from "react";
import { Streamdown } from "streamdown";
import { cn } from "@/lib/utils";

export function Message({ className, ...props }: ComponentProps<"article">) {
  return <article {...props} className={cn("message", className)} />;
}

export function MessageContent({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div {...props} className={cn("message-content", className)}>
      {children}
    </div>
  );
}

export function MessageResponse({ content }: { content: string }) {
  return (
    <div className="message-markdown">
      <Streamdown>{content}</Streamdown>
    </div>
  );
}
