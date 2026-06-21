# LxueAI Codex 风格工作台 UI 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将聊天、模型与 API、知识库和管理后台迁移到统一的 Codex 风格浅色工作台，同时保留全部既有功能，并为未来图像生成和视频生成预留稳定扩展边界。

**Architecture:** 使用 Next.js App Router 路由组共享工作台布局。服务端布局加载用户、会话和管理员可见性，客户端工作台管理移动侧栏、右侧抽屉和跨页面草稿状态。现有聊天、提供商和管理员 API 保持不变；新 UI 只消费这些接口，不复制业务逻辑。

**Tech Stack:** Next.js 16 App Router、React 19、TypeScript、CSS、Lucide、Next Image、Vitest、React DOM 静态渲染测试、现有 Supabase 与 Vercel AI SDK 层。

---

## 执行依赖与计划替代

开始本计划前，先完成：

- `2026-06-19-model-provider-admin-implementation.md` Task 5 至 Task 11。
- 同一计划 Task 14 的管理员 API。

本计划替代旧计划中的：

- Task 12 用户模型设置 UI。
- Task 13 聊天模型选择 UI。
- Task 15 管理员界面。

旧计划中的 API、仓储、路由、网关、安全和浏览器验收要求继续有效。不要先实现旧 UI 再重构。

## 文件结构

### 工作台基础

- Create `src/components/workspace/types.ts`: 页面、导航、抽屉和功能开关类型。
- Create `src/components/workspace/navigation.ts`: 导航注册与图像/视频入口开关。
- Create `src/components/workspace/navigation.test.ts`: 导航可见性测试。
- Create `src/components/workspace/workspace-state.tsx`: 跨路由客户端状态。
- Create `src/components/workspace/workspace-reducer.ts`: 可单测的状态转换。
- Create `src/components/workspace/workspace-reducer.test.ts`: 草稿、会话和抽屉状态测试。
- Create `src/components/workspace/workspace-shell.tsx`: 两栏骨架和移动状态。
- Create `src/components/workspace/workspace-sidebar.tsx`: Logo、导航、搜索、会话和账户。
- Create `src/components/workspace/workspace-header.tsx`: 页面标题和页面操作。
- Create `src/components/workspace/workspace-drawer.tsx`: 右侧抽屉。
- Create `src/components/workspace/workspace-dialog.tsx`: 视口居中弹窗。
- Create `src/components/workspace/primitives.tsx`: 页面标题、区块、标签和通知。
- Create `src/components/workspace/workspace-components.test.ts`: 静态结构与无障碍标记测试。
- Create `src/app/workspace.css`: 设计令牌和共享工作台样式。

### 路由布局

- Create `src/app/(workspace)/layout.tsx`: 服务端数据加载和权限可见性。
- Move `src/app/page.tsx` to `src/app/(workspace)/page.tsx`.
- Modify `src/app/layout.tsx`: 引入工作台样式和字体变量。
- Modify `src/lib/auth/admin.ts`: 增加安全的导航可见性查询。

### 聊天

- Modify `src/components/chat/chat-workspace.tsx`: 只负责聊天内容和业务状态。
- Modify `src/components/chat/chat-header.tsx`: 模型选择、来源和状态。
- Modify `src/components/chat/history-sidebar.tsx`: 迁移为工作台会话列表或删除旧实现。
- Modify `src/components/chat/composer.tsx`: Codex 风格输入区和紧凑工具菜单。
- Modify `src/components/chat/message-list.tsx`: 新消息视觉和状态条。
- Delete `src/components/chat/workspace-panel.tsx` after drawer migration.
- Modify `src/components/chat/types.ts`.
- Modify `src/components/chat/chat-components.test.ts`.

### 抽屉

- Create `src/components/workspace/knowledge-drawer.tsx`.
- Create `src/components/workspace/tools-drawer.tsx`.
- Create `src/components/workspace/session-drawer.tsx`.
- Create `src/components/workspace/drawers.test.ts`.
- Create `src/app/(workspace)/knowledge/page.tsx`.
- Create `src/components/knowledge/knowledge-workspace-page.tsx`.
- Create `src/components/knowledge/knowledge-workspace-page.test.ts`.

### 模型与 API

- Create `src/app/(workspace)/settings/models/page.tsx`.
- Create `src/components/model-settings/model-settings-client.tsx`.
- Create `src/components/model-settings/provider-dialog.tsx`.
- Create `src/components/model-settings/model-settings.test.ts`.

### 管理后台

- Create `src/app/(workspace)/admin/layout.tsx`.
- Create `src/app/(workspace)/admin/page.tsx`.
- Create `src/components/admin/admin-dashboard.tsx`.
- Create focused section components under `src/components/admin/`.
- Create `src/components/admin/admin-dashboard.test.ts`.

### 登录与验收

- Modify `src/components/auth/login-form.tsx`.
- Create `src/components/auth/login-workspace-state.tsx`.
- Create `src/components/auth/login-workspace-state.test.ts`.
- Create `src/app/(workspace)/account/page.tsx`.
- Create `src/components/auth/account-workspace-state.tsx`.
- Modify `src/app/globals.css`: 删除已迁移的旧三栏样式。
- Modify `README.md`: 说明统一工作台和未来能力开关。

---

### Task 1: 添加能力导航注册与功能开关

**Files:**
- Create: `src/components/workspace/types.ts`
- Create: `src/components/workspace/navigation.ts`
- Create: `src/components/workspace/navigation.test.ts`
- Modify: `src/lib/env.ts`
- Modify: `.env.example`

- [ ] **Step 1: 写失败的导航可见性测试**

