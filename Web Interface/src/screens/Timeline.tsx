import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSpeech } from "@/hooks/useSpeech";
import {
  Home, User, Cpu, Settings, Menu, X, Battery, Wifi, WifiOff,
  Clock, MapPin, RefreshCw, Trash2, AlertTriangle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getMemories, clearMemory, EpisodicMemory } from "@/lib/api";
import { mockMemories } from "@/data/mockData";

function timeAgo(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  return hrs < 24 ? `${hrs} hr ago` : `${Math.floor(hrs / 24)}d ago`;
}

const Timeline: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [memories, setMemories] = useState<EpisodicMemory[]>([]);
  const [loading, setLoading] = useState(true);
  const [backendOnline, setBackendOnline] = useState(false);
  const [clearing, setClearing] = useState(false);

  const { sayText } = useSpeech();
  const navigate = useNavigate();

  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const fetchMemories = useCallback(async () => {
    try {
      const data = await getMemories();
      setMemories(data);
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMemories();
    const i = setInterval(fetchMemories, 20000);
    return () => clearInterval(i);
  }, [fetchMemories]);

  const handleClearMemory = async () => {
    if (!confirm("Clear all stored memories? This cannot be undone.")) return;
    setClearing(true);
    try {
      await clearMemory();
      setMemories([]);
      sayText("All memories cleared");
    } catch {
      alert("Failed to clear memory — backend may be offline.");
    } finally {
      setClearing(false);
    }
  };

  const handleCardClick = (mem: EpisodicMemory) => {
    const desc = mem.What.length
      ? `${mem.What.join(" and ")} was last seen in ${mem.Where}.`
      : `${mem.Who !== "Unknown" ? mem.Who : "Someone"} was seen in ${mem.Where}.`;
    sayText(desc);
  };

  // Filter
  const filteredMemories = memories.filter((m) => {
    const q = searchQuery.toLowerCase();
    return (
      !q ||
      m.What.some((w) => w.toLowerCase().includes(q)) ||
      m.Who.toLowerCase().includes(q) ||
      m.Where.toLowerCase().includes(q)
    );
  });

  // Fallback to mock memories when offline
  const showMock = !backendOnline && memories.length === 0;

  return (
    <div className="min-h-screen bg-[#fbf7f2] text-[#4a3f35] pb-32">

      {/* Header */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-[#fff6e8] border-b border-[#eadfce]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="w-10 h-10 rounded-xl bg-[#ffe9b3] flex items-center justify-center"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div>
              <h1 className="font-bold text-lg">Memory Timeline</h1>
              <p className="text-xs text-[#8a7d6b]">{currentTime.toLocaleTimeString()}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <div className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs ${backendOnline ? "bg-[#e9fbf2] text-[#2f7d5b]" : "bg-[#fff0f0] text-[#c45252]"}`}>
              {backendOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              {backendOnline ? "Live" : "Demo"}
            </div>
            <button
              onClick={fetchMemories}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-[#f1ede6] hover:bg-[#ffe9b3] transition"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>
            <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-[#f1ede6]">
              <Battery size={14} /> 85%
            </div>
          </div>
        </div>
      </div>

      <main className="pt-20 px-4 max-w-2xl mx-auto">

        {/* Search */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="sticky top-20 z-30 py-4 bg-[#fbf7f2] flex gap-2"
        >
          <div className="flex-1 bg-white border rounded-2xl px-4 py-3 flex items-center gap-2 shadow-sm">
            <span className="text-[#8a7d6b]">🔍</span>
            <input
              className="flex-1 outline-none text-sm"
              placeholder="Search memories — keys, medicine, Rahul..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          {backendOnline && (
            <button
              onClick={handleClearMemory}
              disabled={clearing}
              className="px-3 py-2 bg-[#fff0f0] border border-[#f5c0c0] rounded-2xl text-red-400 hover:bg-red-50 transition text-sm flex items-center gap-1"
              title="Clear all memories"
            >
              <Trash2 size={16} />
            </button>
          )}
        </motion.div>

        {/* Offline notice */}
        {showMock && (
          <div className="mb-4 flex items-center gap-2 bg-[#fff8e1] border border-[#ffe082] rounded-xl px-4 py-2 text-xs text-[#7a5a1a]">
            <AlertTriangle size={14} />
            Showing demo data — connect Sahayak device to see real memories
          </div>
        )}

        {/* Stats row */}
        {backendOnline && (
          <div className="flex gap-3 mb-4">
            <div className="flex-1 bg-white border rounded-2xl p-3 text-center">
              <p className="text-2xl font-bold text-[#a26b3f]">{memories.length}</p>
              <p className="text-xs text-[#8a7d6b]">Total Memories</p>
            </div>
            <div className="flex-1 bg-white border rounded-2xl p-3 text-center">
              <p className="text-2xl font-bold text-[#2f7d5b]">{filteredMemories.length}</p>
              <p className="text-xs text-[#8a7d6b]">Filtered</p>
            </div>
          </div>
        )}

        {/* Cards */}
        <div className="relative">
          <div className="timeline-rail" aria-hidden="true" />
          <div className="ml-8 space-y-4 pb-4">
            <AnimatePresence mode="popLayout">
              {loading ? (
                [1, 2, 3].map((i) => (
                  <div key={i} className="animate-pulse bg-white border rounded-2xl p-4">
                    <div className="h-4 bg-[#f0e8dc] rounded w-2/3 mb-2" />
                    <div className="h-3 bg-[#f0e8dc] rounded w-1/3" />
                  </div>
                ))
              ) : (filteredMemories.length > 0 ? filteredMemories : showMock ? [] : []).map((mem, i) => (
                <motion.div
                  key={i}
                  layout
                  initial={{ opacity: 0, x: 50 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -50 }}
                >
                  <button
                    onClick={() => handleCardClick(mem)}
                    className="w-full text-left bg-white border border-[#eadfce] rounded-2xl p-4 hover:shadow-md transition relative"
                  >
                    <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full text-xs bg-[#fff1e3] border border-[#eadfce] text-[#7a5a3a] font-bold">
                      {mem.EventType}
                    </div>

                    <div className="flex gap-4 items-start">
                      <div className="w-12 h-12 rounded-xl bg-[#f5efe6] flex items-center justify-center shrink-0 text-xl">
                        {mem.What.length ? "📦" : mem.Who !== "Unknown" ? "👤" : "🧠"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-base truncate">
                          {mem.What.length ? mem.What.join(", ") : mem.Who !== "Unknown" ? mem.Who : "Memory Event"}
                        </p>
                        {mem.Who !== "Unknown" && mem.What.length > 0 && (
                          <p className="text-xs text-[#8a7d6b]">👤 {mem.Who}</p>
                        )}
                        <div className="flex items-center gap-3 mt-1 text-xs text-[#8a7d6b]">
                          <span className="flex items-center gap-1"><MapPin size={12} /> {mem.Where}</span>
                          <span className="flex items-center gap-1"><Clock size={12} /> {timeAgo(mem.When)}</span>
                        </div>
                      </div>
                    </div>
                  </button>
                </motion.div>
              ))}

              {/* Mock demo cards when offline */}
              {showMock && mockMemories.map((m) => (
                <motion.div key={m.id} initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }}>
                  <div className="w-full text-left bg-white border border-[#eadfce] rounded-2xl p-4 opacity-60">
                    <div className="flex gap-4 items-start">
                      <div className="w-12 h-12 rounded-xl bg-[#f5efe6] flex items-center justify-center shrink-0 text-xl">📦</div>
                      <div>
                        <p className="font-bold">{m.name} <span className="text-xs font-normal text-[#aaa]">(demo)</span></p>
                        <div className="flex items-center gap-3 mt-1 text-xs text-[#8a7d6b]">
                          <span className="flex items-center gap-1"><MapPin size={12} /> {m.location}</span>
                          <span className="flex items-center gap-1"><Clock size={12} /> {m.time}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}

              {!loading && filteredMemories.length === 0 && !showMock && (
                <div className="text-center py-16 text-[#8a7d6b]">
                  <p className="text-4xl mb-3">🧠</p>
                  <p className="font-medium">No memories found</p>
                  <p className="text-sm">{searchQuery ? "Try a different search term" : "Start scanning objects to build memory"}</p>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Bottom Navbar */}
      <div className="fixed bottom-0 left-0 right-0 bg-[#fff6e8] border-t border-[#eadfce]">
        <div className="max-w-5xl mx-auto px-6 py-2 flex justify-between">
          <button onClick={() => navigate("/")} className="flex flex-col items-center text-[#6b5e4e]"><Home size={20} /><span className="text-xs">Home</span></button>
          <button onClick={() => navigate("/faces")} className="flex flex-col items-center text-[#6b5e4e]"><User size={20} /><span className="text-xs">Faces</span></button>
          <button onClick={() => navigate("/hud")} className="flex flex-col items-center text-[#6b5e4e]"><Cpu size={20} /><span className="text-xs">Neural</span></button>
          <button className="flex flex-col items-center text-[#3b3126] font-semibold"><Settings size={20} /><span className="text-xs">More</span></button>
        </div>
      </div>
    </div>
  );
};

export default Timeline;
