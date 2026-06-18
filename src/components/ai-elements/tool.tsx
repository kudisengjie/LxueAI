import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function ToolCall({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cn("tool-call", className)} />;
}
