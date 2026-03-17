"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  Loader2,
  Wifi,
  Battery,
  Signal,
  RotateCcw,
  ArrowLeft,
  Phone,
  Video,
  MoreVertical,
  Smile,
  Paperclip,
  Mic,
  CheckCheck,
  MessageSquare,
} from "lucide-react";
import Link from "next/link";

interface SmsMessage {
  id: string;
  text: string;
  sender: "user" | "agent";
  timestamp: Date;
}

/* ── Pre-scripted Demo Conversation (Rajesh Kumar) ── */

const DEMO_SCRIPT_HI: { trigger: RegExp; response: string }[] = [
  {
    trigger: /नमस्ते|hello|hi|हेलो|हाय|hey/i,
    response:
      "नमस्ते! 🙏 मैं अधिकार हूँ — आपका AI सरकारी योजना सहायक।\n\nक्या आप अपने लिए योजनाएं खोजना चाहते हैं? मुझे बताइए — आप कौन से राज्य से हैं और क्या करते हैं?",
  },
  {
    trigger: /किसान|farmer|खेती|UP|उत्तर प्रदेश/i,
    response:
      "बहुत अच्छा! आप UP से किसान हैं। कुछ और जानकारी चाहिए:\n\n1. आपकी उम्र कितनी है?\n2. आपकी श्रेणी क्या है? (सामान्य/OBC/SC/ST)\n3. क्या आपके पास BPL कार्ड है?",
  },
  {
    trigger: /35|३५|age|उम्र|obc|ओबीसी|bpl|बीपीएल|sc|st|general|सामान्य/i,
    response:
      "धन्यवाद राजेश जी! 🎉 myScheme.gov.in से आपके लिए 7 योजनाएं मिलीं!\n\nटॉप 5 योजनाएं:\n\n1. PM-KISAN — ₹6,000/वर्ष (95% मैच)\n2. PM आवास योजना — ₹1,20,000 मकान (87% मैच)\n3. आयुष्मान भारत — ₹5 लाख स्वास्थ्य बीमा (92% मैच)\n4. किसान क्रेडिट कार्ड — ₹3 लाख ऋण 4% ब्याज पर (88% मैच)\n5. PM फसल बीमा — फसल बीमा कवर (82% मैच)\n\nकिसी योजना के लिए आवेदन करना है? बताइए!",
  },
  {
    trigger: /pm.?kisan|पीएम.?किसान|किसान|1|पहल|apply|आवेदन|हाँ|yes|करना|भर/i,
    response:
      "PM-KISAN के लिए ये दस्तावेज़ चाहिए:\n\n1. ☐ आधार कार्ड\n2. ☐ खसरा/खतौनी (ज़मीन रिकॉर्ड)\n3. ☐ बैंक पासबुक (DBT के लिए)\n\nक्या ये दस्तावेज़ आपके पास हैं? मैं आपका फॉर्म भर सकता हूँ!",
  },
  {
    trigger: /हाँ|हां|yes|ready|तैयार|है|पास|available|दस्तावेज़|document/i,
    response:
      "मैं आपका PM-KISAN आवेदन भर रहा हूँ... ✍️\n\n✅ व्यक्तिगत विवरण — भरा गया\n✅ ज़मीन रिकॉर्ड — अटैच किया\n✅ बैंक विवरण — भरा गया\n✅ आवेदन सबमिट हो गया!\n\n🎉 बधाई हो! आपका रेफरेंस नंबर: PMKISAN-2026-847291\n\nआपके परिवार के लिए भी योजनाएं देखें?",
  },
  {
    trigger: /परिवार|family|wife|पत्नी|बच्चे|children|हाँ|yes/i,
    response:
      "आपके परिवार के लिए अतिरिक्त योजनाएं:\n\n👩 पत्नी (सुनीता, 32):\n- उज्ज्वला योजना — मुफ्त गैस कनेक्शन\n- लखपति दीदी — ₹1 लाख SHG सहायता\n\n👦 बेटा (राहुल, 16):\n- PM विद्यालक्ष्मी — शिक्षा ऋण\n- नेशनल स्कॉलरशिप — ₹50,000/वर्ष\n\n💰 कुल पारिवारिक लाभ: ₹2,47,000/वर्ष\n\nसभी के लिए आवेदन कर दूं?",
  },
];