```ts
import { describe, expect, it } from "vitest";
import { buildWorkspaceNavigation } from "./navigation";

describe("workspace navigation", () => {
  it("hides unavailable generation capabilities", () => {
    expect(
      buildWorkspaceNavigation({
        authenticated: true,
        administrator: false,
        imageGeneration: false,
        videoGeneration: false,
        availableGenerationCapabilities: [],
      }).map((item) => item.id),
    ).toEqual(["chat", "knowledge", "models", "account"]);
  });

  it("shows enabled generation capabilities and admin only when authorized", () => {
    expect(
      buildWorkspaceNavigation({
        authenticated: true,
        administrator: true,
        imageGeneration: true,
        videoGeneration: true,
        availableGenerationCapabilities: [
          "image_generation",
          "video_generation",
        ],
      }).map((item) => item.id),
    ).toEqual([
      "chat",
      "image-generation",
      "video-generation",
      "knowledge",
      "models",
      "admin",
      "account",
    ]);
  });
});
```

- [ ] **Step 2: 运行测试并确认红灯**

Run:

```powershell
npm test -- src/components/workspace/navigation.test.ts
```

Expected: FAIL because `navigation.ts` does not exist.

- [ ] **Step 3: 定义工作台类型**

```ts
import type { LucideIcon } from "lucide-react";

export type WorkspacePageId =
  | "chat"
  | "image-generation"
  | "video-generation"
  | "knowledge"
  | "models"
  | "admin"
  | "account";

export type WorkspaceDrawerId =
  | "knowledge"
  | "tools"
  | "session"
  | null;

export interface WorkspaceFeatureFlags {
  imageGeneration: boolean;
  videoGeneration: boolean;
}

export type WorkspaceGenerationCapability =
  | "image_generation"
  | "video_generation";

export interface WorkspaceNavigationItem {
  id: WorkspacePageId;
  label: string;
  href: string;
  icon: LucideIcon;
  group: "primary" | "secondary";
}
```

- [ ] **Step 4: 实现导航注册**

```ts
import {
  Bot,
  Image,
  Library,
  Settings2,
  Shield,
  UserRound,
  Video,
} from "lucide-react";
import type {
  WorkspaceNavigationItem,
} from "./types";

export function buildWorkspaceNavigation(input: {
  authenticated: boolean;
  administrator: boolean;
  imageGeneration: boolean;
  videoGeneration: boolean;
  availableGenerationCapabilities: WorkspaceGenerationCapability[];
}): WorkspaceNavigationItem[] {
  const generationCapabilities = new Set(
    input.availableGenerationCapabilities,
  );
  const items: WorkspaceNavigationItem[] = [
    {
      id: "chat",
      label: "对话",
      href: "/",
      icon: Bot,
      group: "primary",
    },
  ];

  if (
    input.imageGeneration &&
    generationCapabilities.has("image_generation")
  ) {
    items.push({
      id: "image-generation",
      label: "图像生成",
      href: "/create/image",
      icon: Image,
      group: "primary",
    });
  }
  if (
    input.videoGeneration &&
    generationCapabilities.has("video_generation")
  ) {
    items.push({
      id: "video-generation",
      label: "视频生成",
      href: "/create/video",
      icon: Video,
      group: "primary",
    });
  }

  items.push(
    {
      id: "knowledge",
      label: "知识库",
      href: "/knowledge",
      icon: Library,
      group: "secondary",
    },
    {
      id: "models",
      label: "模型与 API",
      href: "/settings/models",
      icon: Settings2,
      group: "secondary",
    },
  );

  if (input.administrator) {
    items.push({
      id: "admin",
      label: "管理后台",
      href: "/admin",
      icon: Shield,
      group: "secondary",
    });
  }

  items.push({
    id: "account",
    label: "账户",
    href: input.authenticated ? "/account" : "/",
    icon: UserRound,
    group: "secondary",
  });

  return items;
}
```

- [ ] **Step 5: 增加服务端功能开关**

Add to `.env.example`:

```bash
IMAGE_GENERATION_ENABLED=false
VIDEO_GENERATION_ENABLED=false
```

Add to `src/lib/env.ts`:

```ts
function parseBooleanFlag(value: string | undefined) {
  return value?.trim().toLowerCase() === "true";
}

export function getWorkspaceFeatureFlags() {
  return {
    imageGeneration: parseBooleanFlag(
      process.env.IMAGE_GENERATION_ENABLED,
    ),
    videoGeneration: parseBooleanFlag(
      process.env.VIDEO_GENERATION_ENABLED,
    ),
  };
}
```

Do not create `/create/image` or `/create/video` pages in this plan.
The route-group layout passes an empty capability list until real image or
video APIs register those capabilities. An environment flag alone must never
expose a dead navigation link.

- [ ] **Step 6: 运行测试和检查**

```powershell
npm test -- src/components/workspace/navigation.test.ts src/lib/env.test.ts
npm run typecheck
npm run lint
```

Expected: PASS.

- [ ] **Step 7: 提交**

```powershell
git add .env.example src/lib/env.ts src/components/workspace
git commit -m "feat: add extensible workspace navigation"
```

---

### Task 2: 建立工作台状态和跨路由草稿

**Files:**
- Create: `src/components/workspace/workspace-reducer.ts`
- Create: `src/components/workspace/workspace-reducer.test.ts`
- Create: `src/components/workspace/workspace-state.tsx`
- Modify: `src/components/chat/types.ts`

- [ ] **Step 1: 写失败的状态测试**

