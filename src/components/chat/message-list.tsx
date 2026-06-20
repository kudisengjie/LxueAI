"use client";

import type { UIMessage } from "ai";
import { Loader2, RefreshCw, Wrench } from "lucide-react";
import Image from "next/image";

import { Conversation } from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import { ToolCall } from "@/components/ai-elements/tool";

interface DisplaySource {
  id: string;
  title: string;
  url?: string;
}

function getToolStateLabel(state: string) {
  if (state === "output-available") return "已完成";
  if (state === "output-error") return "执行失败";
  if (state === "output-denied") return "已拒绝";
  return "执行中";
}

function collectSources(message: UIMessage): DisplaySource[] {
  const sources = new Map<string, DisplaySource>();

  for (const part of message.parts) {
    if (part.type === "source-url") {
      sources.set(part.sourceId, {
        id: part.sourceId,
        title: part.title ?? new URL(part.url).hostname,
        url: part.url,
      });
    }

    if (part.type === "source-document") {
      sources.set(part.sourceId, {
        id: part.sourceId,
        title: part.title,
      });
    }

    if (
      part.type === "tool-searchWeb" &&
      part.state === "output-available" &&
      part.output &&
      typeof part.output === "object" &&
      "sources" in part.output &&
      Array.isArray(part.output.sources)
    ) {
      for (const source of part.output.sources) {
        if (
          source &&
          typeof source === "object" &&
          "url" in source &&
          typeof source.url === "string"
        ) {
          sources.set(source.url, {
            id: source.url,
            title:
              "title" in source && typeof source.title === "string"
                ? source.title
                : new URL(source.url).hostname,
            url: source.url,
          });
        }
      }
    }
  }

  return [...sources.values()];
}

export function MessageList(props: {
  messages: UIMessage[];
  busy: boolean;
  authenticated: boolean;
  error?: Error;
  onRetry?(): void;
}) {
  return (
    <Conversation>
      {props.messages.length === 0 ? (
        <div className="empty-state">
          <Image
            src="/lxueai-logo.png"
            alt="零雪AI"
            className="empty-state-logo"
            width={76}
            height={76}
            priority
          />
          <h1>零雪AI</h1>
          <p>
            {props.authenticated
              ? "可以提问、上传图片、调用知识库或联网核验。"
              : "请先使用邮箱登录。"}
          </p>
        </div>
      ) : (
        props.messages.map((message) => {
          const sources = collectSources(message);

          return (
            <Message key={message.id} data-role={message.role}>
              <div className="message-avatar">
                {message.role === "user" ? "你" : "雪"}
              </div>
              <MessageContent>
                {message.parts.map((part, index) => {
                  const key = `${message.id}-${index}`;

                  if (part.type === "text") {
                    return <MessageResponse content={part.text} key={key} />;
                  }

                  if (part.type === "reasoning") {
                    return (
                      <details className="reasoning-block" key={key}>
                        <summary>思考过程</summary>
                        <MessageResponse content={part.text} />
                      </details>
                    );
                  }

                  if (part.type.startsWith("tool-")) {
                    return (
                      <ToolCall key={key}>
                        <Wrench aria-hidden="true" size={14} />
                        <span>{part.type.replace("tool-", "")}</span>
                        {"state" in part ? (
                          <small>{getToolStateLabel(part.state)}</small>
                        ) : null}
                      </ToolCall>
                    );
                  }

                  return null;
                })}

                {sources.length > 0 ? (
                  <ol className="source-list" aria-label="回答来源">
                    {sources.map((source, index) => (
                      <li key={source.id}>
                        <span>[{index + 1}]</span>
                        {source.url ? (
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noreferrer noopener"
                          >
                            {source.title}
                          </a>
                        ) : (
                          source.title
                        )}
                      </li>
                    ))}
                  </ol>
                ) : null}
              </MessageContent>
            </Message>
          );
        })
      )}

      {props.busy ? (
        <div className="streaming-line">
          <Loader2 aria-hidden="true" size={16} className="spin" />
          正在生成
        </div>
      ) : null}
      {props.error ? (
        <div className="conversation-error" role="alert">
          <p className="form-error">{props.error.message}</p>
          {props.onRetry ? (
            <button
              className="retry-button"
              type="button"
              onClick={props.onRetry}
            >
              <RefreshCw aria-hidden="true" size={14} />
              重试
            </button>
          ) : null}
        </div>
      ) : null}
    </Conversation>
  );
}
