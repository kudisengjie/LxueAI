import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Conversation(props: ComponentProps<"div">) {
  return <div {...props} className={cn("conversation", props.className)} />;
}