```ts
import { describe, expect, it } from "vitest";
import {
  initialWorkspaceState,
  workspaceReducer,
} from "./workspace-reducer";

describe("workspace state", () => {
  it("preserves chat draft and selected session while navigating", () => {
    const withDraft = workspaceReducer(initialWorkspaceState, {
      type: "update-chat-draft",
      draft: {
        sessionId: "s1",
        input: "未发送内容",
        useKnowledge: true,
        useWeb: false,
      },
    });
    const selected = workspaceReducer(withDraft, {
      type: "select-session",
      sessionId: "s1",
    });

    expect(selected.activeSessionId).toBe("s1");
    expect(selected.chatDraft?.input).toBe("未发送内容");
  });

  it("opens only one workspace drawer at a time", () => {
    const open = workspaceReducer(initialWorkspaceState, {
      type: "open-drawer",
      drawer: "knowledge",
    });
    expect(open.drawer).toBe("knowledge");
    expect(
      workspaceReducer(open, { type: "close-drawer" }).drawer,
    ).toBeNull();
  });

  it("keeps pending attachments in memory until removed or sent", () => {
    const file = new File(["image"], "chart.png", {
      type: "image/png",
    });
    const withAttachment = workspaceReducer(initialWorkspaceState, {
      type: "set-pending-attachments",
      attachments: [
        {
          localId: "a1",
          file,
          previewUrl: "blob:preview",
          status: "queued",
        },
      ],
    });
    expect(withAttachment.pendingAttachments).toHaveLength(1);
    expect(
      workspaceReducer(withAttachment, {
        type: "remove-pending-attachment",
        localId: "a1",
      }).pendingAttachments,
    ).toEqual([]);
  });
});
```

- [ ] **Step 2: 运行测试并确认红灯**

Run:

```powershell
npm test -- src/components/workspace/workspace-reducer.test.ts
```

Expected: FAIL.

- [ ] **Step 3: 实现纯 reducer**

```ts
import type { PendingAttachment } from "@/components/chat/types";
import type {
  WorkspaceDrawerId,
} from "./types";

export interface WorkspaceChatDraft {
  sessionId: string;
  input: string;
  useKnowledge: boolean;
  useWeb: boolean;
}

export interface WorkspaceState {
  sidebarOpen: boolean;
  drawer: WorkspaceDrawerId;
  activeSessionId: string | null;
  chatDraft: WorkspaceChatDraft | null;
  pendingAttachments: PendingAttachment[];
}

export const initialWorkspaceState: WorkspaceState = {
  sidebarOpen: false,
  drawer: null,
  activeSessionId: null,
  chatDraft: null,
  pendingAttachments: [],
};

export type WorkspaceAction =
  | { type: "toggle-sidebar" }
  | { type: "close-sidebar" }
  | { type: "open-drawer"; drawer: Exclude<WorkspaceDrawerId, null> }
  | { type: "close-drawer" }
  | { type: "select-session"; sessionId: string }
  | { type: "update-chat-draft"; draft: WorkspaceChatDraft }
  | { type: "clear-chat-draft"; sessionId: string }
  | { type: "set-pending-attachments"; attachments: PendingAttachment[] }
  | { type: "remove-pending-attachment"; localId: string };

export function workspaceReducer(
  state: WorkspaceState,
  action: WorkspaceAction,
): WorkspaceState {
  switch (action.type) {
    case "toggle-sidebar":
      return { ...state, sidebarOpen: !state.sidebarOpen };
    case "close-sidebar":
      return { ...state, sidebarOpen: false };
    case "open-drawer":
      return { ...state, drawer: action.drawer };
    case "close-drawer":
      return { ...state, drawer: null };
    case "select-session":
      return {
        ...state,
        activeSessionId: action.sessionId,
        sidebarOpen: false,
      };
    case "update-chat-draft":
      return { ...state, chatDraft: action.draft };
    case "clear-chat-draft":
      return state.chatDraft?.sessionId === action.sessionId
        ? { ...state, chatDraft: null }
        : state;
    case "set-pending-attachments":
      return { ...state, pendingAttachments: action.attachments };
    case "remove-pending-attachment":
      return {
        ...state,
        pendingAttachments: state.pendingAttachments.filter(
          (attachment) => attachment.localId !== action.localId,
        ),
      };
  }
}
```

- [ ] **Step 4: 实现 Provider 与 Hook**

```tsx
"use client";

import {
  createContext,
  type Dispatch,
  useContext,
  useMemo,
  useReducer,
} from "react";
import type { ReactNode } from "react";
import {
  initialWorkspaceState,
  workspaceReducer,
} from "./workspace-reducer";

const WorkspaceStateContext = createContext<{
  state: typeof initialWorkspaceState;
  dispatch: Dispatch<
    Parameters<typeof workspaceReducer>[1]
  >;
} | null>(null);

export function WorkspaceStateProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(
    workspaceReducer,
    initialWorkspaceState,
  );
  const value = useMemo(() => ({ state, dispatch }), [state]);

  return (
    <WorkspaceStateContext.Provider value={value}>
      {children}
    </WorkspaceStateContext.Provider>
  );
}

export function useWorkspaceState() {
  const value = useContext(WorkspaceStateContext);
  if (!value) {
    throw new Error(
      "useWorkspaceState must be used within WorkspaceStateProvider.",
    );
  }
  return value;
}
```

Import `PendingAttachment` from `src/components/chat/types.ts`. Pending attachment `File` objects and object URLs may stay in this in-memory provider so navigation to settings and back does not discard the user's queue. The provider must revoke object URLs when an attachment is removed, successfully sent, or the provider unmounts. Do not serialize attachments or write them to browser storage.

Do not store API keys, decrypted credentials or completed message bodies in this provider.

- [ ] **Step 5: 运行测试并提交**

```powershell
npm test -- src/components/workspace/workspace-reducer.test.ts
npm run typecheck
npm run lint
git add src/components/workspace src/components/chat/types.ts
git commit -m "feat: preserve workspace navigation state"
```

Expected: all commands exit 0.

---

### Task 3: 创建工作台基础组件和设计令牌

**Files:**
- Create: `src/components/workspace/primitives.tsx`
- Create: `src/components/workspace/workspace-drawer.tsx`
- Create: `src/components/workspace/workspace-dialog.tsx`
- Create: `src/components/workspace/workspace-components.test.ts`
- Create: `src/app/workspace.css`
- Modify: `src/app/layout.tsx`

- [ ] **Step 1: 写失败的静态结构测试**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WorkspaceDialog } from "./workspace-dialog";
import { StatusBadge } from "./primitives";