const DEMO_SCRIPT_EN: { trigger: RegExp; response: string }[] = [
  {
    trigger: /hello|hi|hey|namaste/i,
    response:
      "Hello! 🙏 I'm Adhikaar — your AI government scheme assistant.\n\nWould you like to find schemes for yourself? Tell me — which state are you from and what do you do?",
  },
  {
    trigger: /farmer|UP|uttar pradesh|farming|agriculture/i,
    response:
      "Great! You're a farmer from UP. I need a few more details:\n\n1. What is your age?\n2. What is your category? (General/OBC/SC/ST)\n3. Do you have a BPL card?",
  },
  {
    trigger: /35|age|obc|bpl|sc|st|general|yes|no/i,
    response:
      "Thank you Rajesh! 🎉 Found 7 schemes for you on myScheme.gov.in!\n\nTop 5 schemes:\n\n1. PM-KISAN — ₹6,000/year (95% match)\n2. PM Awas Yojana — ₹1,20,000 housing (87% match)\n3. Ayushman Bharat — ₹5 lakh health insurance (92% match)\n4. Kisan Credit Card — ₹3 lakh loan at 4% (88% match)\n5. PM Fasal Bima — Crop insurance cover (82% match)\n\nWant to apply for any scheme? Just tell me!",
  },
  {
    trigger: /pm.?kisan|kisan|1|first|apply|yes/i,
    response:
      "For PM-KISAN, you need these documents:\n\n1. ☐ Aadhaar Card\n2. ☐ Khasra/Khatauni (Land record)\n3. ☐ Bank passbook (for DBT)\n\nDo you have these ready? I can fill the form for you!",
  },
  {
    trigger: /yes|ready|have|available|document|ok|sure/i,
    response:
      "Filling your PM-KISAN application... ✍️\n\n✅ Personal details — filled\n✅ Land records — attached\n✅ Bank details — filled\n✅ Application submitted!\n\n🎉 Congratulations! Your reference: PMKISAN-2026-847291\n\nWant to check schemes for your family too?",
  },
  {
    trigger: /family|wife|children|yes|sure/i,
    response:
      "Additional schemes for your family:\n\n👩 Wife (Sunita, 32):\n- Ujjwala Yojana — Free gas connection\n- Lakhpati Didi — ₹1 lakh SHG support\n\n👦 Son (Rahul, 16):\n- PM Vidyalakshmi — Education loan\n- National Scholarship — ₹50,000/year\n\n💰 Total family benefit: ₹2,47,000/year\n\nShall I apply for all of them?",
  },
];

const DEFAULT_RESPONSE_HI =
  "मैं समझ गया। कृपया मुझे बताइए — आप कौन से राज्य से हैं, आपकी उम्र क्या है, और आपका व्यवसाय क्या है? मैं आपके लिए सरकारी योजनाएं खोजूंगा।";

const DEFAULT_RESPONSE_EN =
  "I understand. Please tell me — which state are you from, your age, and your occupation. I'll find government schemes for you.";

