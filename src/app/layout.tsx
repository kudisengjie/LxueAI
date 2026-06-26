import type { Metadata } from "next";
import "./globals.css";
import "./workspace.css";

export const metadata: Metadata = {
  title: "零雪AI",
  description: "零雪AI 智能工作台",
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/lxueai-logo.png",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
