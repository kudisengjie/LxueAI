import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "零雪AI",
  description: "零雪AI 对话工作台",
  icons: {
    icon: "/lxue-crystal.svg",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
