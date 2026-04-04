import { useState, useEffect } from "react";
import {
  Mic, Save, Tag, Calendar, User, FileText, Brain,
  Menu, X, Battery, Wifi, WifiOff, Home, Cpu, Settings,
  ArrowLeft, CheckCircle, Loader2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { API_BASE } from "@/lib/api";
import { useSpeech } from "@/hooks/useSpeech";

const categories = ["Personal", "Medical", "Family", "Important", "Daily"];

export default function AddMemory() {
  const navigate = useNavigate();
  const { sayText } = useSpeech();

  const [menuOpen, setMenuOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [backendOnline, setBackendOnline] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Personal");
  const [tags, setTags] = useState("");
  const [person, setPerson] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Check backend status
  useEffect(() => {
    fetch(`${API_BASE}/`)
      .then(() => setBackendOnline(true))
      .catch(() => setBackendOnline(false));
  }, []);

  const handleSave = async () => {
    if (!title || !description) {
      alert("Please enter title and description");
      return;
    }

    setSaving(true);
    try {
      // Build a structured memory payload compatible with the backend's episodic memory format
      const payload = {
        patient_id: "P001",
        event_type: category.toLowerCase(),
        // The backend expects image+detection; for manual memories we post directly to a special endpoint
        // We store the memory directly in the JSON format
        memory: {
          Who: person || "Unknown",
          What: [title, ...tags.split(",").map(t => t.trim()).filter(Boolean)],
          When: new Date(`${date}T${new Date().toTimeString().slice(0,5)}`).toISOString(),
          Where: "Manual Entry",
          EventType: category,
          Evidence: "manual",
        }
      };

      // Try to post to backend (extend server if needed)
      const res = await fetch(`${API_BASE}/memory/add`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setBackendOnline(true);
        setSaved(true);
        sayText(`Memory saved: ${title}`);
        setTimeout(() => navigate("/timeline"), 1200);
      } else {
        throw new Error("Backend error");
      }
    } catch {
      // Fallback: save locally and notify
      setBackendOnline(false);
      const localMemories = JSON.parse(localStorage.getItem("sahayak_memories") || "[]");
      localMemories.push({
        Who: person || "Unknown",
        What: [title, ...tags.split(",").map((t: string) => t.trim()).filter(Boolean)],
        When: new Date().toISOString(),
        Where: "Manual Entry",
        EventType: category,
        Evidence: "local",
        Note: description,
      });
      localStorage.setItem("sahayak_memories", JSON.stringify(localMemories));
      setSaved(true);
      sayText(`Memory saved locally: ${title}. Connect device to sync.`);
      setTimeout(() => navigate("/timeline"), 1200);
    } finally {
      setSaving(false);
    }
  };

  // Voice record placeholder
  const handleVoiceRecord = () => {
    sayText("Voice recording is not yet available in this version. Please type your memory.");
  };

  return (
    <div className="min-h-screen bg-[#fbf7f2] text-[#4a3f35] pb-32">

      {/* Header */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-[#fff6e8] border-b border-[#eadfce]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <button onClick={() => navigate(-1)} className="w-10 h-10 rounded-xl bg-[#ffe9b3] flex items-center justify-center">
              <ArrowLeft size={18} />
            </button>
            <button onClick={() => setMenuOpen(!menuOpen)} className="w-10 h-10 rounded-xl bg-[#ffe9b3] flex items-center justify-center">
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div>
              <h1 className="font-bold text-lg flex items-center gap-2"><Brain size={18} /> Add Memory</h1>
              <p className="text-xs text-[#8a7d6b]">{currentTime.toLocaleTimeString()}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs ${backendOnline ? "bg-[#e9fbf2] text-[#2f7d5b]" : "bg-[#fff0f0] text-[#c45252]"}`}>
              {backendOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              {backendOnline ? "Live" : "Local"}
            </span>
            <span className="flex items-center gap-1 px-3 py-1 rounded-full bg-[#f1ede6]">
              <Battery size={14} /> 85%
            </span>
          </div>
        </div>
      </div>

      {/* Main */}
      <main className="pt-20 max-w-4xl mx-auto px-4 py-6 space-y-5">

        {/* Title */}
        <div className="bg-white p-4 rounded-2xl border shadow-sm">
          <label className="flex items-center gap-2 text-sm font-medium mb-2">
            <FileText size={16} /> Memory Title *
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border rounded-xl p-3 outline-none focus:ring-2 focus:ring-[#f2cfa5]"
            placeholder="e.g. Took morning medicine"
          />
        </div>

        {/* Description */}
        <div className="bg-white p-4 rounded-2xl border shadow-sm">
          <label className="text-sm font-medium mb-2 block">Description *</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border rounded-xl p-3 min-h-[100px] outline-none focus:ring-2 focus:ring-[#f2cfa5] resize-none"
            placeholder="Describe this memory in detail..."
          />
        </div>

        {/* Voice Input */}
        <div className="bg-gradient-to-r from-[#fff1c1] to-[#ffe4ec] border rounded-2xl p-5 flex justify-between items-center">
          <div>
            <p className="font-semibold">Voice Input</p>
            <p className="text-sm text-[#7a6a58]">Record memory using voice</p>
          </div>
          <button onClick={handleVoiceRecord} className="bg-white p-3 rounded-xl border shadow-sm hover:shadow">
            <Mic />
          </button>
        </div>

        {/* Category */}
        <div className="bg-white p-4 rounded-2xl border shadow-sm">
          <label className="flex items-center gap-2 text-sm font-medium mb-3">
            <Tag size={16} /> Category
          </label>
          <div className="grid grid-cols-3 gap-3">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`p-2 rounded-xl border text-sm transition ${
                  category === cat ? "bg-[#f2cfa5] border-[#f2cfa5] font-semibold" : "hover:bg-[#fff7db]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Tags */}
        <div className="bg-white p-4 rounded-2xl border shadow-sm">
          <label className="text-sm font-medium mb-2 block">Tags (comma-separated)</label>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            className="w-full border rounded-xl p-3 outline-none"
            placeholder="medicine, morning, pills"
          />
        </div>

        {/* Person + Date */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white p-4 rounded-2xl border shadow-sm">
            <label className="flex items-center gap-2 text-sm font-medium mb-2">
              <User size={16} /> Person Involved
            </label>
            <input
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              className="w-full border rounded-xl p-3 outline-none"
              placeholder="Name (optional)"
            />
          </div>
          <div className="bg-white p-4 rounded-2xl border shadow-sm">
            <label className="flex items-center gap-2 text-sm font-medium mb-2">
              <Calendar size={16} /> Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full border rounded-xl p-3 outline-none"
            />
          </div>
        </div>

        {/* Save Button */}
        <button
          onClick={handleSave}
          disabled={saving || saved}
          className={`w-full py-4 rounded-2xl border flex items-center justify-center gap-2 transition font-semibold text-lg ${
            saved
              ? "bg-[#e9fbf2] text-[#2f7d5b] border-[#a0d4b5]"
              : "bg-[#f2cfa5] hover:bg-[#efc090] active:scale-98"
          }`}
        >
          {saving
            ? <><Loader2 className="animate-spin" size={20} /> Saving...</>
            : saved
            ? <><CheckCircle size={20} /> Memory Saved!</>
            : <><Save size={18} /> Save Memory</>
          }
        </button>

        {!backendOnline && (
          <p className="text-center text-xs text-[#8a7d6b]">
            ⚠ Backend offline — memory will be saved locally and synced when device connects
          </p>
        )}

      </main>

      {/* Bottom Navbar */}
      <BottomNav navigate={navigate} />
    </div>
  );
}

function BottomNav({ navigate }: any) {
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-[#fff6e8] border-t border-[#eadfce]">
      <div className="max-w-5xl mx-auto px-6 py-2 flex justify-between">
        <NavItem icon={Home} label="Home" onClick={() => navigate("/")} />
        <NavItem icon={User} label="Faces" onClick={() => navigate("/faces")} />
        <NavItem icon={Cpu} label="Neural" onClick={() => navigate("/hud")} />
        <NavItem icon={Settings} label="More" onClick={() => navigate("/timeline")} />
      </div>
    </div>
  );
}

function NavItem({ icon: IconComp, label, onClick }: any) {
  return (
    <button onClick={onClick} className="flex flex-col items-center text-[#6b5e4e]">
      <IconComp size={20} />
      <span className="text-xs">{label}</span>
    </button>
  );
}
