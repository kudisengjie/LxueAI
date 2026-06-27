import Image from "next/image";
import Link from "next/link";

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
            使用手机号验证码登录后，可以继续对话、管理知识库和配置模型 API。
          </p>
        </div>
        {configured ? (
          <LoginForm />
        ) : (
          <div className="auth-config-warning" role="status">
            <strong>本地测试模式</strong>
            <span>
              你可以先回到对话页测试界面。需要真实模型回复时，在 .env.local 填写 DEEPSEEK_API_KEY；需要云端账号、会话和 API Key 持久化时，再连接 Supabase。
            </span>
            <Link className="drawer-link-button" href="/settings/models">
              去配置模型与 API
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
