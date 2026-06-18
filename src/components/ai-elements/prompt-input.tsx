import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function PromptInput({ className, ...props }: ComponentProps<"form">) {
  return <form {...props} className={cn("prompt-input", className)} />;
}

export function PromptInputTextarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea {...props} className={cn("prompt-textarea", className)} />;
}

export function PromptInputToolbar({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cn("prompt-toolbar", className)} />;
}