describe("workspace primitives", () => {
  it("renders a viewport-centered accessible dialog", () => {
    const markup = renderToStaticMarkup(
      createElement(WorkspaceDialog, {
        open: true,
        title: "添加服务",
        onClose() {},
        children: createElement("p", null, "内容"),
      }),
    );
    expect(markup).toContain('role="dialog"');
    expect(markup).toContain('aria-modal="true"');
    expect(markup).toContain("workspace-dialog-backdrop");
  });

  it("renders status with text rather than color alone", () => {
    expect(
      renderToStaticMarkup(
        createElement(StatusBadge, {
          tone: "success",
          children: "连接正常",
        }),
      ),
    ).toContain("连接正常");
  });
});
```

- [ ] **Step 2: 运行测试并确认红灯**

```powershell
npm test -- src/components/workspace/workspace-components.test.ts
```

Expected: FAIL.

- [ ] **Step 3: 实现基础组件**

`primitives.tsx`:

```tsx
import type {
  HTMLAttributes,
  ReactNode,
} from "react";
import { cn } from "@/lib/utils";

export function PageHeader(props: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        {props.eyebrow ? (
          <span className="page-eyebrow">{props.eyebrow}</span>
        ) : null}
        <h1>{props.title}</h1>
        {props.description ? <p>{props.description}</p> : null}
      </div>
      {props.actions ? (
        <div className="page-actions">{props.actions}</div>
      ) : null}
    </header>
  );
}

export function SectionPanel({
  className,
  ...props
}: HTMLAttributes<HTMLElement>) {
  return (
    <section
      {...props}
      className={cn("section-panel", className)}
    />
  );
}

export function StatusBadge(props: {
  tone: "neutral" | "info" | "success" | "warning" | "error";
  children: ReactNode;
}) {
  return (
    <span className="status-badge" data-tone={props.tone}>
      <span aria-hidden="true" className="status-dot" />
      {props.children}
    </span>
  );
}
```

`workspace-dialog.tsx` must use a portal to `document.body`, lock focus, close non-dangerous dialogs on Escape, restore focus, and render:

```tsx
<div className="workspace-dialog-backdrop">
  <section
    className="workspace-dialog"
    role="dialog"
    aria-modal="true"
    aria-labelledby={titleId}
  >
    ...
  </section>
</div>
```

`workspace-drawer.tsx` uses `role="dialog"`, `aria-modal="true"` on mobile, Escape handling and focus restoration.

- [ ] **Step 4: 添加工作台 CSS**

`src/app/workspace.css` begins with:

```css
:root {
  --workspace-bg: #f6f7f8;
  --workspace-panel: #ffffff;
  --workspace-subtle: #f1f3f5;
  --workspace-hover: #eceff2;
  --workspace-border: #e1e4e8;
  --workspace-text: #17191c;
  --workspace-muted: #656b73;
  --workspace-brand: #62aee8;
  --workspace-brand-soft: #eaf5fd;
  --workspace-danger: #b42318;
  --workspace-warning: #a15c00;
  --workspace-success: #147d64;
  --workspace-sidebar-width: 248px;
  --workspace-radius: 10px;
}

.workspace-dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgb(20 24 28 / 34%);
}

.workspace-dialog {
  width: min(620px, 100%);
  max-height: calc(100vh - 40px);
  overflow: auto;
  border: 1px solid var(--workspace-border);
  border-radius: 14px;
  background: var(--workspace-panel);
  box-shadow: 0 24px 80px rgb(20 24 28 / 18%);
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    scroll-behavior: auto !important;
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

Import `./workspace.css` from `src/app/layout.tsx`.

- [ ] **Step 5: 运行检查并提交**

```powershell
npm test -- src/components/workspace/workspace-components.test.ts
npm run typecheck
npm run lint
git add src/app/layout.tsx src/app/workspace.css src/components/workspace
git commit -m "feat: add workspace design system"
```

Expected: PASS.

---

### Task 4: 建立共享路由布局和侧栏

**Files:**
- Create: `src/app/(workspace)/layout.tsx`
- Move: `src/app/page.tsx` to `src/app/(workspace)/page.tsx`
- Create: `src/components/workspace/workspace-shell.tsx`
- Create: `src/components/workspace/workspace-sidebar.tsx`
- Create: `src/components/workspace/workspace-header.tsx`
- Create: `src/components/workspace/workspace-shell.test.ts`
- Modify: `src/lib/auth/admin.ts`
- Modify: `src/components/chat/types.ts`

- [ ] **Step 1: 写失败的侧栏测试**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WorkspaceSidebar } from "./workspace-sidebar";

