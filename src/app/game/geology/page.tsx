import { redirect } from "next/navigation";
import GeologyGame from "@/components/games/GeologyGame";
import { isLive } from "@/lib/games/registry";

export const metadata = { title: "Kəşfiyyatçı | LearntoDig" };

export default function GeologyGamePage() {
  if (!isLive("geology")) redirect("/game"); // hələlik bağlıdır; açmaq üçün registry.ts-də live: true
  return <GeologyGame />;
}
