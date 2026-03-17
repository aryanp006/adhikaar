/**
 * In-memory conversation store for SMS sessions.
 * Keys by phone number (or demo session ID).
 * Auto-cleans stale sessions after 1 hour.
 */

interface SmsSession {
  messages: { role: "user" | "assistant"; content: string }[];
  language: "hi" | "en";
  createdAt: number;
  lastActive: number;
}

const store = new Map<string, SmsSession>();

const MAX_AGE_MS = 60 * 60 * 1000; // 1 hour
const MAX_MESSAGES = 40; // keep last 40 messages to avoid LLM context overflow

function cleanup() {
  const now = Date.now();
  for (const [key, session] of store) {
    if (now - session.lastActive > MAX_AGE_MS) {
      store.delete(key);
    }
  }
}

// Run cleanup every 10 minutes
if (typeof setInterval !== "undefined") {
  setInterval(cleanup, 10 * 60 * 1000);
}

export function getSession(phoneNumber: string): SmsSession {
  let session = store.get(phoneNumber);
  if (!session) {
    session = {
      messages: [],
      language: "hi",
      createdAt: Date.now(),
      lastActive: Date.now(),
    };
    store.set(phoneNumber, session);
  }
  session.lastActive = Date.now();
  return session;
}

export function addMessage(
  phoneNumber: string,
  role: "user" | "assistant",
  content: string
) {
  const session = getSession(phoneNumber);
  session.messages.push({ role, content });

  // Trim to last MAX_MESSAGES to prevent context overflow
  if (session.messages.length > MAX_MESSAGES) {
    session.messages = session.messages.slice(-MAX_MESSAGES);
  }
}

export function setLanguage(phoneNumber: string, language: "hi" | "en") {
  const session = getSession(phoneNumber);
  session.language = language;
}

export function clearSession(phoneNumber: string) {
  store.delete(phoneNumber);
}