it("renders branding, new chat, sessions, models and authorized admin link", () => {
  const markup = renderToStaticMarkup(
    createElement(WorkspaceSidebar, {
      navigation: [
        { id: "chat", label: "对话", href: "/", icon: () => null, group: "primary" },
        { id: "models", label: "模型与 API", href: "/settings/models", icon: () => null, group: "secondary" },
        { id: "admin", label: "管理后台", href: "/admin", icon: () => null, group: "secondary" },
      ],
      sessions: [
        {
          id: "s1",
          title: "测试会话",
          modelDisplayName: "DeepSeek V4 Flash",
          pinned: false,
          updatedAt: "2026-06-21T00:00:00.000Z",
        },
      ],
      authenticated: true,
      userEmail: "owner@example.com",
    }),
  );
  expect(markup).toContain("零雪AI");
  expect(markup).toContain("新建对话");
  expect(markup).toContain("DeepSeek V4 Flash");
  expect(markup).toContain("管理后台");
});
```

- [ ] **Step 2: 运行测试并确认红灯**

```powershell
npm test -- src/components/workspace/workspace-shell.test.ts
```

Expected: FAIL.

- [ ] **Step 3: 增加管理员导航查询**

First normalize the session DTO used by the shared sidebar in
`src/components/chat/types.ts`:

```ts
export interface SessionSummary {
  id: string;
  title: string;
  providerModelId: string | null;
  modelDisplayName: string;
  pinned: boolean;
  updatedAt: string;
}
```

Update `listRecentSessions` in the provider plan repository task to map
database snake-case columns to this serializable UI DTO.

Add to `src/lib/auth/admin.ts`:

```ts
export async function canAccessAdminNavigation() {
  try {
    await requireAdminUser();
    return true;
  } catch (error) {
    if (
      error instanceof AdminAccessError &&
      (error.status === 401 || error.status === 403)
    ) {
      return false;
    }
    throw error;
  }
}
```

This may bootstrap an allowlisted authenticated user. Do not expose role data to the browser beyond the boolean.

- [ ] **Step 4: 实现服务端布局**

`src/app/(workspace)/layout.tsx`:

```tsx
import type { ReactNode } from "react";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { buildWorkspaceNavigation } from "@/components/workspace/navigation";
import type { WorkspaceGenerationCapability } from "@/components/workspace/types";
import { canAccessAdminNavigation } from "@/lib/auth/admin";
import { listRecentSessions } from "@/lib/chat/repository";
import { getWorkspaceFeatureFlags, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const configured = isSupabaseConfigured();
  const flags = getWorkspaceFeatureFlags();
  const availableGenerationCapabilities:
    WorkspaceGenerationCapability[] = [];
  let userEmail: string | null = null;
  let sessions: Awaited<ReturnType<typeof listRecentSessions>> = [];
  let administrator = false;

  if (configured) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      userEmail = data.user.email ?? null;
      sessions = await listRecentSessions(supabase, data.user.id);
      administrator = await canAccessAdminNavigation();
    }
  }

  return (
    <WorkspaceShell
      configured={configured}
      userEmail={userEmail}
      sessions={sessions}
      navigation={buildWorkspaceNavigation({
        authenticated: Boolean(userEmail),
        administrator,
        ...flags,
        availableGenerationCapabilities,
      })}
    >
      {children}
    </WorkspaceShell>
  );
}
```

- [ ] **Step 5: 实现客户端 Shell 和侧栏**

`WorkspaceShell` wraps children in `WorkspaceStateProvider`, renders:

```tsx
<div className="workspace-shell">
  <WorkspaceSidebar ... />
  <div className="workspace-main">
    {children}
  </div>
  <button className="workspace-scrim" ... />
</div>
```

`WorkspaceSidebar` requirements:

- Logo `/lxueai-logo.png`.
- Search filters sessions in component state.
- Session links use `href={{ pathname: "/", query: { session: id } }}`.
- New chat links to `/`.
- Primary and secondary navigation are separate.
- Account block shows login label or email.
- Admin link comes only from `navigation`.

`WorkspaceHeader` accepts `title`, `description`, `actions`, mobile navigation callback and drawer callback.

- [ ] **Step 6: 添加两栏和移动样式**

```css
.workspace-shell {
  display: grid;
  grid-template-columns: var(--workspace-sidebar-width) minmax(0, 1fr);
  min-height: 100vh;
  max-height: 100vh;
  overflow: hidden;
  background: var(--workspace-bg);
}

.workspace-main {
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

@media (max-width: 760px) {
  .workspace-shell {
    grid-template-columns: minmax(0, 1fr);
  }
  .workspace-sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 70;
    width: min(88vw, 320px);
    transform: translateX(-100%);
  }
  .workspace-sidebar[data-open="true"] {
    transform: translateX(0);
  }
}
```

- [ ] **Step 7: 运行测试并提交**

```powershell
npm test -- src/components/workspace
npm run typecheck
npm run lint
git add src/app src/components/workspace src/lib/auth/admin.ts
git commit -m "feat: add shared workspace shell"
```

Expected: PASS and URLs remain `/`, `/settings/models`, `/admin`.

---

### Task 5: 把聊天迁入中央工作区并拆分抽屉

**Files:**
- Modify: `src/app/(workspace)/page.tsx`
- Modify: `src/components/chat/chat-workspace.tsx`
- Modify: `src/components/chat/chat-header.tsx`
- Modify: `src/components/chat/composer.tsx`
- Modify: `src/components/chat/message-list.tsx`
- Modify: `src/components/chat/types.ts`
- Modify: `src/components/chat/chat-components.test.ts`
- Create: `src/components/workspace/knowledge-drawer.tsx`
- Create: `src/components/workspace/tools-drawer.tsx`
- Create: `src/components/workspace/session-drawer.tsx`
- Create: `src/components/workspace/drawers.test.ts`
- Create: `src/app/(workspace)/knowledge/page.tsx`
- Create: `src/components/knowledge/knowledge-workspace-page.tsx`
- Create: `src/components/knowledge/knowledge-workspace-page.test.ts`
- Delete: `src/components/chat/workspace-panel.tsx`
- Delete or repurpose: `src/components/chat/history-sidebar.tsx`

- [ ] **Step 1: 写失败的聊天头部和抽屉测试**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChatHeader } from "./chat-header";
import { KnowledgeDrawer } from "@/components/workspace/knowledge-drawer";

it("renders the current model, credential source and drawer actions", () => {
  const markup = renderToStaticMarkup(
    createElement(ChatHeader, {
      selectedModelId: "m1",
      models: [
        {
          id: "m1",
          displayName: "DeepSeek V4 Flash",
          source: "user",
          capabilities: ["chat", "reasoning", "tools"],
        },
      ],
      onModelChange() {},
      onOpenKnowledge() {},
      onOpenTools() {},
      onOpenSession() {},
      onOpenNavigation() {},
    }),
  );
  expect(markup).toContain("DeepSeek V4 Flash");
  expect(markup).toContain("用户密钥");
  expect(markup).toContain("会话信息");
});

it("renders knowledge upload and storage state in a drawer", () => {
  const markup = renderToStaticMarkup(
    createElement(KnowledgeDrawer, {
      open: true,
      authenticated: true,
      uploadState: "idle",
      usage: null,
      onClose() {},
      async onUploadKnowledge() {},
    }),
  );
  expect(markup).toContain("知识库");
  expect(markup).toContain("上传文档");
});
```

