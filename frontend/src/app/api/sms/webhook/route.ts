import { NextRequest, NextResponse } from "next/server";
import { chatWithLLM, toChatMessages } from "@/lib/llm";
import { WELFARE_AGENT_PROMPT } from "@/lib/prompts";
import { getSession, addMessage } from "@/lib/sms-store";
import { searchSchemes, type UserProfile } from "@/lib/myscheme";
import schemes from "@/data/schemes.json";
import { matchSchemes } from "@/lib/schemes";
import type { CitizenProfile, Scheme } from "@/lib/types";

/* ── Helpers (shared with /api/chat) ──────────────── */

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
    General: "general",
    OBC: "obc",
    SC: "sc",
    ST: "st",
  };
  return {
    gender:
      profile.gender === "Male"
        ? "male"
        : profile.gender === "Female"
          ? "female"
          : "other",
    age: profile.age,
    state: profile.state,
    category: casteMap[profile.caste || "General"] || "general",
    bplCard: profile.isBpl,
    hasDisability: profile.disability,
  };
}

async function searchForProfile(
  profile: UserProfile,
  language: string
): Promise<string> {
  try {
    const result = await searchSchemes(profile, { lang: language, size: 10 });
    if (result.total > 0) {
      let data = `${result.total} schemes found. Top matches:\n`;
      data += result.schemes
        .slice(0, 5)
        .map(
          (s, i) =>
            `${i + 1}. ${s.schemeName} — ${s.briefDescription?.slice(0, 80)}...`
        )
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
        .map(
          (m, i) =>
            `${i + 1}. ${m.scheme.name} — ${m.scheme.maxBenefit} | ${m.eligibilityScore}%`
        )
        .join("\n");
      return data;
    }
    return "No matching schemes found.";
  }
}

/**
 * Strip all agent tags from response (SMS is plain text)
 */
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

/**
 * Truncate for SMS (keep under 450 chars for readability)
 */
function truncateForSms(text: string, maxLen = 450): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 3) + "...";
}

/**
 * Build TwiML XML response
 */
function twiml(message: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>${escapeXml(message)}</Message>
</Response>`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/* ── SMS Agent Pipeline ──────────────────────────── */

async function processMessage(phone: string, body: string) {
  const session = getSession(phone);

  // Detect language from first message
  const hindiRegex = /[\u0900-\u097F]/;
  if (session.messages.length === 0) {
    session.language = hindiRegex.test(body) ? "hi" : "en";
  }

  // Add user message
  addMessage(phone, "user", body);

  const langInstruction =
    session.language === "hi"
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

  // Get LLM response
  let response = await chatWithLLM(chatMessages, systemPrompt);

  // Check for profile completion → search schemes
  const profile = extractProfile(response);
  if (profile) {
    const schemeResults = await searchForProfile(profile, session.language);
    let schemeData = `\n\n[SYSTEM: Live search results from myScheme.gov.in:\n${schemeResults}`;
    schemeData += `\nPresent top 3 schemes BRIEFLY (name + benefit only, this is SMS). No SCHEME_CARD tags needed.]`;

    const followUpMessages = [
      ...chatMessages,
      { role: "assistant" as const, content: response },
      { role: "user" as const, content: schemeData },
    ];

    response = await chatWithLLM(followUpMessages, systemPrompt);
  }

  // Clean up response for SMS
  const cleanResponse = truncateForSms(stripTags(response));

  // Store assistant response
  addMessage(phone, "assistant", cleanResponse);

  return cleanResponse;
}

/* ── Twilio Webhook Endpoint ─────────────────────── */

export async function POST(req: NextRequest) {
  try {
    // Twilio sends form-urlencoded data
    const contentType = req.headers.get("content-type") || "";
    let body: string;
    let from: string;

    if (contentType.includes("application/x-www-form-urlencoded")) {
      const formData = await req.formData();
      body = (formData.get("Body") as string) || "";
      from = (formData.get("From") as string) || "unknown";
    } else {
      // Also support JSON for testing
      const json = await req.json();
      body = json.Body || json.body || json.message || "";
      from = json.From || json.from || json.phone || "unknown";
    }

    if (!body.trim()) {
      return new NextResponse(
        twiml("Please send a message to get started with Adhikaar!"),
        { headers: { "Content-Type": "text/xml" } }
      );
    }

    const reply = await processMessage(from, body);

    return new NextResponse(twiml(reply), {
      headers: { "Content-Type": "text/xml" },
    });
  } catch (error) {
    console.error("SMS webhook error:", error);
    return new NextResponse(
      twiml("Sorry, something went wrong. Please try again."),
      { headers: { "Content-Type": "text/xml" } }
    );
  }
}

// Twilio sends GET for webhook validation
export async function GET() {
  return NextResponse.json({ status: "ok", service: "Adhikaar SMS Webhook" });
}