export default function SmsPage() {
  const [messages, setMessages] = useState<SmsMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [language, setLanguage] = useState<"hi" | "en">("hi");
  const [demoStep, setDemoStep] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, isLoading]);

  const clearChat = async () => {
    // Try to clear API session too
    try {
      await fetch("/api/sms/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear" }),
      });
    } catch {
      // ignore
    }
    setMessages([]);
    setDemoStep(0);
  };

  /**
   * Get a demo response using the scripted flow.
   * Steps through the Rajesh Kumar demo sequentially,
   * and also matches by keyword as a fallback.
   */
  const getDemoResponse = useCallback(
    (userText: string): string => {
      const scripts = language === "hi" ? DEMO_SCRIPT_HI : DEMO_SCRIPT_EN;
      const defaultResp =
        language === "hi" ? DEFAULT_RESPONSE_HI : DEFAULT_RESPONSE_EN;

      // First try: use the current step in the scripted flow
      if (demoStep < scripts.length) {
        const step = scripts[demoStep];
        if (step.trigger.test(userText)) {
          setDemoStep((prev) => prev + 1);
          return step.response;
        }
      }

      // Second try: keyword match any step after current
      for (let i = demoStep; i < scripts.length; i++) {
        if (scripts[i].trigger.test(userText)) {
          setDemoStep(i + 1);
          return scripts[i].response;
        }
      }

      // Third try: match any step (for out-of-order messages)
      for (let i = 0; i < scripts.length; i++) {
        if (scripts[i].trigger.test(userText)) {
          setDemoStep(i + 1);
          return scripts[i].response;
        }
      }

      // Default: advance to next step anyway and show next response
      if (demoStep < scripts.length) {
        const resp = scripts[demoStep].response;
        setDemoStep((prev) => prev + 1);
        return resp;
      }

      return defaultResp;
    },
    [language, demoStep]
  );

  const sendMessage = async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMsg: SmsMessage = {
      id: Date.now().toString(),
      text: text.trim(),
      sender: "user",
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    // Simulate brief network delay for realism
    const delay = 600 + Math.random() * 800;

    try {
      // Try the real API first
      const res = await fetch("/api/sms/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text.trim(), language }),
      });

      const data = await res.json();
      if (data.error) throw new Error(data.error);

      // API worked!
      await new Promise((r) => setTimeout(r, 300));
      const agentMsg: SmsMessage = {
        id: (Date.now() + 1).toString(),
        text: data.message,
        sender: "agent",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, agentMsg]);
    } catch {
      // API failed — fall back to scripted demo
      await new Promise((r) => setTimeout(r, delay));
      const reply = getDemoResponse(text.trim());
      const agentMsg: SmsMessage = {
        id: (Date.now() + 1).toString(),
        text: reply,
        sender: "agent",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, agentMsg]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const quickReplies =
    language === "hi"
      ? [
          "नमस्ते",
          "मैं UP से किसान हूँ",
          "मेरी उम्र 35 है, OBC, BPL",
          "PM-KISAN के लिए आवेदन",
        ]
      : [
          "Hello",
          "I'm a farmer from UP",
          "Age 35, OBC, have BPL card",
          "Apply for PM-KISAN",
        ];

  // Dynamic quick replies that change based on conversation progress
  const getContextualReplies = () => {
    const scripts = language === "hi" ? DEMO_SCRIPT_HI : DEMO_SCRIPT_EN;
    if (demoStep === 0) return quickReplies.slice(0, 2);
    if (demoStep === 1)
      return language === "hi"
        ? ["मैं UP से किसान हूँ"]
        : ["I'm a farmer from UP"];
    if (demoStep === 2)
      return language === "hi"
        ? ["उम्र 35, OBC, BPL कार्ड है"]
        : ["Age 35, OBC, have BPL card"];
    if (demoStep === 3)
      return language === "hi"
        ? ["PM-KISAN के लिए आवेदन करें"]
        : ["Apply for PM-KISAN"];
    if (demoStep === 4)
      return language === "hi"
        ? ["हाँ, दस्तावेज़ तैयार हैं"]
        : ["Yes, documents are ready"];
    if (demoStep === 5)
      return language === "hi"
        ? ["परिवार के लिए भी देखें"]
        : ["Check for family too"];
    if (demoStep >= scripts.length) return [];
    return quickReplies.slice(0, 2);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-600/5 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-green-600/5 rounded-full blur-[120px]" />
      </div>

      {/* Header */}
      <div className="w-full max-w-lg mx-auto mb-6 relative z-10">
        <div className="flex items-center justify-between">
          <div>
            <Link
              href="/"
              className="text-muted-foreground/40 hover:text-muted-foreground/80 text-xs transition-colors flex items-center gap-1 mb-2"
            >
              <ArrowLeft className="w-3 h-3" /> Back to Home
            </Link>
            <h1 className="text-xl font-bold font-[family-name:var(--font-display)] text-foreground flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-green-400" />
              SMS Demo
            </h1>
            <p className="text-xs text-muted-foreground/50 mt-1">
              {language === "hi"
                ? "SMS पर अधिकार से बात करें — बिना इंटरनेट के भी काम करता है"
                : "Talk to Adhikaar via SMS — works even without internet"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* Language toggle */}
            <div className="flex rounded-lg border border-white/[0.08] overflow-hidden text-xs">
              <button
                onClick={() => setLanguage("hi")}
                className={`px-3 py-1.5 transition-all ${
                  language === "hi"
                    ? "bg-green-500/20 text-green-400 font-semibold"
                    : "text-muted-foreground/50 hover:text-muted-foreground/80"
                }`}
              >
                हिन्दी
              </button>
              <button
                onClick={() => setLanguage("en")}
                className={`px-3 py-1.5 transition-all ${
                  language === "en"
                    ? "bg-green-500/20 text-green-400 font-semibold"
                    : "text-muted-foreground/50 hover:text-muted-foreground/80"
                }`}
              >
                EN
              </button>
            </div>
            <button
              onClick={clearChat}
              className="p-2 rounded-lg text-muted-foreground/40 hover:text-muted-foreground/80 hover:bg-white/[0.04] transition-all"
              title="Clear chat"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Phone frame */}
      <div className="relative z-10 w-full max-w-[380px]">
        {/* Phone outer frame */}
        <div className="rounded-[2.5rem] border-[3px] border-white/[0.08] bg-black overflow-hidden shadow-2xl shadow-black/50">
          {/* Notch */}
          <div className="bg-black flex justify-center pt-2 pb-0">
            <div className="w-28 h-6 bg-black rounded-b-2xl relative z-20" />
          </div>

          {/* Status bar */}
          <div className="bg-[#075e54] px-5 pt-1 pb-0 flex items-center justify-between text-white/70 text-[10px]">
            <div className="flex items-center gap-1">
              <Signal className="w-3 h-3" />
              <span>Jio</span>
            </div>
            <span>12:30</span>
            <div className="flex items-center gap-1">
              <Wifi className="w-3 h-3" />
              <Battery className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* WhatsApp header */}
          <div className="bg-[#075e54] px-3 py-2.5 flex items-center gap-3">
            <ArrowLeft className="w-5 h-5 text-white/80" />
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center flex-shrink-0 text-sm font-bold text-white">
              अ
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-white text-sm font-semibold truncate">
                Adhikaar अधिकार
              </div>
              <div className="text-white/50 text-[11px]">
                {isLoading
                  ? language === "hi"
                    ? "टाइप कर रहा है..."
                    : "typing..."
                  : "online"}
              </div>
            </div>
            <div className="flex items-center gap-4 text-white/70">
              <Video className="w-5 h-5" />
              <Phone className="w-4 h-4" />
              <MoreVertical className="w-5 h-5" />
            </div>
          </div>

          {/* Chat area */}
          <div
            ref={scrollRef}
            className="h-[420px] overflow-y-auto px-3 py-3 space-y-1.5"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.02'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
              backgroundColor: "#0b141a",
            }}
          >
            {/* Welcome message */}
            {messages.length === 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-center justify-center h-full text-center px-4"
              >
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500/20 to-indigo-500/20 flex items-center justify-center mb-4 border border-purple-500/10">
                  <MessageSquare className="w-7 h-7 text-purple-400" />
                </div>
                <p className="text-white/40 text-sm mb-1">
                  {language === "hi"
                    ? "अधिकार को SMS भेजें"
                    : "Send an SMS to Adhikaar"}
                </p>
                <p className="text-white/25 text-xs mb-1">
                  {language === "hi"
                    ? "सरकारी योजनाओं की जानकारी पाएं"
                    : "Get info on government schemes"}
                </p>
                <p className="text-green-400/40 text-[10px] mt-1">
                  {language === "hi"
                    ? "💡 नीचे बटन दबाकर डेमो शुरू करें"
                    : "💡 Tap a button below to start the demo"}
                </p>

                {/* Quick replies */}
                <div className="flex flex-wrap gap-1.5 justify-center mt-4">
                  {quickReplies.slice(0, 2).map((qr, i) => (
                    <button
                      key={i}
                      onClick={() => sendMessage(qr)}
                      className="px-3 py-1.5 rounded-full border border-green-500/20 text-green-400/70 text-[11px] hover:bg-green-500/10 hover:text-green-400 transition-all"
                    >
                      {qr}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Messages */}
            <AnimatePresence initial={false}>
              {messages.map((msg) => {
                const isUser = msg.sender === "user";
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.2 }}
                    className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] px-3 py-1.5 rounded-lg relative ${
                        isUser
                          ? "bg-[#005c4b] text-white rounded-tr-none"
                          : "bg-[#1f2c34] text-white/90 rounded-tl-none"
                      }`}
                    >
                      {/* Message tail */}
                      <div
                        className={`absolute top-0 w-2 h-2 ${
                          isUser
                            ? "right-[-6px] border-l-[6px] border-l-[#005c4b] border-t-[6px] border-t-transparent border-b-[6px] border-b-transparent"
                            : "left-[-6px] border-r-[6px] border-r-[#1f2c34] border-t-[6px] border-t-transparent border-b-[6px] border-b-transparent"
                        }`}
                        style={{ width: 0, height: 0 }}
                      />
                      <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                        {msg.text}
                      </p>
                      <div
                        className={`flex items-center gap-1 justify-end mt-0.5 ${
                          isUser ? "text-white/30" : "text-white/20"
                        }`}
                      >
                        <span className="text-[10px]">
                          {formatTime(msg.timestamp)}
                        </span>
                        {isUser && (
                          <CheckCheck className="w-3.5 h-3.5 text-blue-400/60" />
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {/* Typing indicator */}
            {isLoading && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex justify-start"
              >
                <div className="bg-[#1f2c34] px-4 py-2.5 rounded-lg rounded-tl-none">
                  <div className="flex items-center gap-1">
                    {[0, 1, 2].map((i) => (
                      <motion.div
                        key={i}
                        className="w-1.5 h-1.5 rounded-full bg-white/40"
                        animate={{
                          y: [0, -4, 0],
                          opacity: [0.4, 1, 0.4],
                        }}
                        transition={{
                          duration: 0.6,
                          repeat: Infinity,
                          delay: i * 0.15,
                        }}
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* Contextual quick replies */}
            {messages.length > 0 && !isLoading && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="flex flex-wrap gap-1.5 pt-2"
              >
                {getContextualReplies().map((qr, i) => (
                  <button
                    key={`${demoStep}-${i}`}
                    onClick={() => sendMessage(qr)}
                    className="px-2.5 py-1 rounded-full border border-[#005c4b]/40 text-[#25d366]/70 text-[11px] hover:bg-[#005c4b]/20 hover:text-[#25d366] transition-all"
                  >
                    {qr}
                  </button>
                ))}
              </motion.div>
            )}
          </div>

          {/* Input bar */}
          <div className="bg-[#1f2c34] px-2 py-2 flex items-center gap-2">
            <div className="flex-1 flex items-center bg-[#2a3942] rounded-full px-3 py-1.5 gap-2">
              <Smile className="w-5 h-5 text-white/30 flex-shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  language === "hi"
                    ? "संदेश टाइप करें..."
                    : "Type a message..."
                }
                className="flex-1 bg-transparent text-white text-[14px] placeholder:text-white/25 outline-none min-w-0"
                disabled={isLoading}
              />
              <Paperclip className="w-5 h-5 text-white/30 flex-shrink-0 rotate-45" />
            </div>
            <button
              onClick={() => (input.trim() ? sendMessage(input) : null)}
              disabled={isLoading || !input.trim()}
              className="w-10 h-10 rounded-full bg-[#00a884] hover:bg-[#00c49a] flex items-center justify-center flex-shrink-0 transition-colors disabled:opacity-40"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 text-white animate-spin" />
              ) : input.trim() ? (
                <Send className="w-5 h-5 text-white ml-0.5" />
              ) : (
                <Mic className="w-5 h-5 text-white" />
              )}
            </button>
          </div>

          {/* Phone bottom indicator */}
          <div className="bg-black flex justify-center py-2">
            <div className="w-32 h-1 bg-white/20 rounded-full" />
          </div>
        </div>
      </div>

      {/* Twilio info banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="mt-6 max-w-lg w-full relative z-10"
      >
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center flex-shrink-0">
              <Phone className="w-4 h-4 text-green-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground mb-1">
                {language === "hi"
                  ? "असली SMS भी काम करता है!"
                  : "Real SMS works too!"}
              </p>
              <p className="text-xs text-muted-foreground/50 leading-relaxed">
                {language === "hi"
                  ? "Twilio से कनेक्ट करके कोई भी अपने फ़ोन से SMS भेजकर सरकारी योजनाओं की जानकारी पा सकता है — बिना इंटरनेट, बिना ऐप।"
                  : "Connected with Twilio, anyone can send an SMS from their phone to discover government schemes — no internet, no app needed."}
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