- [ ] **Step 2: 运行测试并确认红灯**

```powershell
npm test -- src/components/chat/chat-components.test.ts src/components/workspace/drawers.test.ts
```

Expected: FAIL because the new props and drawers do not exist.

- [ ] **Step 3: 更新聊天页面数据输入**

After provider plan Task 13 service behavior is complete, `ChatWorkspaceProps` must contain:

```ts
export interface AvailableChatModel {
  id: string;
  displayName: string;
  source: "user" | "platform";
  capabilities: ProviderCapability[];
}

export interface ChatWorkspaceProps {
  userEmail?: string | null;
  isConfigured: boolean;
  availableModels: AvailableChatModel[];
  defaultModelId?: string;
  initialSessionId?: string;
  initialSessions: SessionSummary[];
  usage?: UsageSnapshot | null;
}
```

`src/app/(workspace)/page.tsx` reads optional `searchParams.session`, validates ownership through repository functions and passes the selected session ID and available models.

- [ ] **Step 4: 简化 ChatWorkspace**

Remove:

- Outer `<main className="workspace">`.
- `HistorySidebar`.
- `WorkspacePanel`.
- Old right-panel state.

Render:

```tsx
<section className="chat-workspace">
  <ChatHeader ... />
  {routeStatus ? <ProviderRouteBanner {...routeStatus} /> : null}
  <MessageList ... />
  <Composer ... />
  <KnowledgeDrawer ... />
  <ToolsDrawer ... />
  <SessionDrawer ... />
</section>
```

Use `useWorkspaceState()` for drawer, mobile navigation, draft and pending attachments. Persist draft text with:

```ts
useEffect(() => {
  dispatch({
    type: "update-chat-draft",
    draft: { sessionId, input, useKnowledge, useWeb },
  });
}, [dispatch, input, sessionId, useKnowledge, useWeb]);
```

Clear the draft and pending attachments only after a successful send. Revoke every removed or cleared object URL.

- [ ] **Step 5: 实现三个抽屉**

- `KnowledgeDrawer` preserves upload, storage and indexing status.
- `ToolsDrawer` lists enabled capability clients and hides unavailable actions.
- `SessionDrawer` displays model, credential source, session usage and fallback state.

All use `WorkspaceDrawer`.

Create `/knowledge` as a central workspace page using existing knowledge upload, reindex and storage usage APIs. It must not invent document-list data that the backend does not provide. Render upload, indexing action, quota and configuration state. The quick drawer links to this page for full management.

- [ ] **Step 6: 重做输入区和消息样式**

Requirements:

- Composer maximum width 860px.
- Input stays at bottom of `.chat-workspace`.
- Knowledge and web toggles remain.
- Image attach button appears only for a model with `vision`.
- Tools that do not fit at 390px move into a compact menu or horizontally scrollable toolbar.
- Message source links, reasoning blocks, errors and retry remain.
- Snowflake background belongs to `.workspace-main::before`, not the composer or dialog.

- [ ] **Step 7: 运行聊天测试并提交**

```powershell
npm test -- src/components/chat src/components/workspace/drawers.test.ts src/components/knowledge
npm run typecheck
npm run lint
git add src/app/'(workspace)'/page.tsx src/components/chat src/components/workspace src/app/workspace.css
git commit -m "feat: migrate chat into workspace"
```

Expected: PASS.

---

### Task 6: 建立统一的未登录工作台状态

**Files:**
- Create: `src/components/auth/login-workspace-state.tsx`
- Create: `src/components/auth/login-workspace-state.test.ts`
- Create: `src/app/(workspace)/account/page.tsx`
- Create: `src/components/auth/account-workspace-state.tsx`
- Modify: `src/components/auth/login-form.tsx`
- Modify: `src/app/(workspace)/page.tsx`
- Modify: `src/app/workspace.css`

- [ ] **Step 1: 写失败的登录状态测试**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LoginWorkspaceState } from "./login-workspace-state";

it("renders login in the central workspace rather than a side panel", () => {
  const markup = renderToStaticMarkup(
    createElement(LoginWorkspaceState),
  );
  expect(markup).toContain("登录零雪AI");
  expect(markup).toContain("邮箱登录");
  expect(markup).toContain("lxueai-logo.png");
  expect(markup).not.toContain("side-panel");
});
```

- [ ] **Step 2: 运行测试并确认红灯**

```powershell
npm test -- src/components/auth/login-workspace-state.test.ts
```

Expected: FAIL.

- [ ] **Step 3: 实现中央登录卡片**

```tsx
import Image from "next/image";
import { LoginForm } from "./login-form";

