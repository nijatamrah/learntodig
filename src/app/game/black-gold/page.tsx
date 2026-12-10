import { redirect } from "next/navigation";
import BlackGoldGame from "@/components/BlackGoldGame";
import { isLive } from "@/lib/games/registry";

export const metadata = { title: "FETP: From Exploration To Production | LearntoDig" };

export default function BlackGoldPage() {
  if (!isLive("black-gold")) redirect("/game"); // hələlik bağlıdır; açmaq üçün registry.ts-də live: true
  return (
    <main className="min-h-screen py-8 px-4">
      <BlackGoldGame />
    </main>
  );
}
