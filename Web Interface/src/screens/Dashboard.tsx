import React, { useState, useEffect, useCallback } from "react";
import {
  Search, Brain, Bell, MapPin, Volume2, Key, Phone, Pill,
  Battery, Wifi, WifiOff, Menu, X, Clock, Activity, Heart,
  Zap, Camera, Home, User, Cpu, Settings, RefreshCw, AlertTriangle,
  MessageCircle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getStatus, getMemories, StatusResponse, EpisodicMemory } from "@/lib/api";
import { useSpeech } from "@/hooks/useSpeech";

// Helper: format When ISO string into "X min ago" / "X hr ago"
function timeAgo(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// Map object names to icons
function objIcon(name: string) {
  if (name.includes("pill") || name.includes("medicine")) return Pill;
  if (name.includes("phone") || name.includes("cell")) return Phone;
  if (name.includes("key")) return Key;
  return Brain;
}

const Dashboard = () => {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const { sayText } = useSpeech();

  // Live state
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [memories, setMemories] = useState<EpisodicMemory[]>([]);
  const [loading, setLoading] = useState(true);
  const [backendOnline, setBackendOnline] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const [statusData, memData] = await Promise.all([
        getStatus(),
        getMemories(),
      ]);
      setStatus(statusData);
      setMemories(memData.slice(0, 5)); // show latest 5
      setBackendOnline(true);
    } catch (e: any) {
      setBackendOnline(false);
      setError("Backend offline — showing demo data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 15000); // refresh every 15s
    return () => clearInterval(interval);
  }, [fetchData]);

  // Derived display values (fallback to demo if offline)
  const personName = "Patient";
  const location = status?.location ?? "Living Room";
  const activity = status?.activity ?? "Reading newspaper";
  const lastUpdate = "Just now";
  const battery = 85;
  const memoryCount = status?.memoryCount ?? 0;
  const knownFaces = status?.knownFaces ?? 0;

  const quickActions = [
    { icon: Search, label: "Find Object", route: "/find", bg: "bg-[#fff7db]" },
    { icon: Camera, label: "Detection", route: "/camera", bg: "bg-[#ffe9ef]" },
    { icon: Brain, label: "Add Memory", route: "/memory", bg: "bg-[#eafff5]" },
    { icon: MessageCircle, label: "Chat AI", route: "/chat", bg: "bg-[#ede9ff]" },
  ];

  return (
    <div className="min-h-screen bg-[#fbf7f2] text-[#4a3f35]">

      {/* Top Bar */}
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
              <h1 className="font-bold text-lg">Sahayak</h1>
              <p className="text-xs text-[#8a7d6b]">{currentTime.toLocaleTimeString()}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-sm">
            {/* Backend connectivity */}
            <div className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs ${backendOnline ? "bg-[#e9fbf2] text-[#2f7d5b]" : "bg-[#fff0f0] text-[#c45252]"}`}>
              {backendOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              {backendOnline ? "Live" : "Demo"}
            </div>
            <button
              onClick={fetchData}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-[#f1ede6] hover:bg-[#ffe9b3] transition"
              title="Refresh"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>
            <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-[#f1ede6]">
              <Battery size={14} /> {battery}%
            </div>
          </div>
        </div>
      </div>

      <main className="pt-20 max-w-5xl mx-auto px-4 pb-32">

        {/* Error Banner */}
        {error && (
          <div className="mb-4 flex items-center gap-2 bg-[#fff8e1] border border-[#ffe082] rounded-xl px-4 py-2 text-sm text-[#7a5a1a]">
            <AlertTriangle size={16} />
            {error}
          </div>
        )}

        {/* Hero Card */}
        <div className="rounded-3xl p-6 bg-gradient-to-r from-[#fff1c1] to-[#ffe4ec] border border-[#f3e1b5] shadow-sm">
          <h2 className="text-xl font-bold mb-1">
            {personName} is in the {location}
          </h2>
          <p className="text-sm text-[#7a6a58] mb-3">
            {activity} • {lastUpdate}
          </p>
          <div className="inline-flex items-center gap-2 bg-white/60 px-3 py-1 rounded-full text-sm">
            <MapPin size={14} />
            Home • Ground Floor
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-3 gap-4 mt-6">
          <div className="rounded-2xl p-4 bg-[#fff0f0] border">
            <Heart className="text-red-400 mb-1" />
            <p className="text-xl font-bold">72</p>
            <p className="text-xs">Heart Rate</p>
          </div>
          <div className="rounded-2xl p-4 bg-[#eef6ff] border">
            <Brain className="text-blue-400 mb-1" />
            <p className="text-xl font-bold">{memoryCount}</p>
            <p className="text-xs">Memories</p>
          </div>
          <div className="rounded-2xl p-4 bg-[#ecfff6] border">
            <Activity className="text-green-400 mb-1" />
            <p className="text-xl font-bold">{knownFaces}</p>
            <p className="text-xs">Known Faces</p>
          </div>
        </div>

        {/* Quick Actions */}
        <h3 className="mt-8 mb-3 font-semibold flex items-center gap-2">
          <Zap size={16} /> Quick Actions
        </h3>
        <div className="grid grid-cols-4 gap-4">
          {quickActions.map((action, i) => (
            <button
              key={i}
              onClick={() => navigate(action.route)}
              className={`rounded-2xl p-5 border shadow-sm hover:shadow transition ${action.bg}`}
            >
              <action.icon className="mb-3" />
              <p className="font-medium">{action.label}</p>
            </button>
          ))}
        </div>

        {/* Recent Activity */}
        <h3 className="mt-8 mb-3 font-semibold flex items-center gap-2">
          <Clock size={16} /> Recent Activity
        </h3>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse flex gap-3 bg-white rounded-xl p-3 border">
                <div className="w-10 h-10 rounded-full bg-[#f0e8dc]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 bg-[#f0e8dc] rounded w-3/4" />
                  <div className="h-2 bg-[#f0e8dc] rounded w-1/4" />
                </div>
              </div>
            ))}
          </div>
        ) : memories.length > 0 ? (
          <div className="space-y-3">
            {memories.map((mem, i) => {
              const IconComp = mem.What.length ? objIcon(mem.What[0]) : Brain;
              const desc = mem.What.length
                ? `Detected: ${mem.What.join(", ")}`
                : mem.Who !== "Unknown"
                ? `Person seen: ${mem.Who}`
                : "Memory logged";

              const handleMemTap = () => {
                const spoken = mem.What.length
                  ? `${mem.What.join(" and ")} was seen in ${mem.Where}, ${timeAgo(mem.When)}.`
                  : `${mem.Who !== "Unknown" ? mem.Who : "Someone"} was seen in ${mem.Where}, ${timeAgo(mem.When)}.`;
                sayText(spoken);
              };

              return (
                <button
                  key={i}
                  onClick={handleMemTap}
                  className="w-full flex items-center gap-3 bg-white rounded-xl p-3 border hover:bg-[#fff7db] transition text-left"
                >
                  <div className="w-10 h-10 rounded-full bg-[#f5efe6] flex items-center justify-center shrink-0">
                    <IconComp size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{desc}</p>
                    <p className="text-xs text-[#8a7d6b]">{timeAgo(mem.When)} • {mem.Where}</p>
                  </div>
                  <Volume2 size={14} className="text-[#c0a880] shrink-0" />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {[
              { time: "demo", event: "Medicine reminder completed", icon: Pill },
              { time: "demo", event: "Keys found at Dining Table", icon: Key },
              { time: "demo", event: "Rahul called", icon: Phone },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3 bg-white rounded-xl p-3 border opacity-60">
                <div className="w-10 h-10 rounded-full bg-[#f5efe6] flex items-center justify-center">
                  <item.icon size={18} />
                </div>
                <div>
                  <p className="font-medium">{item.event}</p>
                  <p className="text-xs text-[#8a7d6b]">Demo data</p>
                </div>
              </div>
            ))}
          </div>
        )}

      </main>

      {/* Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 bg-[#fff6e8] border-t border-[#eadfce]">
        <div className="max-w-5xl mx-auto px-6 py-2 flex justify-between">
          <button onClick={() => navigate("/")} className="flex flex-col items-center text-[#3b3126] font-semibold">
            <Home size={20} />
            <span className="text-xs">Home</span>
          </button>
          <button onClick={() => navigate("/faces")} className="flex flex-col items-center text-[#6b5e4e]">
            <User size={20} />
            <span className="text-xs">Faces</span>
          </button>
          <button onClick={() => navigate("/chat")} className="flex flex-col items-center text-[#6b5e4e]">
            <MessageCircle size={20} />
            <span className="text-xs">Chat</span>
          </button>
          <button onClick={() => navigate("/hud")} className="flex flex-col items-center text-[#6b5e4e]">
            <Cpu size={20} />
            <span className="text-xs">Neural</span>
          </button>
          <button onClick={() => navigate("/timeline")} className="flex flex-col items-center text-[#6b5e4e]">
            <Settings size={20} />
            <span className="text-xs">More</span>
          </button>
        </div>
      </div>

      {/* Floating Mic Button */}
      <button className="fixed bottom-20 right-6 w-14 h-14 rounded-full bg-[#ffb7b7] flex items-center justify-center shadow-lg">
        <Volume2 />
      </button>

    </div>
  );
};

export default Dashboard;