export function LoginWorkspaceState() {
  return (
    <section className="login-workspace-state">
      <Image
        src="/lxueai-logo.png"
        alt="零雪AI"
        width={72}
        height={72}
        priority
      />
      <div>
        <span className="page-eyebrow">LxueAI Workspace</span>
        <h1>登录零雪AI</h1>
        <p>登录后使用对话、模型 API、知识库和管理功能。</p>
      </div>
      <LoginForm />
    </section>
  );
}
```

`LoginForm` uses workspace button, input, focus and error classes. Do not duplicate magic-link business logic.

- [ ] **Step 4: 接入聊天页面**

When unauthenticated, `/` still renders the complete shell and central `LoginWorkspaceState`. Composer and message list do not render.

Create `/account` with `AccountWorkspaceState`. Authenticated users see their email, current plan/quota summary and the existing logout action. Unauthenticated users see `LoginWorkspaceState`. Do not create profile fields that the backend does not support.

- [ ] **Step 5: 运行测试并提交**

```powershell
npm test -- src/components/auth src/components/chat
npm run typecheck
npm run lint
git add src/components/auth src/app/'(workspace)'/page.tsx src/app/'(workspace)'/account src/app/workspace.css
git commit -m "feat: add workspace login state"
```

Expected: PASS.

---

### Task 7: 实现 Codex 风格模型与 API 页面

**Prerequisite:** Provider plan Tasks 7 and 8 APIs are complete.

**Files:**
- Create: `src/app/(workspace)/settings/models/page.tsx`
- Create: `src/components/model-settings/model-settings-client.tsx`
- Create: `src/components/model-settings/provider-dialog.tsx`
- Create: `src/components/model-settings/model-settings.test.ts`
- Modify: `src/app/workspace.css`

- [ ] **Step 1: 写失败的页面与弹窗测试**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProviderDialog } from "./provider-dialog";
import { ModelSettingsClient } from "./model-settings-client";

it("renders capability defaults and connections", () => {
  const markup = renderToStaticMarkup(
    createElement(ModelSettingsClient, {
      initialData: {
        capabilities: [],
        connections: [],
        providers: [],
      },
    }),
  );
  expect(markup).toContain("能力默认值");
  expect(markup).toContain("服务连接");
  expect(markup).toContain("添加服务");
});

it("renders the three-step viewport dialog without model-name input", () => {
  const markup = renderToStaticMarkup(
    createElement(ProviderDialog, {
      open: true,
      scope: "user",
      providers: [
        {
          slug: "deepseek",
          displayName: "DeepSeek",
          apiKeyUrl: "https://platform.deepseek.com/",
          kind: "llm",
        },
      ],
      onClose() {},
      onSaved() {},
    }),
  );
  expect(markup).toContain("选择服务商");
  expect(markup).toContain("前往官网获取 API Key");
  expect(markup).not.toContain("输入模型名称");
  expect(markup).toContain("workspace-dialog-backdrop");
});
```

- [ ] **Step 2: 运行测试并确认红灯**

```powershell
npm test -- src/components/model-settings/model-settings.test.ts
```

Expected: FAIL.

- [ ] **Step 3: 实现服务端页面**

Authenticate the user, redirect unauthenticated users to `/?login=required`, load serializable settings through repository functions, and render:

```tsx
<div className="workspace-page workspace-page-models">
  <ModelSettingsClient initialData={data} />
</div>
```

- [ ] **Step 4: 实现三步弹窗**

```ts
type DialogStep = "provider" | "credential" | "models";
type ValidationState = "idle" | "validating" | "success" | "error";
```

Rules:

- Keep API Key only in component state.
- Clear API Key on close and successful save.
- Preserve it after validation failure.
- Custom provider shows Base URL.
- Validation uses `/api/provider-connections/validate`.
- Save uses `/api/provider-connections`.
- Discovered models are checkboxes.
- Official link uses `target="_blank"` and `rel="noreferrer noopener"`.
- Dialog uses `WorkspaceDialog`.

- [ ] **Step 5: 实现页面布局**

Desktop:

```css
.model-settings-grid {
  display: grid;
  grid-template-columns: minmax(280px, 0.8fr) minmax(0, 1.4fr);
  gap: 20px;
}
```

Mobile below 760px becomes one column. Connection cards show source, masked key, validation state, models, capabilities and actions.

Future `image_generation` and `video_generation` capability defaults render only when flags and API data contain them.

- [ ] **Step 6: 运行测试并提交**

```powershell
npm test -- src/components/model-settings/model-settings.test.ts
npm run typecheck
npm run lint
git add src/app/'(workspace)'/settings src/components/model-settings src/app/workspace.css
git commit -m "feat: add workspace model settings"
```

Expected: PASS.

---

### Task 8: 实现 Codex 风格管理后台

**Prerequisite:** Provider plan Task 14 administrator APIs are complete.

**Files:**
- Create: `src/app/(workspace)/admin/layout.tsx`
- Create: `src/app/(workspace)/admin/page.tsx`
- Create: `src/components/admin/admin-dashboard.tsx`
- Create: `src/components/admin/admin-navigation.tsx`
- Create: `src/components/admin/provider-section.tsx`
- Create: `src/components/admin/routes-section.tsx`
- Create: `src/components/admin/policy-section.tsx`
- Create: `src/components/admin/users-section.tsx`
- Create: `src/components/admin/health-section.tsx`
- Create: `src/components/admin/audit-section.tsx`
- Create: `src/components/admin/admin-dashboard.test.ts`
- Modify: `src/app/workspace.css`

- [ ] **Step 1: 写失败的管理后台测试**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  AdminDashboard,
  emptyAdminDashboardData,
} from "./admin-dashboard";

