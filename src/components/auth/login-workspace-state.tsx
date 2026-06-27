import Image from "next/image";

import { LoginForm } from "./login-form";

interface LoginWorkspaceStateProps {
  configured: boolean;
}

export function LoginWorkspaceState({ configured }: LoginWorkspaceStateProps) {
  return (
    <section className="auth-workspace-state">
      <div className="auth-card section-panel">
        <Image
          src="/lxueai-logo.png"
          alt="零雪AI"
          width={72}
          height={72}
          className="auth-card-logo"
          priority
        />
        <div>
          <p className="page-eyebrow">LxueAI Workspace</p>
          <h1>登录零雪AI</h1>
          <p>
            使用邮箱 Magic Link 登录后，可以继续对话、管理知识库和配置模型 API。
          </p>
        </div>
        {configured ? (
          <LoginForm />
        ) : (
          <div className="auth-config-warning" role="alert">
            <strong>需要配置 Supabase</strong>
            <span>
              请先填写 NEXT_PUBLIC_SUPABASE_URL、NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY 和 SUPABASE_SERVICE_ROLE_KEY。
            </span>
          </div>
        )}
      </div>
    </section>
  );
}