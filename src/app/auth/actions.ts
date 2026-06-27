"use server";

import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface LoginState {
  status: "idle" | "sent" | "error";
  message?: string;
}

function normalizePhoneNumber(value: FormDataEntryValue | null) {
  const raw = String(value ?? "").trim();
  const compact = raw.replace(/[\s-]/g, "");

  if (/^1\d{10}$/.test(compact)) {
    return `+86${compact}`;
  }

  if (/^86\d{11}$/.test(compact)) {
    return `+${compact}`;
  }

  return compact;
}

export async function requestPhoneOtp(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  if (!isSupabaseConfigured()) {
    return {
      status: "error",
      message: "当前是本地测试模式。配置 Supabase 后即可发送手机号验证码。",
    };
  }

  const phone = normalizePhoneNumber(formData.get("phone"));
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    return {
      status: "error",
      message: "请输入有效手机号，例如 13800138000 或 +8613800138000。",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({ phone });

  if (error) {
    return { status: "error", message: error.message };
  }

  return {
    status: "sent",
    message: "验证码已发送，请在手机短信中查看。",
  };
}

export async function requestMagicLink(
  previousState: LoginState,
  formData: FormData,
) {
  return requestPhoneOtp(previousState, formData);
}

export async function signOut() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }

  redirect("/");
}