it("renders all administrator sections inside the workspace", () => {
  const markup = renderToStaticMarkup(
    createElement(AdminDashboard, {
      initialData: emptyAdminDashboardData(),
    }),
  );
  for (const label of [
    "服务与模型",
    "能力默认值",
    "用户 API 策略",
    "用户与角色",
    "用量与健康状态",
    "安全审计",
  ]) {
    expect(markup).toContain(label);
  }
  expect(markup).toContain("admin-overview");
});
```

- [ ] **Step 2: 运行测试并确认红灯**

```powershell
npm test -- src/components/admin/admin-dashboard.test.ts
```

Expected: FAIL.

- [ ] **Step 3: 实现管理员保护布局**

```tsx
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AdminAccessError, requireAdminUser } from "@/lib/auth/admin";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  try {
    await requireAdminUser();
  } catch (error) {
    if (error instanceof AdminAccessError) {
      redirect("/");
    }
    throw error;
  }
  return children;
}
```

- [ ] **Step 4: 实现服务端页面和分区组件**

`page.tsx` loads all data through repositories, never by calling its own HTTP routes.

`AdminDashboard` owns active section state only. Each section component owns its form state and calls the corresponding `/api/admin/*` endpoint.

Reuse `ProviderDialog` with `scope="platform"` and admin endpoint prefix.

Health and audit sections render only safe fields. Never pass:

- `encrypted_secret`
- `encryption_nonce`
- `encryption_tag`
- prompt text
- reply text

- [ ] **Step 5: 实现响应式后台**

Desktop:

- Compact overview metrics.
- Left section navigation within central page.
- Main section content with tables and forms.

Below 900px:

- Section navigation becomes horizontal scroll or select.
- Tables use bounded horizontal scroll.
- Provider dialog remains viewport-centered.

- [ ] **Step 6: 运行测试并提交**

```powershell
npm test -- src/components/admin/admin-dashboard.test.ts src/lib/auth
npm run typecheck
npm run lint
git add src/app/'(workspace)'/admin src/components/admin src/app/workspace.css
git commit -m "feat: add workspace administration"
```

Expected: PASS.

---

### Task 9: 清理旧三栏样式并更新文档

**Files:**
- Modify: `src/app/globals.css`
- Modify: `src/app/workspace.css`
- Delete: obsolete chat layout files confirmed unused by `rg`
- Modify: `README.md`

- [ ] **Step 1: 确认旧选择器和组件引用**

Run:

```powershell
Get-ChildItem -Recurse -File src | Select-String -Pattern "workspace-panel|side-panel|history-panel|mode-switch|lxue-crystal.svg"
```

Expected: only intentional compatibility references remain. Do not delete classes still used by tests or migrated components.

- [ ] **Step 2: 删除旧三栏 CSS**

Remove obsolete rules for:

- `.workspace` three-column grid.
- `.history-panel`.
- `.side-panel`.
- `.panel-tabs`.
- `.panel-section`.
- `.mode-switch` after model selector migration.
- old drawer backdrop.

Keep shared form, message and attachment rules until their replacement classes are confirmed in rendered pages.

- [ ] **Step 3: 确保品牌背景只在中央工作区**

Use:

```css
.workspace-main {
  position: relative;
  isolation: isolate;
}

.workspace-main::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  content: "";
  background:
    url("/lxueai-snowflake.png") center / min(76vw, 980px) auto no-repeat;
  opacity: 0.055;
  pointer-events: none;
}
```

Dialogs and drawers use z-index above this layer.

- [ ] **Step 4: 更新 README**

Document:

- Shared workspace routes.
- User model/API page.
- Administrator page.
- Feature flags:

```bash
IMAGE_GENERATION_ENABLED=false
VIDEO_GENERATION_ENABLED=false
```

- Flags do not create API capability; they only expose routes when corresponding implementation exists.
- User-supplied Logo and snowflake asset paths.

- [ ] **Step 5: 运行检查并提交**

```powershell
npm test
npm run typecheck
npm run lint
npm run build
git add src/app README.md src/components
git commit -m "refactor: remove legacy three-panel UI"
```

Expected: all commands exit 0.

---

### Task 10: 浏览器、移动端、无障碍和安全验收

**Files:**
- No production files unless verification finds a defect.

- [ ] **Step 1: 启动应用**

```powershell
npm run dev -- -p 63763
```

Expected: the app compiles and `http://localhost:63763/` responds.

- [ ] **Step 2: 验证桌面工作台 1440×900**

Check:

- Sidebar width and central alignment.
- Chat content and composer maximum width.
- Logo clarity.
- Snowflake opacity does not reduce text contrast.
- Model selector shows source.
- Knowledge, tools and session drawers overlay without shifting content.
- Settings and admin routes preserve the shell.
- No empty image/video navigation items while flags are false.

- [ ] **Step 3: 验证移动端 390×844**

Check:

- Sidebar opens as a full-height drawer.
- Header contains only navigation, title and primary action.
- Composer toolbar does not overflow.
- Model selection uses compact or bottom-panel presentation.
- Settings cards stack vertically.
- Admin tables remain usable.

- [ ] **Step 4: 验证弹窗几何居中**

For provider and confirmation dialogs at both viewport sizes:

```ts
const rect = await dialog.boundingBox();
const viewport = page.viewportSize();
expect(Math.abs(rect.x + rect.width / 2 - viewport.width / 2)).toBeLessThan(3);
expect(Math.abs(rect.y + rect.height / 2 - viewport.height / 2)).toBeLessThan(3);
```

Also verify scrollability when dialog content exceeds viewport height.

- [ ] **Step 5: 验证键盘与焦点**

- Tab reaches all sidebar, header, form and drawer controls.
- Escape closes non-dangerous dialog/drawer.
- Focus returns to the trigger.
- Modal focus does not escape into the page.
- Status includes text.
- Reduced motion removes significant transitions.

- [ ] **Step 6: 验证原有功能**

- Login and logout.
- New chat and session switching.
- Chat streaming, stop and retry.
- Image attachment.
- Knowledge upload and retrieval.
- Web search.
- User API validation, discovery, save, update, disable and delete.
- Session model switch.
- Administrator provider, route, policy, role, health and audit actions.

- [ ] **Step 7: 验证安全边界**

Inspect DOM, network payloads and application logs for:

- API Key plaintext.
- `encrypted_secret`.
- `encryption_nonce`.
- `encryption_tag`.
- Authorization headers returned to the browser.

Close the provider dialog and confirm component state no longer contains the API Key.

- [ ] **Step 8: 最终自动化检查**

```powershell
git status --short
npm test
npm run typecheck
npm run lint
npm run build
```

Expected: clean intended worktree and all commands pass.

- [ ] **Step 9: 提交验收修复**

If verification required changes:

```powershell
git add src README.md
git commit -m "fix: polish workspace verification"
```

If no change was required, do not create an empty commit.

---

## 实施规则

- 每个 TypeScript 行为变更严格执行红灯、绿灯、重构。
- 每个任务完成后做规格审查和代码质量审查。
- 不在 UI 组件中复制提供商路由、加密、配额或权限逻辑。
- 不记录、缓存或回传 API Key。
- 不创建未实现的图像或视频页面。
- 不显示百度千帆。
- 不提供手动模型名称输入。
- 所有页面使用用户提供的 Logo 和雪花资源。
- 原多模型计划的底层任务优先于依赖它们的 UI 任务。
