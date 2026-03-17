import { NextRequest, NextResponse } from "next/server";
import { chatWithLLM, toChatMessages } from "@/lib/llm";
import { WELFARE_AGENT_PROMPT } from "@/lib/prompts";
import { getSession, addMessage, setLanguage, clearSession } from "@/lib/sms-store";
import { searchSchemes, type UserProfile } from "@/lib/myscheme";
import schemes from "@/data/schemes.json";
import { matchSchemes } from "@/lib/schemes";
import type { CitizenProfile, Scheme } from "@/lib/types";

/* ── Helpers (same as webhook route) ──────────────── */

function extractProfile(text: string): UserProfile | null {
  const match = text.match(/\[PROFILE_COMPLETE:\s*(\{[^}]+\})\]/);
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

function toLocalProfile(profile: UserProfile): CitizenProfile {
  const casteMap: Record<string, "general" | "obc" | "sc" | "st" | "ews"> = {
    General: "general", OBC: "obc", SC: "sc", ST: "st",
  };
  return {
    gender: profile.gender === "Male" ? "male" : profile.gender === "Female" ? "female" : "other",
    age: profile.age,
    state: profile.state,
    category: casteMap[profile.caste || "General"] || "general",
    bplCard: profile.isBpl,
    hasDisability: profile.disability,
  };
}

async function searchForProfile(profile: UserProfile, language: string): Promise<string> {
  try {
    const result = await searchSchemes(profile, { lang: language, size: 10 });
    if (result.total > 0) {
      let data = `${result.total} schemes found. Top matches:\n`;
      data += result.schemes
        .slice(0, 5)
        .map((s, i) => `${i + 1}. ${s.schemeName} — ${s.briefDescription?.slice(0, 80)}...`)
        .join("\n");
      return data;
    }
    throw new Error("No results");
  } catch {
    const localProfile = toLocalProfile(profile);
    const matched = matchSchemes(localProfile, schemes as Scheme[]);
    if (matched.length > 0) {
      let data = `${matched.length} schemes matched. Top:\n`;
      data += matched
        .slice(0, 5)
        .map((m, i) => `${i + 1}. ${m.scheme.name} — ${m.scheme.maxBenefit} | ${m.eligibilityScore}%`)
        .join("\n");
      return data;
    }
    return "No matching schemes found.";
  }
}

function stripTags(text: string): string {
  return text
    .replace(/\[SCHEME_CARD:\s*\{[^}]+\}\]/g, "")
    .replace(/\[READY_TO_APPLY:[\s\S]*?\}\s*\]/g, "")
    .replace(/\[PROFILE_COMPLETE:[^\]]+\]/g, "")
    .replace(/\[FAMILY_MEMBER:\s*\{[^}]+\}\]/g, "")
    .replace(/\[FAMILY_COMPLETE:\s*\{[^}]+\}\]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/* ── Demo SMS Endpoint ───────────────────────────── */

const DEMO_PHONE = "demo-session";

export async function POST(req: NextRequest) {
  try {
    const { message, language = "hi", action } = await req.json();

    // Support clearing the session
    if (action === "clear") {
      clearSession(DEMO_PHONE);
      return NextResponse.json({ success: true });
    }

    if (!message?.trim()) {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    // Set language
    setLanguage(DEMO_PHONE, language);

    const session = getSession(DEMO_PHONE);

    // Add user message
    addMessage(DEMO_PHONE, "user", message);

    const langInstruction =
      language === "hi"
        ? "\n\nIMPORTANT: Respond in Hindi (Devanagari). Use simple Hindi. Keep responses SHORT — max 3 sentences, this is SMS."
        : "\n\nIMPORTANT: Respond in simple English. Keep responses SHORT — max 3 sentences, this is SMS.";

    const smsInstruction =
      "\n\nCRITICAL: This conversation is over SMS. Keep responses VERY SHORT (under 400 characters). No markdown formatting. No bullet points with special characters. Use plain text only. Number lists with digits.";

    const systemPrompt = WELFARE_AGENT_PROMPT + langInstruction + smsInstruction;

    const chatMessages = toChatMessages(
      session.messages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }))
    );

    let response = await chatWithLLM(chatMessages, systemPrompt);

    // Check for profile → scheme matching
    const profile = extractProfile(response);
    if (profile) {
      const schemeResults = await searchForProfile(profile, language);
      let schemeData = `\n\n[SYSTEM: Live search results from myScheme.gov.in:\n${schemeResults}`;
      schemeData += `\nPresent top 3 schemes BRIEFLY (name + benefit only, this is SMS). No SCHEME_CARD tags needed.]`;

      const followUpMessages = [
        ...chatMessages,
        { role: "assistant" as const, content: response },
        { role: "user" as const, content: schemeData },
      ];

      response = await chatWithLLM(followUpMessages, systemPrompt);
    }

    const cleanResponse = stripTags(response);

    // Store assistant response
    addMessage(DEMO_PHONE, "assistant", cleanResponse);

    return NextResponse.json({
      message: cleanResponse,
      messageCount: session.messages.length,
    });
  } catch (error) {
    console.error("SMS demo error:", error);
    return NextResponse.json(
      { error: "Failed to process message" },
      { status: 500 }
    );
  }
}
