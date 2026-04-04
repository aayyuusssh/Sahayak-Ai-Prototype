/**
 * Sahayak API Service
 * Connects the React frontend to the Flask backend (server.py)
 * Base URL points to the sahayak_cloud Flask server on port 5000
 */

export const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

export interface EpisodicMemory {
  Who: string;
  What: string[];
  When: string;
  Where: string;
  EventType: string;
  Evidence: string;
}

export interface StatusResponse {
  isOnline: boolean;
  location: string;
  activity: string;
  lastUpdate: string | null;
  memoryCount: number;
  knownFaces: number;
}

export interface QueryResponse {
  status: "found" | "not_found";
  response: string;
  data?: EpisodicMemory;
}

export interface UploadResponse {
  status: "success" | "error";
  detected_objects: string[];
  person: string;
  episode?: EpisodicMemory;
  error?: string;
}

export interface FacePerson {
  id: string;
  name: string;
  relationship: string;
  filename: string;
}

export interface AddFaceResponse {
  status: "success" | "error";
  message: string;
  filename?: string;
  error?: string;
}

// ─────────────────────────────────────────────
// Helper
// ─────────────────────────────────────────────

async function apiCall<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

// ─────────────────────────────────────────────
// API Functions
// ─────────────────────────────────────────────

/** GET /status — live device status */
export async function getStatus(): Promise<StatusResponse> {
  return apiCall<StatusResponse>("/status");
}

/** GET /memory — all stored episodic memories (newest first) */
export async function getMemories(): Promise<EpisodicMemory[]> {
  return apiCall<EpisodicMemory[]>("/memory");
}

/** POST /query — ask where an object/person was last seen */
export async function queryMemory(
  object?: string,
  person?: string
): Promise<QueryResponse> {
  return apiCall<QueryResponse>("/query", {
    method: "POST",
    body: JSON.stringify({ object, person }),
  });
}

/** POST /upload — send a base64 image for detection + memory storage */
export async function uploadImage(
  imageBase64: string,
  patientId = "P001",
  eventType = "manual"
): Promise<UploadResponse> {
  return apiCall<UploadResponse>("/upload", {
    method: "POST",
    body: JSON.stringify({
      image: imageBase64,
      patient_id: patientId,
      event_type: eventType,
    }),
  });
}

/** GET /faces — list registered faces */
export async function getFaces(): Promise<FacePerson[]> {
  return apiCall<FacePerson[]>("/faces");
}

/** POST /faces/add — register a new known face */
export async function addFace(
  name: string,
  relationship: string,
  imageBase64: string
): Promise<AddFaceResponse> {
  return apiCall<AddFaceResponse>("/faces/add", {
    method: "POST",
    body: JSON.stringify({ name, relationship, image: imageBase64 }),
  });
}

/** DELETE /faces/:personId — remove a known person (all their training images) */
export async function deleteFace(personId: string): Promise<{ status: string; message: string }> {
  return apiCall(`/faces/${encodeURIComponent(personId)}`, { method: "DELETE" });
}

/** POST /memory/clear — wipe all memories */
export async function clearMemory(): Promise<{ status: string; message: string }> {
  return apiCall("/memory/clear", { method: "POST" });
}

export interface ChatResponse {
  reply: string;
  data?: EpisodicMemory;
}

/** POST /chat — conversational AI backed by episodic memory */
export async function sendChat(message: string): Promise<ChatResponse> {
  return apiCall<ChatResponse>("/chat", {
    method: "POST",
    body: JSON.stringify({ message }),
  });
}

/** Utility: capture a frame from a video element as base64 JPEG */
export function captureFrameAsBase64(video: HTMLVideoElement): string {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(video, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
}
