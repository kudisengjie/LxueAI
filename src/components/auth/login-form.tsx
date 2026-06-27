"use client";

import { Mail } from "lucide-react";
import { useActionState } from "react";

import { requestMagicLink, type LoginState } from "@/app/auth/actions";

const initialState: LoginState = { status: "idle" };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(
    requestMagicLink,
    initialState,
  );

  return (
    <form action={formAction} className="login-form">
      <label htmlFor="email">邮箱登录</label>
      <div className="login-row">
        <input
          id="email"
          name="email"
          type="email"
          placeholder="name@example.com"
          autoComplete="email"
          required
        />
        <button type="submit" disabled={pending}>
          <Mail aria-hidden="true" size={17} />
          {pending ? "发送中" : "发送链接"}
        </button>
      </div>
      {state.message ? (
        <p className={state.status === "error" ? "form-error" : "form-note"}>
          {state.message}
        </p>
      ) : null}
    </form>
  );
}