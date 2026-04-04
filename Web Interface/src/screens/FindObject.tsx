import { useState, useEffect } from "react";
import {
  Search, Camera, Clock, MapPin, Box, Shirt, Key, Smartphone,
  Menu, X, Battery, Wifi, WifiOff, Home, User, Cpu, Settings,
  ArrowLeft, Mic, AlertTriangle, CheckCircle, Loader2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { queryMemory, EpisodicMemory } from "@/lib/api";
import { useSpeech } from "@/hooks/useSpeech";

const categories = [
  { name: "Keys", icon: Key, query: "key" },
  { name: "Phone", icon: Smartphone, query: "cell phone" },
  { name: "Clothes", icon: Shirt, query: "clothes" },
  { name: "Boxes", icon: Box, query: "box" },
];

function timeAgo(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  return hrs < 24 ? `${hrs} hr ago` : `${Math.floor(hrs / 24)}d ago`;
}

export default function FindObject() {
  const navigate = useNavigate();
  const { sayText } = useSpeech();

  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<{ status: string; response: string; data?: EpisodicMemory } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [backendOnline, setBackendOnline] = useState(true);

  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const handleSearch = async (objectName: string) => {
    if (!objectName.trim()) return;
    setSearching(true);
    setResult(null);
    setError(null);
    try {
      const res = await queryMemory(objectName.trim().toLowerCase());
      setResult(res);
      setBackendOnline(true);
      sayText(res.response);
    } catch (e: any) {
      setBackendOnline(false);
      setError("Backend offline. Cannot search memories.");
      sayText("Cannot connect to Sahayak device.");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fbf7f2] text-[#4a3f35] pb-32">

      {/* Header */}
      <div className="fixed top-0 left-0 right-0 bg-[#fff6e8] border-b border-[#eadfce] z-50">
        <div className="max-w-5xl mx-auto px-4 py-3 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <button onClick={() => navigate(-1)} className="w-10 h-10 bg-[#ffe9b3] rounded-xl flex justify-center items-center">
              <ArrowLeft size={18} />
            </button>
            <button onClick={() => setMenuOpen(!menuOpen)} className="w-10 h-10 bg-[#ffe9b3] rounded-xl flex justify-center items-center">
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div>
              <h1 className="font-bold text-lg">Find Object</h1>
              <p className="text-xs text-[#8a7d6b]">{currentTime.toLocaleTimeString()}</p>
            </div>
          </div>
          <div className="flex gap-2 text-sm">
            <span className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs ${backendOnline ? "bg-[#e9fbf2] text-[#2f7d5b]" : "bg-[#fff0f0] text-[#c45252]"}`}>
              {backendOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              {backendOnline ? "Live" : "Demo"}
            </span>
            <span className="flex items-center gap-1 bg-[#f1ede6] px-3 py-1 rounded-full">
              <Battery size={14} /> 85%
            </span>
          </div>
        </div>
      </div>

      <main className="pt-20 max-w-4xl mx-auto px-4 space-y-6">

        {/* Search Bar */}
        <form
          onSubmit={(e) => { e.preventDefault(); handleSearch(query); }}
          className="bg-white p-4 rounded-2xl border flex gap-3 items-center shadow-sm"
        >
          <Search className="text-[#8a7d6b]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 outline-none text-lg"
            placeholder="Where are my glasses?"
          />
          {searching
            ? <Loader2 className="animate-spin text-[#a26b3f]" size={20} />
            : (
              <button type="submit" className="px-4 py-2 bg-[#f2cfa5] rounded-xl text-sm font-medium">
                Search
              </button>
            )
          }
        </form>

        {/* Result Card */}
        {result && (
          <div className={`rounded-2xl p-5 border ${result.status === "found" ? "bg-[#eafff5] border-[#a0d4b5]" : "bg-[#fff8f0] border-[#f2cfa5]"}`}>
            <div className="flex items-start gap-3">
              {result.status === "found"
                ? <CheckCircle className="text-[#2f7d5b] shrink-0 mt-1" size={20} />
                : <AlertTriangle className="text-[#a26b3f] shrink-0 mt-1" size={20} />
              }
              <div>
                <p className="font-semibold text-lg">{result.response}</p>
                {result.data && (
                  <div className="mt-2 text-sm text-[#7a6a58] space-y-1">
                    <div className="flex items-center gap-1"><MapPin size={14} /> {result.data.Where}</div>
                    <div className="flex items-center gap-1"><Clock size={14} /> {timeAgo(result.data.When)}</div>
                    {result.data.Who !== "Unknown" && (
                      <div className="flex items-center gap-1"><User size={14} /> {result.data.Who} was present</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-[#fff8f0] border border-[#f2cfa5] rounded-2xl p-4 flex items-center gap-3 text-sm text-[#8a5a2a]">
            <AlertTriangle size={18} />
            {error}
          </div>
        )}

        {/* Camera Scan Card */}
        <div className="bg-gradient-to-r from-[#fff1c1] to-[#ffe4ec] border rounded-2xl p-6 flex justify-between items-center">
          <div>
            <h2 className="font-bold">Scan with Camera</h2>
            <p className="text-sm text-[#7a6a58]">AI detects objects in real time</p>
          </div>
          <button onClick={() => navigate("/camera")} className="bg-white p-3 rounded-xl border shadow-sm hover:shadow">
            <Camera />
          </button>
        </div>

        {/* Categories */}
        <div>
          <h2 className="font-semibold mb-3">Quick Search</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {categories.map((c) => (
              <button
                key={c.name}
                onClick={() => { setQuery(c.query); handleSearch(c.query); }}
                className="bg-white p-4 rounded-2xl border text-center hover:shadow transition hover:bg-[#fff7db]"
              >
                <c.icon className="mx-auto mb-2" />
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {/* Voice Search */}
        <div className="bg-gradient-to-r from-[#ece4ff] to-[#e4ecff] border rounded-2xl p-6 flex justify-between items-center">
          <div>
            <h2 className="font-bold">Voice Search</h2>
            <p className="text-sm text-[#7a6a58]">Say: "Find my glasses"</p>
          </div>
          <button
            className="bg-white p-3 rounded-xl border shadow-sm"
            onClick={() => sayText("Please speak the name of the object you want to find.")}
          >
            <Mic />
          </button>
        </div>

      </main>

      <BottomNav navigate={navigate} />
    </div>
  );
}

function BottomNav({ navigate }: any) {
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-[#fff6e8] border-t border-[#eadfce]">
      <div className="max-w-5xl mx-auto px-6 py-2 flex justify-between">
        <Nav icon={Home} label="Home" onClick={() => navigate("/")} />
        <Nav icon={User} label="Faces" onClick={() => navigate("/faces")} />
        <Nav icon={Cpu} label="Neural" onClick={() => navigate("/hud")} />
        <Nav icon={Settings} label="More" onClick={() => navigate("/timeline")} />
      </div>
    </div>
  );
}

function Nav({ icon: IconComp, label, onClick }: any) {
  return (
    <button onClick={onClick} className="flex flex-col items-center text-[#6b5e4e]">
      <IconComp size={20} />
      <span className="text-xs">{label}</span>
    </button>
  );
}
