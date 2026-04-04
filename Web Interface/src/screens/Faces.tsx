import React, { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Menu, X, Battery, Wifi, WifiOff, Home, User, Cpu, Settings,
  RefreshCw, Trash2, AlertTriangle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { SahayakCard } from "@/components/sahayak/Card";
import { SahayakButton } from "@/components/sahayak/Button";
import { FAB } from "@/components/sahayak/FAB";
import { Modal } from "@/components/sahayak/Modal";
import { Icon } from "@/components/sahayak/Icon";
import { useToast, Toast } from "@/components/sahayak/Toast";
import { useSpeech } from "@/hooks/useSpeech";
import { mockPeople } from "@/data/mockData";
import { getFaces, addFace, deleteFace, captureFrameAsBase64, FacePerson } from "@/lib/api";

const relationships = ["Family", "Son", "Daughter", "Spouse", "Friend", "Caretaker", "Doctor", "Other"];

const Faces: React.FC = () => {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  const [faces, setFaces] = useState<FacePerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [backendOnline, setBackendOnline] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedFace, setSelectedFace] = useState<FacePerson | null>(null);
  const [newPerson, setNewPerson] = useState({ name: "", relationship: "Family", context: "" });
  const [isTraining, setIsTraining] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const { showToast, toast, hideToast } = useToast();
  const { sayText } = useSpeech();

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchFaces = useCallback(async () => {
    try {
      const data = await getFaces();
      setFaces(data);
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchFaces(); }, [fetchFaces]);

  const handlePersonClick = (face: FacePerson) => {
    setSelectedFace(face);
    sayText(`This is ${face.name}, your ${face.relationship}.`);
  };

  const handleAddPerson = () => {
    setIsModalOpen(true);
    setIsCameraActive(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setIsCameraActive(false);
    setNewPerson({ name: "", relationship: "Family", context: "" });
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const handleTrainFace = async () => {
    if (!newPerson.name.trim()) {
      showToast("Please enter a name", "warning");
      return;
    }
    if (!videoRef.current) {
      showToast("Camera not active", "error");
      return;
    }

    setIsTraining(true);
    sayText("Capturing face. Please look at the camera.");

    try {
      const imageBase64 = captureFrameAsBase64(videoRef.current);
      await addFace(newPerson.name, newPerson.relationship, imageBase64);
      showToast(`${newPerson.name} trained successfully!`, "success");
      sayText(`Training complete. ${newPerson.name} has been added.`);
      handleCloseModal();
      fetchFaces(); // refresh list
    } catch (e: any) {
      // Fallback: simulate training when backend offline
      showToast(`Demo: ${newPerson.name} added (backend offline)`, "warning");
      sayText(`Training simulated. Connect device to save ${newPerson.name} permanently.`);
      handleCloseModal();
    } finally {
      setIsTraining(false);
    }
  };

  const handleDeleteFace = async (face: FacePerson, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Remove ${face.name} from known faces?`)) return;
    try {
      await deleteFace(face.filename);
      showToast(`${face.name} removed`, "success");
      fetchFaces();
    } catch {
      showToast("Failed to remove — backend offline", "error");
    }
  };

  useEffect(() => {
    const startCamera = async () => {
      if (isCameraActive && videoRef.current) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
          streamRef.current = stream;
          videoRef.current.srcObject = stream;
        } catch {
          showToast("Camera access denied", "error");
        }
      }
    };
    startCamera();
    return () => { if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop()); };
  }, [isCameraActive, showToast]);

  // Show real faces if backend online, else show demo people
  const displayFaces = backendOnline ? faces : [];
  const showMock = !backendOnline;

  return (
    <div className="min-h-screen bg-[#fbf7f2] text-[#4a3f35] pb-32">

      {/* Header */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-[#fff6e8] border-b border-[#eadfce]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <button onClick={() => setMenuOpen(!menuOpen)} className="w-10 h-10 rounded-xl bg-[#ffe9b3] flex items-center justify-center">
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div>
              <h1 className="font-bold text-lg">Known Faces</h1>
              <p className="text-xs text-[#8a7d6b]">{currentTime.toLocaleTimeString()}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <div className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs ${backendOnline ? "bg-[#e9fbf2] text-[#2f7d5b]" : "bg-[#fff0f0] text-[#c45252]"}`}>
              {backendOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              {backendOnline ? "Live" : "Demo"}
            </div>
            <button onClick={fetchFaces} className="w-8 h-8 flex items-center justify-center rounded-full bg-[#f1ede6] hover:bg-[#ffe9b3]">
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>
            <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-[#f1ede6]">
              <Battery size={14} /> 85%
            </div>
          </div>
        </div>
      </div>

      <main className="pt-20 px-4 max-w-2xl mx-auto">
        <div className="py-4">
          <h2 className="text-lg font-semibold mb-1">People You Know</h2>
          <p className="text-[#8a7d6b] text-sm">Tap a person to hear about them</p>
        </div>

        {/* Offline notice */}
        {showMock && (
          <div className="mb-4 flex items-center gap-2 bg-[#fff8e1] border border-[#ffe082] rounded-xl px-4 py-2 text-xs text-[#7a5a1a]">
            <AlertTriangle size={14} />
            Demo mode — connect Sahayak device to manage real known faces
          </div>
        )}

        {/* Live faces */}
        <div className="columns-2 gap-4 space-y-4">
          {loading ? (
            [1, 2, 3, 4].map((i) => (
              <div key={i} className="animate-pulse break-inside-avoid bg-white border rounded-2xl p-4">
                <div className="w-24 h-24 mx-auto rounded-full bg-[#f0e8dc] mb-3" />
                <div className="h-4 bg-[#f0e8dc] rounded w-3/4 mx-auto mb-2" />
                <div className="h-3 bg-[#f0e8dc] rounded w-1/2 mx-auto" />
              </div>
            ))
          ) : (

            (showMock ? mockPeople : displayFaces).map((person: any, index: number) => {
              const name = person.name || `${person.name}`;
              const relationship = person.relationship || "Family";

              return (
                <motion.div
                  key={person.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.07 }}
                  className="break-inside-avoid"
                >
                  <SahayakCard
                    variant="soft"
                    padding="md"
                    interactive
                    onClick={() => handlePersonClick(person)}
                    className={`bg-white border border-[#eadfce] relative ${selectedFace?.id === person.id ? "ring-2 ring-[#f2cfa5]" : ""}`}
                  >
                    {/* Delete button (only for live faces) */}
                    {backendOnline && (
                      <button
                        onClick={(e) => handleDeleteFace(person, e)}
                        className="absolute top-2 right-2 w-6 h-6 flex items-center justify-center rounded-full bg-[#fff0f0] text-red-400 hover:bg-red-100 transition"
                        title="Remove"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}

                    <div className="w-24 h-24 mx-auto mb-3 rounded-full bg-[#f5efe6] flex items-center justify-center">
                      <span className="text-3xl font-bold text-[#a26b3f]">{name.charAt(0)}</span>
                    </div>
                    <h3 className="text-xl font-bold text-center">{name}</h3>
                    <div className="flex justify-center mt-2">
                      <span className="px-3 py-1 text-xs rounded-full bg-[#fff1e3] border border-[#eadfce]">{relationship}</span>
                    </div>
                    {person.lastSeen && (
                      <p className="text-[#8a7d6b] text-sm text-center mt-3">Last seen: {person.lastSeen}</p>
                    )}
                  </SahayakCard>
                </motion.div>
              );
            })
          )}
        </div>

        {/* Empty state */}
        {!loading && !showMock && displayFaces.length === 0 && (
          <div className="text-center py-16 text-[#8a7d6b]">
            <p className="text-4xl mb-3">👤</p>
            <p className="font-medium">No known faces registered</p>
            <p className="text-sm">Tap + to add a person</p>
          </div>
        )}

        {/* Selected person info */}
        <AnimatePresence>
          {selectedFace && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="fixed bottom-28 left-4 right-4 mx-auto max-w-lg"
            >
              <SahayakCard variant="soft" padding="md" className="bg-white border border-[#eadfce]">
                <div className="flex items-start gap-3">
                  <Icon name="brain" size="lg" className="text-[#a26b3f]" />
                  <div className="flex-1">
                    <h4 className="font-semibold">About {selectedFace.name}</h4>
                    <p className="text-[#8a7d6b] text-sm mt-1">
                      {(selectedFace as any).context || `${selectedFace.name} is registered as ${selectedFace.relationship}.`}
                    </p>
                  </div>
                  <button onClick={() => setSelectedFace(null)}><Icon name="close" size="sm" /></button>
                </div>
              </SahayakCard>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* FAB */}
      <FAB icon="plus" variant="accent" onClick={handleAddPerson} label="Add new person" />

      {/* Modal */}
      <Modal isOpen={isModalOpen} onClose={handleCloseModal} title="Register New Person" size="lg">
        <div className="space-y-4">
          {/* Camera Preview */}
          <div className="relative w-48 h-48 mx-auto rounded-full overflow-hidden bg-[#f5efe6] border-4 border-[#f2cfa5]">
            <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
          </div>
          <p className="text-center text-xs text-[#8a7d6b]">Position face in the circle, then tap Train</p>

          <input
            placeholder="Full Name"
            value={newPerson.name}
            onChange={(e) => setNewPerson((p) => ({ ...p, name: e.target.value }))}
            className="w-full p-3 rounded-xl border border-[#eadfce] outline-none"
          />

          <select
            value={newPerson.relationship}
            onChange={(e) => setNewPerson((p) => ({ ...p, relationship: e.target.value }))}
            className="w-full p-3 rounded-xl border border-[#eadfce] outline-none"
          >
            {relationships.map((r) => <option key={r}>{r}</option>)}
          </select>

          <textarea
            rows={3}
            placeholder="About this person (optional context for voice announcements)..."
            value={newPerson.context}
            onChange={(e) => setNewPerson((p) => ({ ...p, context: e.target.value }))}
            className="w-full p-3 rounded-xl border border-[#eadfce] outline-none resize-none"
          />

          <SahayakButton variant="accent" fullWidth onClick={handleTrainFace} isLoading={isTraining}>
            {isTraining ? "Capturing & Training..." : "📸 Train Face Model"}
          </SahayakButton>
        </div>
      </Modal>

      {/* Bottom Navbar */}
      <div className="fixed bottom-0 left-0 right-0 bg-[#fff6e8] border-t border-[#eadfce]">
        <div className="max-w-5xl mx-auto px-6 py-2 flex justify-between">
          <button onClick={() => navigate("/")} className="flex flex-col items-center text-[#6b5e4e]"><Home size={20} /><span className="text-xs">Home</span></button>
          <button className="flex flex-col items-center text-[#3b3126] font-semibold"><User size={20} /><span className="text-xs">Faces</span></button>
          <button onClick={() => navigate("/hud")} className="flex flex-col items-center text-[#6b5e4e]"><Cpu size={20} /><span className="text-xs">Neural</span></button>
          <button onClick={() => navigate("/timeline")} className="flex flex-col items-center text-[#6b5e4e]"><Settings size={20} /><span className="text-xs">More</span></button>
        </div>
      </div>

      <Toast isVisible={toast.isVisible} message={toast.message} type={toast.type} onDismiss={hideToast} />
    </div>
  );
};

export default Faces;
