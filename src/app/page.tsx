import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession, readAuth } from "@/features/auth/server";
import { PublicHomePage } from "@/features/discovery/public-home-page";

export const metadata: Metadata = {
  title: { absolute: "ANGI — Hôm nay ăn gì?" },
  description:
    "ANGI gợi ý món hợp khẩu vị, xếp thành lộ trình ăn từng ngày và cùng bạn lên kế hoạch qua trò chuyện với trợ lý AI.",
};

export default async function HomePage() {
  const auth = readAuth(await getSession());
  // Staff and owners land on their workspace; Travelers and guests stay on the homepage.
  if (auth?.user.role === "RESTAURANT_OWNER") redirect("/restaurant");
  if (auth?.user.role === "MOD") redirect("/moderation");
  return <PublicHomePage user={auth?.user ?? null} />;
}
