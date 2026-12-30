import type { Metadata } from "next";
import { YouView } from "@/components/app/you";
import { currentUser } from "@/lib/server/backend";
import { tr } from "@/lib/i18n";

export const metadata: Metadata = { get title() { return tr("Your profile"); } };

export default async function ProfilePage() {
  return <YouView user={(await currentUser())!} />;
}
