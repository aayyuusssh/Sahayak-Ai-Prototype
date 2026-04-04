import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { SahayakButton } from '@/components/sahayak/Button';
import { Icon } from '@/components/sahayak/Icon';
import { mockLogs } from '@/data/mockData';
import { uploadImage, captureFrameAsBase64, UploadResponse } from '@/lib/api';
import { Camera as CameraIcon, Loader2, CheckCircle, AlertTriangle, Wifi, WifiOff } from 'lucide-react';

const NeuralHUD: React.FC = () => {
  const navigate = useNavigate();

  const [logs, setLogs] = useState<string[]>([]);
  const [telemetry, setTelemetry] = useState({ cpu: 45, ram: 3.2, fps: 30 });
  const logsRef = useRef<HTMLPreElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isVideoActive, setIsVideoActive] = useState(false);

  // Capture state
  const [capturing, setCapturing] = useState(false);
  const [lastResult, setLastResult] = useState<UploadResponse | null>(null);
  const [autoCapture, setAutoCapture] = useState(false);
  const [backendOnline, setBackendOnline] = useState(false);

  // Enable dark mode
  useEffect(() => {
    document.documentElement.classList.add('dark');
    return () => document.documentElement.classList.remove('dark');
  }, []);

  // Logs simulation
  useEffect(() => {
    let logIndex = 0;
    const interval = setInterval(() => {
      if (logIndex < mockLogs.length) {
        setLogs(prev => [...prev, mockLogs[logIndex]]);
        logIndex++;
      } else {
        const activities = [
          '> [VISION] Camera feed active',
          '> [AUDIO] Listening...',
          '> [SYSTEM] Memory sync complete',
          '> [SYSTEM] All systems nominal',
        ];
        setLogs(prev => [...prev.slice(-20), activities[Math.floor(Math.random() * activities.length)]]);
      }
    }, 1500);
    return () => clearInterval(interval);
  }, []);

  // Auto scroll logs
  useEffect(() => {
    if (logsRef.current) logsRef.current.scrollTop = logsRef.current.scrollHeight;
  }, [logs]);

  // Telemetry simulation
  useEffect(() => {
    const interval = setInterval(() => {
      setTelemetry({ cpu: 40 + Math.random() * 20, ram: 3 + Math.random() * 1, fps: 28 + Math.random() * 4 });
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // Camera start
  useEffect(() => {
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setIsVideoActive(true);
        }
      } catch {
        console.log('Camera not available');
      }
    };
    startCamera();
    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Capture frame and send to Flask
  const handleCapture = async () => {
    if (!videoRef.current || !isVideoActive) {
      addLog('> [ERROR] Camera not active');
      return;
    }
    setCapturing(true);
    addLog('> [VISION] Capturing frame...');
    try {
      const b64 = captureFrameAsBase64(videoRef.current);
      addLog('> [UPLOAD] Sending to Sahayak backend...');
      const res = await uploadImage(b64, 'P001', 'live_capture');
      setLastResult(res);
      setBackendOnline(true);
      const objStr = res.detected_objects.length ? res.detected_objects.join(', ') : 'none';
      addLog(`> [YOLO] Detected: ${objStr}`);
      addLog(`> [FACE] Person: ${res.person}`);
      addLog('> [MEMORY] Episode stored ✓');
    } catch (e: any) {
      setBackendOnline(false);
      addLog('> [ERROR] Backend offline — frame not processed');
    } finally {
      setCapturing(false);
    }
  };

  const addLog = (msg: string) => {
    setLogs(prev => [...prev.slice(-30), msg]);
  };

  // Auto capture every 10s when enabled
  useEffect(() => {
    if (!autoCapture) return;
    const interval = setInterval(handleCapture, 10000);
    return () => clearInterval(interval);
  }, [autoCapture, isVideoActive]);

  return (
    <div className="min-h-screen bg-background text-foreground overflow-hidden">

      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="flex items-center justify-between h-14 px-4">
          <div className="flex items-center gap-3">
            <motion.button whileTap={{ scale: 0.9 }} onClick={() => navigate(-1)} className="w-10 h-10 flex items-center justify-center">
              <Icon name="back" size="lg" />
            </motion.button>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
              <span className="font-mono text-sm text-success">NEURAL HUD</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className={`flex items-center gap-1 text-xs font-mono px-2 py-1 rounded ${backendOnline ? 'text-success' : 'text-red-400'}`}>
              {backendOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              {backendOnline ? 'SAHAYAK ONLINE' : 'OFFLINE'}
            </span>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="pt-14 flex flex-col lg:flex-row h-screen">

        {/* Camera Feed */}
        <div className="flex-1 relative bg-black">
          <video
            ref={videoRef}
            autoPlay playsInline muted
            className={cn('w-full h-full object-cover', !isVideoActive && 'hidden')}
          />

          {!isVideoActive && (
            <div className="absolute inset-0 bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center">
              <div className="text-center">
                <Icon name="eye" size="xl" className="text-success mx-auto mb-4" />
                <p className="text-muted-foreground font-mono">Camera feed</p>
                <p className="text-xs text-muted-foreground mt-1">Allow camera access to enable live detection</p>
              </div>
            </div>
          )}

          {/* Scan line */}
          <motion.div
            className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-success/50 to-transparent pointer-events-none"
            animate={{ y: ['0%', '100%'] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
          />

          {/* Capture overlay */}
          {lastResult && lastResult.detected_objects.length > 0 && (
            <div className="absolute bottom-4 left-4 right-4 bg-black/70 backdrop-blur rounded-xl p-3 border border-success/40">
              <div className="flex items-center gap-2 text-success text-sm font-mono">
                <CheckCircle size={16} />
                Detected: {lastResult.detected_objects.join(', ')}
                {lastResult.person !== 'Unknown' && ` • ${lastResult.person}`}
              </div>
            </div>
          )}

          {/* Capture button overlay */}
          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3">
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={handleCapture}
              disabled={capturing || !isVideoActive}
              className={cn(
                "w-20 h-20 rounded-full border-4 flex items-center justify-center transition-all",
                capturing
                  ? "border-yellow-400 bg-yellow-400/20"
                  : "border-success bg-success/20 hover:bg-success/30"
              )}
            >
              {capturing
                ? <Loader2 className="animate-spin text-yellow-400" size={32} />
                : <CameraIcon size={32} className="text-success" />
              }
            </motion.button>

            <button
              onClick={() => setAutoCapture(a => !a)}
              className={cn(
                "px-4 py-1 rounded-full text-xs font-mono border transition",
                autoCapture
                  ? "border-yellow-400 text-yellow-400 bg-yellow-400/10"
                  : "border-border text-muted-foreground"
              )}
            >
              {autoCapture ? '⏱ AUTO ON (10s)' : 'AUTO OFF'}
            </button>
          </div>
        </div>

        {/* Sidebar */}
        <div className="w-full lg:w-80 bg-card/50 backdrop-blur-sm border-l border-border flex flex-col">

          {/* Logs */}
          <div className="flex-1 p-4 overflow-hidden">
            <h3 className="text-xs font-mono text-muted-foreground uppercase mb-3">System Log</h3>
            <pre ref={logsRef} className="terminal-text h-48 lg:h-64 overflow-y-auto text-xs">
              {logs.map((log, index) => (
                <motion.div key={index} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>
                  {log}
                </motion.div>
              ))}
            </pre>
          </div>

          {/* Last detection result */}
          {lastResult && (
            <div className="px-4 pb-3 border-t border-border pt-3">
              <h3 className="text-xs font-mono text-muted-foreground uppercase mb-2">Last Detection</h3>
              <div className="space-y-1 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Objects</span>
                  <span className="text-success">{lastResult.detected_objects.join(', ') || 'none'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Person</span>
                  <span className="text-primary">{lastResult.person}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Stored</span>
                  <span className="text-success">{lastResult.status === 'success' ? '✓' : '✗'}</span>
                </div>
              </div>
            </div>
          )}

          {/* Telemetry */}
          <div className="border-t border-border p-4 space-y-3">
            <h3 className="text-xs font-mono text-muted-foreground uppercase">Telemetry</h3>
            {[
              { label: 'CPU Temp', value: telemetry.cpu, unit: '°C', max: 100, color: 'bg-accent' },
              { label: 'RAM Usage', value: telemetry.ram, unit: 'GB', max: 8, color: 'bg-success' },
              { label: 'Frame Rate', value: telemetry.fps, unit: 'FPS', max: 60, color: 'bg-primary' },
            ].map((item, i) => (
              <div key={i}>
                <div className="flex justify-between text-xs font-mono mb-1">
                  <span className="text-muted-foreground">{item.label}</span>
                  <span>{item.value.toFixed(1)}{item.unit}</span>
                </div>
                <div className="gauge">
                  <motion.div className={`gauge-fill ${item.color}`} animate={{ width: `${(item.value / item.max) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>

          {/* Exit */}
          <div className="p-4 border-t border-border">
            <SahayakButton variant="outline" fullWidth onClick={() => navigate('/')} icon={<Icon name="home" size="md" />}>
              Exit HUD
            </SahayakButton>
          </div>
        </div>
      </main>
    </div>
  );
};

export default NeuralHUD;
