import type { Metadata } from "next";
import { YouView } from "@/components/app/you";
import { currentUser } from "@/lib/server/backend";

export const metadata: Metadata = { title: "Your profile" };

export default async function ProfilePage() {
  return <YouView user={(await currentUser())!} />;
}
