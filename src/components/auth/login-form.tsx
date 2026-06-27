"use client";

import { Smartphone } from "lucide-react";
import { useActionState } from "react";

import { requestPhoneOtp, type LoginState } from "@/app/auth/actions";

const initialState: LoginState = { status: "idle" };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(
    requestPhoneOtp,
    initialState,
  );

  return (
    <form action={formAction} className="login-form">
      <label htmlFor="phone">手机号登录</label>
      <div className="login-row">
        <input
          id="phone"
          name="phone"
          type="tel"
          placeholder="输入手机号，例如 13800138000"
          autoComplete="tel"
          required
        />
        <button type="submit" disabled={pending}>
          <Smartphone aria-hidden="true" size={17} />
          {pending ? "发送中" : "发送验证码"}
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
