import React, { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Send, Mic, Brain, Home, User, Cpu, Settings,
  Wifi, WifiOff, Battery, Bot, RefreshCw, Trash2,
  MapPin, Clock, ChevronDown,
} from "lucide-react";
import { sendChat, ChatResponse, EpisodicMemory } from "@/lib/api";
import { useSpeech } from "@/hooks/useSpeech";

interface Message {
  id: string;
  role: "user" | "bot";
  text: string;
  data?: EpisodicMemory;
  ts: Date;
}

const SUGGESTIONS = [
  "Where are my glasses?",
  "Who was here today?",
  "Did I take medicine?",
  "What did I do today?",
  "Who do you know?",
  "How many memories?",
];

function timeAgo(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  return hrs < 24 ? `${hrs} hr ago` : `${Math.floor(hrs / 24)}d ago`;
}

export default function Chatbot() {
  const navigate = useNavigate();
  const { sayText } = useSpeech();
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "bot",
      text: "Namaste! 🙏 I'm Sahayak, your memory assistant. Ask me anything — 'Where are my keys?', 'Who was here?', or 'What did I do today?'",
      ts: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [backendOnline, setBackendOnline] = useState(true);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Auto-scroll to bottom on new message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const addBotMessage = (text: string, data?: EpisodicMemory) => {
    setMessages((prev) => [
      ...prev,
      { id: Date.now().toString(), role: "bot", text, data, ts: new Date() },
    ]);
    sayText(text);
  };

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || loading) return;
      const userMsg: Message = {
        id: Date.now().toString(),
        role: "user",
        text: text.trim(),
        ts: new Date(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      setLoading(true);
      setShowSuggestions(false);

      try {
        const res: ChatResponse = await sendChat(text.trim());
        setBackendOnline(true);
        addBotMessage(res.reply, res.data);
      } catch {
        setBackendOnline(false);
        addBotMessage(
          "Sorry, I can't reach the Sahayak device right now. Make sure the backend server is running on port 5000."
        );
      } finally {
        setLoading(false);
      }
    },
    [loading]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: "welcome",
        role: "bot",
        text: "Chat cleared! How can I help you?",
        ts: new Date(),
      },
    ]);
    setShowSuggestions(true);
  };

  return (
    <div className="min-h-screen bg-[#fbf7f2] text-[#4a3f35] flex flex-col">

      {/* Header */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-[#fff6e8] border-b border-[#eadfce]">
        <div className="max-w-3xl mx-auto px-4 py-3 flex justify-between items-center">
          <div className="flex items-center gap-3">
            {/* Animated brain logo */}
            <motion.div
              animate={{ scale: [1, 1.08, 1] }}
              transition={{ duration: 2.5, repeat: Infinity }}
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#ffce85] to-[#ff9e7a] flex items-center justify-center shadow"
            >
              <Brain size={20} className="text-white" />
            </motion.div>
            <div>
              <h1 className="font-bold text-lg">Sahayak AI</h1>
              <p className="text-xs text-[#8a7d6b]">Memory Assistant • {currentTime.toLocaleTimeString()}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs ${backendOnline ? "bg-[#e9fbf2] text-[#2f7d5b]" : "bg-[#fff0f0] text-[#c45252]"}`}>
              {backendOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              {backendOnline ? "Live" : "Offline"}
            </span>
            <button
              onClick={clearChat}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-[#f1ede6] hover:bg-[#ffe9b3] transition"
              title="Clear chat"
            >
              <Trash2 size={14} />
            </button>
            <span className="flex items-center gap-1 px-3 py-1 rounded-full bg-[#f1ede6] text-sm">
              <Battery size={14} /> 85%
            </span>
          </div>
        </div>
      </div>

      {/* Chat window */}
      <main className="flex-1 pt-[72px] pb-[80px] overflow-y-auto max-w-3xl w-full mx-auto px-4 py-4 space-y-4">

        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} gap-3`}
            >
              {/* Bot avatar */}
              {msg.role === "bot" && (
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#ffce85] to-[#ff9e7a] flex items-center justify-center shrink-0 shadow mt-1">
                  <Bot size={18} className="text-white" />
                </div>
              )}

              <div className={`max-w-[78%] space-y-2`}>
                {/* Bubble */}
                <div
                  className={`px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === "user"
                      ? "bg-[#f2cfa5] text-[#4a3f35] rounded-tr-sm"
                      : "bg-white border border-[#eadfce] rounded-tl-sm shadow-sm"
                  }`}
                >
                  {msg.text}
                </div>

                {/* Memory detail card — shown when bot includes data */}
                {msg.data && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="bg-[#fffbf0] border border-[#f2cfa5] rounded-xl p-3 text-xs space-y-1 ml-1"
                  >
                    <p className="font-semibold text-[#7a5a2a] flex items-center gap-1">
                      <Brain size={12} /> Memory Details
                    </p>
                    {msg.data.What.length > 0 && (
                      <p>📦 Objects: {msg.data.What.join(", ")}</p>
                    )}
                    <p className="flex items-center gap-1">
                      <MapPin size={10} /> {msg.data.Where}
                    </p>
                    <p className="flex items-center gap-1">
                      <Clock size={10} /> {timeAgo(msg.data.When)}
                    </p>
                    {msg.data.Who !== "Unknown" && (
                      <p>👤 {msg.data.Who} was present</p>
                    )}
                  </motion.div>
                )}

                <p className="text-[10px] text-[#b0a090] px-1">
                  {msg.ts.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>

              {/* User avatar */}
              {msg.role === "user" && (
                <div className="w-9 h-9 rounded-full bg-[#f5efe6] flex items-center justify-center shrink-0 shadow mt-1">
                  <User size={18} className="text-[#a26b3f]" />
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Loading indicator */}
        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#ffce85] to-[#ff9e7a] flex items-center justify-center shrink-0 shadow">
              <Bot size={18} className="text-white" />
            </div>
            <div className="bg-white border border-[#eadfce] rounded-2xl rounded-tl-sm px-5 py-3 flex gap-1.5 items-center">
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  animate={{ y: [0, -5, 0] }}
                  transition={{ duration: 0.6, delay: i * 0.15, repeat: Infinity }}
                  className="w-2 h-2 rounded-full bg-[#d4a96a]"
                />
              ))}
            </div>
          </motion.div>
        )}

        {/* Suggestions */}
        <AnimatePresence>
          {showSuggestions && !loading && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="pt-2 space-y-2"
            >
              <p className="text-xs text-[#8a7d6b] font-medium px-1 flex items-center gap-1">
                <ChevronDown size={12} /> Try asking
              </p>
              <div className="grid grid-cols-2 gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => sendMessage(s)}
                    className="text-left text-xs px-3 py-2 bg-white border border-[#eadfce] rounded-xl hover:bg-[#fff7db] hover:border-[#f2cfa5] transition text-[#6b5e4e]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div ref={bottomRef} />
      </main>

      {/* Input bar */}
      <div className="fixed bottom-[60px] left-0 right-0 bg-[#fff6e8] border-t border-[#eadfce]">
        <div className="max-w-3xl mx-auto px-4 py-3 flex gap-3 items-center">
          <div className="flex-1 flex items-center gap-2 bg-white border border-[#eadfce] rounded-2xl px-4 py-2.5 shadow-sm">
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 outline-none text-sm bg-transparent"
              placeholder="Ask me anything… 'Where are my keys?'"
              disabled={loading}
            />
            <button
              onClick={() => sayText("Voice input — please speak now")}
              className="text-[#8a7d6b] hover:text-[#a26b3f] transition"
            >
              <Mic size={18} />
            </button>
          </div>
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => sendMessage(input)}
            disabled={loading || !input.trim()}
            className={`w-11 h-11 rounded-xl flex items-center justify-center shadow transition ${
              input.trim() && !loading
                ? "bg-gradient-to-br from-[#ffce85] to-[#ff9e7a] text-white"
                : "bg-[#f1ede6] text-[#b0a090]"
            }`}
          >
            {loading ? <RefreshCw size={18} className="animate-spin" /> : <Send size={18} />}
          </motion.button>
        </div>
      </div>

      {/* Bottom Nav */}
      <div className="fixed bottom-0 left-0 right-0 bg-[#fff6e8] border-t border-[#eadfce]">
        <div className="max-w-5xl mx-auto px-6 py-2 flex justify-between">
          <button onClick={() => navigate("/")} className="flex flex-col items-center text-[#6b5e4e]"><Home size={20} /><span className="text-xs">Home</span></button>
          <button onClick={() => navigate("/faces")} className="flex flex-col items-center text-[#6b5e4e]"><User size={20} /><span className="text-xs">Faces</span></button>
          <button className="flex flex-col items-center text-[#3b3126] font-semibold"><Brain size={20} /><span className="text-xs">Chat</span></button>
          <button onClick={() => navigate("/hud")} className="flex flex-col items-center text-[#6b5e4e]"><Cpu size={20} /><span className="text-xs">Neural</span></button>
          <button onClick={() => navigate("/timeline")} className="flex flex-col items-center text-[#6b5e4e]"><Settings size={20} /><span className="text-xs">More</span></button>
        </div>
      </div>

    </div>
  );
}
