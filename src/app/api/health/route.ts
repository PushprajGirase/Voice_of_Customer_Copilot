import { NextResponse } from "next/server";
import { getConfiguredLLMProviderName, getActiveLLMProvider } from "@/lib/llm/provider";
import { isSupabaseConfigured } from "@/lib/env";

export async function GET() {
  const llm = getActiveLLMProvider();
  return NextResponse.json({
    ok: true,
    storageMode: isSupabaseConfigured() ? "supabase" : "sandbox",
    llmProvider: llm ? `${llm.name}:${llm.model}` : `heuristic-fallback(${getConfiguredLLMProviderName()})`,
    timestamp: new Date().toISOString(),
  });
}
