"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Header } from "@/components/layout/header"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import {
  Video,
  Mic,
  MicOff,
  VideoOff,
  Volume2,
  Loader2,
  Send,
  Code,
  X,
  ChevronUp,
  ChevronDown
} from "lucide-react"

// Types matching the backend
interface InterviewSession {
  id: string;
  status: string;
  job_role: string;
  skills: string[];
  level: string;
  candidate_language: string;
}

type InterviewStage = "setup" | "active" | "completed" | "scoring"

export default function InterviewPage() {
  const [stage, setStage] = useState<InterviewStage>("setup")
  const [jobTitle, setJobTitle] = useState("")
  const [skills, setSkills] = useState("React, TypeScript, Next.js")
  const [experienceLevel, setExperienceLevel] = useState("mid")

  // Session State
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [messages, setMessages] = useState<Array<{ role: string, content: string }>>([])
  const [currentQuestion, setCurrentQuestion] = useState<string>("")
  const [currentQuestionNumber, setCurrentQuestionNumber] = useState(0)
  const [userResponse, setUserResponse] = useState("")
  const [scores, setScores] = useState<any>(null)

  // Media & Interaction State
  const [isMicOn, setIsMicOn] = useState(false)
  const [isVideoOn, setIsVideoOn] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [isAISpeaking, setIsAISpeaking] = useState(false)
  const [permissionError, setPermissionError] = useState("")
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null)
  const [showAIModal, setShowAIModal] = useState(false)

  // Code Editor State
  const [showCodeEditor, setShowCodeEditor] = useState(false)
  const [codeContent, setCodeContent] = useState("// Write your code here...\n")
  const [selectedLanguage, setSelectedLanguage] = useState("javascript")

  // Refs
  const videoRef = useRef<HTMLVideoElement>(null)
  const recognitionRef = useRef<any>(null)
  const synthRef = useRef<SpeechSynthesis | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null)
  // We need a ref to access the latest userResponse inside the callback without dependencies
  const userResponseRef = useRef("")

  // Update ref when state changes
  useEffect(() => {
    userResponseRef.current = userResponse;
  }, [userResponse]);

  // Scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Initialize Speech Synthesis
  useEffect(() => {
    if (typeof window !== 'undefined') {
      synthRef.current = window.speechSynthesis
    }

    // Cleanup on unmount
    return () => {
      if (synthRef.current) synthRef.current.cancel();
      if (recognitionRef.current) recognitionRef.current.abort();
      if (mediaStream) mediaStream.getTracks().forEach(track => track.stop());
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    }
  }, [])

  const submitAnswer = useCallback(async () => {
    // Use the ref to get the absolute latest transcript at the moment of submission
    const answerText = userResponseRef.current;

    if (!sessionId || !answerText.trim() || isProcessing) return;

    setUserResponse("");
    stopListening();

    // Optimistic update
    setMessages(prev => [...prev, { role: 'user', content: answerText }]);
    setIsProcessing(true);

    try {
      const res = await fetch(`/api/v1/interview/${sessionId}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: answerText,
          confidence: 1.0
        })
      });

      const data = await res.json();

      if (data.completed) {
        setStage("completed");
        fetchScore(sessionId);
      } else {
        setCurrentQuestion(data.question);
        setCurrentQuestionNumber(data.question_number);
        setMessages(prev => [...prev, { role: 'assistant', content: data.question }]);
        speakText(data.question);
      }

    } catch (error) {
      console.error("Error submitting answer:", error);
    } finally {
      setIsProcessing(false);
    }
  }, [sessionId, isProcessing]); // Dependencies that SHOULD trigger function recreation, but generic logic is safe

  // Setup Speech Recognition
  const setupSpeechRecognition = useCallback(() => {
    if (typeof window === 'undefined') return;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setPermissionError("Speech recognition not supported in this browser. Please use Chrome or Edge.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true; // CHANGED: Keep listening until silence timeout
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => setIsRecording(true);
    recognition.onend = () => setIsRecording(false);

    recognition.onresult = (event: any) => {
      let finalTranscript = '';
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }

      // If continuous is false, we might just get one chunk. 
      // Since we set continuous=true, we handle the accumlation. 
      // However, simpler approach: just take the latest interim or final.
      // Or better: just grab everything from resultIndex 0 if we were clearing.

      // Actually, let's just grab the whole thing.
      const transcript = Array.from(event.results)
        .map((result: any) => result[0].transcript)
        .join('');

      setUserResponse(transcript);

      // RESET SILENCE TIMER
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

      // Auto-submit after 5 seconds of no new speech result
      silenceTimerRef.current = setTimeout(() => {
        recognition.stop(); // Stop listening explicitly
        submitAnswer();
      }, 5000);
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      setIsRecording(false);
    };

    recognitionRef.current = recognition;
  }, [submitAnswer]);

  useEffect(() => {
    setupSpeechRecognition();
  }, [setupSpeechRecognition]);

  // Wrapped speakText to trigger 'AI Speaking' state
  const speakText = (text: string) => {
    if (!synthRef.current) return;
    synthRef.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onstart = () => setIsAISpeaking(true);
    utterance.onend = () => {
      setIsAISpeaking(false);
      // Automatically start listening when AI finishes speaking
      startListening();
    };
    utterance.onerror = () => setIsAISpeaking(false);

    const voices = synthRef.current.getVoices();
    const preferredVoice = voices.find(v => v.name.includes('Google US English')) || voices[0];
    if (preferredVoice) utterance.voice = preferredVoice;

    synthRef.current.speak(utterance);
  };

  const startListening = () => {
    if (recognitionRef.current && !isRecording) {
      try {
        setUserResponse(""); // Clear previous input
        recognitionRef.current.start();
      } catch (e) {
        console.error("Failed to start recognition:", e);
      }
    }
  };

  const stopListening = () => {
    if (recognitionRef.current && isRecording) {
      recognitionRef.current.stop();
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    }
  };

  const toggleListening = () => {
    if (isRecording) stopListening();
    else startListening();
  };

  // Camera handling
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setMediaStream(stream);
      setIsVideoOn(true);
      setIsMicOn(true);
      return true;
    } catch (err) {
      console.error("Error accessing camera:", err);
      setPermissionError("Could not access camera/microphone.");
      return false;
    }
  };

  // Attach stream to video element when available
  useEffect(() => {
    if (videoRef.current && mediaStream) {
      videoRef.current.srcObject = mediaStream;
    }
  }, [mediaStream, stage]); // Re-run when stream changes or stage changes (mounting video)

  const startInterview = async () => {
    if (!jobTitle) return alert("Please enter a job title");

    setIsProcessing(true);
    try {
      const createRes = await fetch('/api/v1/interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          job_role: jobTitle,
          skills: skills.split(',').map(s => s.trim()),
          level: experienceLevel
        })
      });

      if (!createRes.ok) throw new Error("Failed to create session");
      const session = await createRes.json();
      setSessionId(session.id);

      await fetch(`/api/v1/interview/${session.id}/consent`, { method: 'POST' });
      const startRes = await fetch(`/api/v1/interview/${session.id}/start`, { method: 'POST' });
      const startData = await startRes.json();

      // Set stage FIRST
      setStage("active");
      setCurrentQuestion(startData.question);
      setCurrentQuestionNumber(startData.question_number);
      setMessages([{ role: 'assistant', content: startData.question }]);

      // Start camera matches state but stream attach handles safely via useEffect
      // Start camera non-blocking relative to UI
      startCamera().catch(err => console.error("Camera failed silently", err));

      speakText(startData.question);
      setShowAIModal(true);

    } catch (error) {
      console.error("Error starting interview:", error);
      alert("Failed to start interview.");
    } finally {
      setIsProcessing(false);
    }
  };

  const fetchScore = async (id: string) => {
    try {
      const res = await fetch(`/api/v1/interview/${id}/score`);
      const data = await res.json();
      setScores(data);
      setStage("scoring");
    } catch (error) {
      console.error("Error fetching score:", error);
    }
  };

  const endInterview = async () => {
    if (sessionId) {
      await fetch(`/api/v1/interview/${sessionId}/end`, { method: 'POST' });
      setStage("completed");
      fetchScore(sessionId);
    } else {
      setStage("setup");
    }

    if (mediaStream) {
      mediaStream.getTracks().forEach(track => track.stop());
      setMediaStream(null);
    }
    setIsVideoOn(false);
    setIsMicOn(false);
    if (synthRef.current) synthRef.current.cancel();
  };

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden relative selection:bg-primary/30">
      {/* Ambient Background */}
      <div className="fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/10 via-background to-background pointer-events-none" />
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[50rem] h-[50rem] bg-indigo-500/5 rounded-full blur-[100px] animate-pulse-slow" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[50rem] h-[50rem] bg-purple-500/5 rounded-full blur-[100px] animate-pulse-slow animation-delay-4000" />
      </div>

      <Header />

      <main className="flex-1 container mx-auto px-4 py-4 md:py-6 overflow-hidden relative z-10">
        <AnimatePresence mode="wait">
          {/* Setup Stage */}
          {stage === "setup" && (
            <motion.div
              key="setup"
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.98 }}
              className="max-w-xl mx-auto h-full flex flex-col justify-center"
            >
              <div className="text-center mb-8">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center border border-primary/20 shadow-lg shadow-primary/10"
                >
                  <Mic className="h-8 w-8 text-primary" />
                </motion.div>
                <h1 className="text-4xl md:text-5xl font-bold font-display mb-3 tracking-tight">
                  <span className="bg-gradient-to-r from-primary via-accent to-purple-500 bg-clip-text text-transparent">
                    AI Voice Interviewer
                  </span>
                </h1>
                <p className="text-lg text-muted-foreground max-w-md mx-auto leading-relaxed">
                  Experience a realistic technical interview with our advanced voice AI.
                </p>
              </div>

              <Card className="p-6 md:p-8 space-y-6 bg-card/60 backdrop-blur-xl border-white/5 shadow-2xl rounded-3xl relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent pointer-events-none" />

                <div className="space-y-4 relative">
                  <div>
                    <label className="text-sm font-medium mb-2 block text-foreground/80">Target Role</label>
                    <Input
                      placeholder="e.g., Senior Frontend Engineer"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      className="h-12 bg-background/50 border-input/50 focus:bg-background transition-all rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium mb-2 block text-foreground/80">Key Skills</label>
                    <Input
                      placeholder="React, Node.js, System Design"
                      value={skills}
                      onChange={(e) => setSkills(e.target.value)}
                      className="h-12 bg-background/50 border-input/50 focus:bg-background transition-all rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium mb-2 block text-foreground/80">Experience Level</label>
                    <Select value={experienceLevel} onValueChange={setExperienceLevel}>
                      <SelectTrigger className="h-12 bg-background/50 border-input/50 focus:bg-background transition-all rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="junior">Junior (1-3 years)</SelectItem>
                        <SelectItem value="mid">Mid-Level (3-5 years)</SelectItem>
                        <SelectItem value="senior">Senior/Lead (5+ years)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button
                  className="w-full h-14 text-base font-semibold bg-gradient-to-r from-primary to-accent hover:opacity-90 shadow-lg shadow-primary/25 rounded-xl transition-all hover:scale-[1.02] active:scale-[0.98]"
                  onClick={startInterview}
                  disabled={isProcessing}
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Starting Session...
                    </>
                  ) : (
                    <>
                      <Mic className="mr-2 h-5 w-5" /> Start Voice Session
                    </>
                  )}
                </Button>
              </Card>
            </motion.div>
          )}

          {/* Active Interview Stage */}
          {stage === "active" && (
            <motion.div
              key="active"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-hidden"
            >
              {/* Left Side - Immersive Interface */}
              <div className="lg:col-span-2 flex flex-col overflow-hidden relative">
                <Card className="flex-1 relative bg-black border-white/10 overflow-hidden rounded-3xl shadow-2xl flex flex-col group">

                  {/* Video / Avatar Container */}
                  <div className="flex-1 relative flex items-center justify-center overflow-hidden">

                    {/* Dynamic Ambient Background */}
                    <div className={`absolute inset-0 bg-gradient-to-b from-indigo-500/10 via-transparent to-purple-500/10 transition-opacity duration-1000 ${isAISpeaking ? 'opacity-100' : 'opacity-40'}`} />

                    {/* User Video Feed (Background) */}
                    <div className="absolute inset-0 z-0">
                      {isVideoOn ? (
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-full object-cover opacity-70"
                        />
                      ) : (
                        <div className="w-full h-full bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-gray-800 via-gray-900 to-black" />
                      )}
                    </div>

                    {/* Bottom Gradient Overlay */}
                    <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-black/80 to-transparent z-5 pointer-events-none" />

                    {/* Central AI Avatar Visualization */}
                    <div className="relative z-10 flex flex-col items-center justify-center">

                      {/* Orbital Rings */}
                      <div className="absolute inset-0 flex items-center justify-center opacity-40 pointer-events-none">
                        <motion.div
                          animate={{ rotate: 360, scale: [1, 1.02, 1] }}
                          transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
                          className="w-[280px] h-[280px] rounded-full border border-white/5 border-dashed"
                        />
                        <motion.div
                          animate={{ rotate: -360, scale: [1, 0.98, 1] }}
                          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                          className="absolute w-[200px] h-[200px] rounded-full border border-white/10 border-dotted"
                        />
                      </div>

                      {/* Core AI Orb */}
                      <motion.div
                        animate={isAISpeaking ? {
                          scale: [1, 1.05, 0.95, 1.05, 1],
                          boxShadow: [
                            "0 0 40px rgba(99, 102, 241, 0.3)",
                            "0 0 80px rgba(99, 102, 241, 0.5)",
                            "0 0 40px rgba(99, 102, 241, 0.3)"
                          ]
                        } : {
                          scale: 1,
                          boxShadow: "0 0 40px rgba(99, 102, 241, 0.15)"
                        }}
                        transition={{ ease: "easeInOut", duration: 2, repeat: Infinity }}
                        className="w-40 h-40 rounded-full bg-black/50 backdrop-blur-xl border border-white/20 flex items-center justify-center relative shadow-2xl z-20"
                      >
                        {/* Inner Gradient */}
                        <div className="absolute inset-2 rounded-full bg-gradient-to-tr from-indigo-500/30 to-purple-500/30 blur-xl opacity-80" />
                        <div className="absolute inset-0 rounded-full border border-white/20 opacity-50 group-hover:opacity-100 transition-opacity" />

                        {isAISpeaking ? (
                          /* Speaking Visualizer */
                          <div className="flex items-center gap-1.5 h-14 z-30">
                            {[1, 2, 3, 4, 5].map((i) => (
                              <motion.div
                                key={i}
                                animate={{ height: [10, 40, 14, 50, 10], opacity: [0.5, 1, 0.5] }}
                                transition={{
                                  duration: 0.6,
                                  repeat: Infinity,
                                  repeatType: "reverse",
                                  delay: i * 0.08,
                                  ease: "easeInOut"
                                }}
                                className="w-2 bg-gradient-to-t from-indigo-400 to-purple-300 rounded-full shadow-[0_0_15px_rgba(167,139,250,0.5)]"
                              />
                            ))}
                          </div>
                        ) : isRecording ? (
                          /* Listening State */
                          <div className="relative z-30">
                            <div className="absolute inset-0 bg-red-500/20 blur-2xl rounded-full animate-pulse" />
                            <Mic className="h-12 w-12 text-white drop-shadow-[0_0_15px_rgba(239,68,68,0.6)] relative z-10" />
                          </div>
                        ) : (
                          /* Idle State */
                          <div className="h-3 w-3 rounded-full bg-indigo-400/80 shadow-[0_0_20px_rgba(129,140,248,0.8)] animate-pulse z-30" />
                        )}
                      </motion.div>

                      {/* Status Indicator Pill */}
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`mt-8 px-5 py-2 rounded-full backdrop-blur-md text-xs font-bold tracking-widest uppercase border transition-all duration-300
                          ${isAISpeaking
                            ? 'bg-indigo-500/20 border-indigo-500/30 text-indigo-300 shadow-[0_0_20px_rgba(99,102,241,0.2)]'
                            : isRecording
                              ? 'bg-red-500/20 border-red-500/30 text-red-300 shadow-[0_0_20px_rgba(239,68,68,0.2)]'
                              : 'bg-white/10 border-white/20 text-white/70'}`}
                      >
                        {isAISpeaking ? "AI Speaking" : isRecording ? "Listening" : "Ready"}
                      </motion.div>
                    </div>

                  </div>

                  {/* Integrated Controls Bar */}
                  <div className="h-20 flex items-center justify-between px-6 bg-black/60 backdrop-blur-xl border-t border-white/10">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/20">
                        <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                        <span className="text-xs font-semibold text-primary uppercase tracking-wider">Live</span>
                      </div>

                      {/* Code Editor Toggle */}
                      <Button
                        size="sm"
                        variant="outline"
                        className={`h-9 px-4 rounded-lg flex items-center gap-2 ${showCodeEditor ? 'bg-primary text-white border-primary' : 'bg-white/10 border-white/20 text-white hover:bg-white/20'}`}
                        onClick={() => setShowCodeEditor(!showCodeEditor)}
                      >
                        <Code className="h-4 w-4" />
                        <span className="text-xs font-semibold">Code</span>
                      </Button>
                    </div>

                    <div className="flex items-center gap-4">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-11 w-11 rounded-full hover:bg-white/10 border border-white/10"
                        onClick={() => setIsVideoOn(!isVideoOn)}
                      >
                        {isVideoOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5 text-muted-foreground" />}
                      </Button>

                      <Button
                        size="lg"
                        variant={isRecording ? "destructive" : "default"}
                        onClick={toggleListening}
                        className={`h-14 w-14 rounded-full shadow-lg transition-all duration-300 ${isRecording ? 'shadow-red-500/30 scale-105 bg-red-500' : 'bg-white text-black hover:scale-105'}`}
                      >
                        {isRecording ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-11 w-11 rounded-full hover:bg-white/10 border border-white/10"
                        onClick={submitAnswer}
                        disabled={!userResponse.trim() || isProcessing}
                      >
                        <Send className="h-5 w-5" />
                      </Button>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg"
                      onClick={endInterview}
                    >
                      End Session
                    </Button>
                  </div>
                </Card>

                {/* Code Editor Panel */}
                <AnimatePresence>
                  {showCodeEditor && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      <Card className="mt-4 bg-[#1e1e1e] border-white/10 rounded-2xl overflow-hidden shadow-xl">
                        <div className="flex items-center justify-between px-4 py-3 bg-black/40 border-b border-white/10">
                          <div className="flex items-center gap-3">
                            <Code className="h-4 w-4 text-primary" />
                            <span className="text-sm font-medium text-foreground/90">Code Editor</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
                              <SelectTrigger className="h-8 w-32 text-xs bg-white/5 border-white/10">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="javascript">JavaScript</SelectItem>
                                <SelectItem value="python">Python</SelectItem>
                                <SelectItem value="java">Java</SelectItem>
                                <SelectItem value="cpp">C++</SelectItem>
                                <SelectItem value="typescript">TypeScript</SelectItem>
                                <SelectItem value="sql">SQL</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 rounded-lg hover:bg-white/10"
                              onClick={() => setShowCodeEditor(false)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                        <textarea
                          value={codeContent}
                          onChange={(e) => setCodeContent(e.target.value)}
                          className="w-full h-64 p-4 bg-transparent text-sm font-mono text-green-400 resize-none focus:outline-none placeholder:text-white/30"
                          placeholder="// Start typing your code here..."
                          spellCheck={false}
                        />
                        <div className="flex items-center justify-between px-4 py-3 bg-black/40 border-t border-white/10">
                          <span className="text-xs text-muted-foreground">
                            {codeContent.split('\n').length} lines • {selectedLanguage}
                          </span>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs hover:bg-white/10"
                              onClick={() => setCodeContent("// Write your code here...\n")}
                            >
                              Clear
                            </Button>
                            <Button
                              size="sm"
                              className="h-7 text-xs bg-primary hover:bg-primary/90"
                              onClick={async () => {
                                if (!sessionId || isProcessing) return;

                                // Format code message for review
                                const codeMessage = `[Code Submission - ${selectedLanguage}]\n\nPlease review my code:\n\n\`\`\`${selectedLanguage}\n${codeContent}\n\`\`\`\n\nPlease evaluate this code for correctness, efficiency, and best practices.`;

                                // Add to messages immediately
                                setMessages(prev => [...prev, { role: 'user', content: codeMessage }]);
                                setIsProcessing(true);

                                try {
                                  const res = await fetch(`/api/v1/interview/${sessionId}/answer`, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      transcript: codeMessage,
                                      confidence: 1.0
                                    })
                                  });

                                  const data = await res.json();

                                  if (data.completed) {
                                    setStage("completed");
                                    fetchScore(sessionId);
                                  } else {
                                    // AI will respond with code review
                                    setCurrentQuestion(data.question);
                                    setCurrentQuestionNumber(data.question_number);
                                    setMessages(prev => [...prev, { role: 'assistant', content: data.question }]);
                                    speakText(data.question);
                                  }
                                } catch (error) {
                                  console.error("Error submitting code:", error);
                                } finally {
                                  setIsProcessing(false);
                                }
                              }}
                              disabled={codeContent.trim() === "// Write your code here..." || isProcessing}
                            >
                              <Send className="h-3 w-3 mr-1" />
                              Submit Code
                            </Button>
                          </div>
                        </div>
                      </Card>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Right Side - Transcript History */}
              <div className="lg:col-span-1 h-full overflow-hidden">
                <Card className="h-full flex flex-col bg-card/40 backdrop-blur-xl border-white/5 rounded-3xl overflow-hidden shadow-xl">
                  <div className="p-4 border-b border-white/5 bg-white/5 flex items-center justify-between flex-shrink-0">
                    <h3 className="font-semibold text-sm tracking-wide uppercase text-muted-foreground">Transcript</h3>
                    <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">Q{currentQuestionNumber}</Badge>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4">
                    <div className="space-y-4">
                      {messages.map((msg, idx) => (
                        <motion.div
                          initial={{ opacity: 0, x: msg.role === 'user' ? 20 : -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          key={idx}
                          className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                          <div className={`max-w-[90%] rounded-2xl p-3.5 text-sm leading-relaxed shadow-sm ${msg.role === 'user'
                            ? 'bg-gradient-to-br from-primary to-blue-600 text-white rounded-br-none'
                            : 'bg-muted/50 border border-white/5 text-foreground/90 rounded-bl-none'
                            }`}>
                            <p className="opacity-90">{msg.content}</p>
                          </div>
                        </motion.div>
                      ))}

                      {/* Real-time user speech display */}
                      {isRecording && userResponse && (
                        <motion.div
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="flex justify-end"
                        >
                          <div className="max-w-[90%] rounded-2xl p-3.5 text-sm leading-relaxed shadow-sm bg-gradient-to-br from-primary/60 to-blue-600/60 text-white rounded-br-none border border-primary/30">
                            <p className="opacity-90">{userResponse}</p>
                            <div className="flex items-center gap-1 mt-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-white/60 animate-pulse" />
                              <span className="text-xs text-white/60">Speaking...</span>
                            </div>
                          </div>
                        </motion.div>
                      )}

                      <div ref={messagesEndRef} />
                    </div>
                  </div>

                  <div className="p-3 bg-muted/20 border-t border-white/5 flex-shrink-0">
                    <p className="text-xs text-center text-muted-foreground">
                      History is saved automatically.
                    </p>
                  </div>
                </Card>
              </div>
            </motion.div>
          )}

          {/* Scoring Stage */}
          {(stage === "scoring" || stage === "completed") && (
            <motion.div
              key="scoring"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-4xl mx-auto h-full overflow-y-auto pb-20 no-scrollbar"
            >
              <div className="text-center mb-10 pt-8">
                <div className="inline-flex p-3 rounded-full bg-green-500/10 mb-4 ring-1 ring-green-500/20">
                  <Video className="h-8 w-8 text-green-500" />
                </div>
                <h2 className="text-4xl font-bold mb-3 font-display">Performance Analysis</h2>
                <p className="text-lg text-muted-foreground">Comprehensive breakdown of your interview session.</p>
              </div>

              {scores ? (
                <div className="grid gap-6 w-full animate-in fade-in slide-in-from-bottom-4 duration-700">
                  {/* Overall Score */}
                  <Card className="p-8 border-primary/20 bg-gradient-to-br from-primary/5 to-transparent backdrop-blur-xl relative overflow-hidden rounded-3xl">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2" />
                    <div className="flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
                      <div className="flex-1">
                        <h3 className="text-xl font-bold text-primary mb-2">Executive Summary</h3>
                        <p className="text-muted-foreground leading-relaxed">{scores.rationale}</p>
                      </div>
                      <div className="flex flex-col items-center p-6 rounded-2xl bg-background/50 border border-primary/10 shadow-lg">
                        <span className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1">Overall Score</span>
                        <div className="text-5xl font-bold text-primary tracking-tighter">{Math.round((scores.overall || 0) * 2)}<span className="text-2xl text-muted-foreground font-light">/10</span></div>
                        <span className="text-xs text-muted-foreground mt-1">
                          {scores.overall * 2 >= 8 ? 'Excellent' : scores.overall * 2 >= 6 ? 'Good' : scores.overall * 2 >= 4 ? 'Fair' : 'Needs Improvement'}
                        </span>
                      </div>
                    </div>
                  </Card>

                  {/* Detailed Scores Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {Object.entries(scores.scores).map(([category, score]: [string, any], i) => (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.1 }}
                        key={category}
                      >
                        <Card className="p-5 h-full hover:border-primary/30 transition-colors bg-card/50 backdrop-blur-sm rounded-2xl">
                          <div className="flex justify-between items-start mb-4">
                            <span className="capitalize font-semibold text-sm text-foreground/80 min-h-[40px] block">{category.replace(/([A-Z])/g, ' $1').trim()}</span>
                            <Badge variant={(score as number) * 2 >= 8 ? "default" : "secondary"} className="rounded-lg">{(score as number) * 2}/10</Badge>
                          </div>
                          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${((score as number) / 5) * 100}%` }}
                              transition={{ duration: 1, delay: 0.5 }}
                              className={`h-full rounded-full ${score * 2 >= 8 ? 'bg-green-500' : score * 2 >= 6 ? 'bg-yellow-500' : 'bg-red-500'}`}
                            />
                          </div>
                        </Card>
                      </motion.div>
                    ))}
                  </div>

                  {/* Interview Performance Breakdown */}
                  <Card className="p-6 border-white/5 bg-card/30 backdrop-blur-sm rounded-3xl">
                    <h3 className="font-bold text-lg text-foreground mb-4 flex items-center gap-2">
                      <div className="p-2 rounded-lg bg-primary/10"><Video className="h-4 w-4 text-primary" /></div>
                      Interview Performance Breakdown
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Questions Answered</span>
                        <p className="text-2xl font-bold text-foreground mt-1">{currentQuestionNumber}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Code Submissions</span>
                        <p className="text-2xl font-bold text-foreground mt-1">{messages.filter(m => m.content.includes('[Code Submission')).length}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">Session Duration</span>
                        <p className="text-2xl font-bold text-foreground mt-1">~{Math.max(5, currentQuestionNumber * 3)} min</p>
                      </div>
                    </div>
                  </Card>

                  {/* Strengths & Weaknesses */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card className="p-6 border-green-500/10 bg-green-500/5 backdrop-blur-sm rounded-3xl">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 rounded-lg bg-green-500/10"><div className="h-2 w-2 rounded-full bg-green-500" /></div>
                        <h3 className="font-bold text-lg text-foreground">Key Strengths</h3>
                      </div>
                      <ul className="space-y-3">
                        {scores.strengths?.map((s: string, i: number) => (
                          <li key={i} className="flex gap-3 text-sm text-muted-foreground">
                            <span className="text-green-500 mt-1">✓</span>
                            {s}
                          </li>
                        ))}
                      </ul>
                    </Card>

                    <Card className="p-6 border-amber-500/10 bg-amber-500/5 backdrop-blur-sm rounded-3xl">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 rounded-lg bg-amber-500/10"><div className="h-2 w-2 rounded-full bg-amber-500" /></div>
                        <h3 className="font-bold text-lg text-foreground">Areas for Growth</h3>
                      </div>
                      <ul className="space-y-3">
                        {scores.weaknesses?.map((w: string, i: number) => (
                          <li key={i} className="flex gap-3 text-sm text-muted-foreground">
                            <span className="text-amber-500 mt-1">!</span>
                            {w}
                          </li>
                        ))}
                      </ul>
                    </Card>
                  </div>

                  {/* Recommendations */}
                  <Card className="p-6 border-blue-500/10 bg-blue-500/5 backdrop-blur-sm rounded-3xl">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="p-2 rounded-lg bg-blue-500/10"><div className="h-2 w-2 rounded-full bg-blue-500" /></div>
                      <h3 className="font-bold text-lg text-foreground">Recommendations for Improvement</h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                        <h4 className="font-semibold text-sm text-foreground mb-2">Technical Skills</h4>
                        <p className="text-sm text-muted-foreground">{scores.recommendations?.technicalSkills || "Continue practicing coding problems on platforms like LeetCode and HackerRank. Focus on data structures and algorithms."}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                        <h4 className="font-semibold text-sm text-foreground mb-2">Communication</h4>
                        <p className="text-sm text-muted-foreground">{scores.recommendations?.communication || "Practice explaining your thought process while coding. Clear communication is key in technical interviews."}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                        <h4 className="font-semibold text-sm text-foreground mb-2">Problem Solving</h4>
                        <p className="text-sm text-muted-foreground">{scores.recommendations?.problemSolving || "Before coding, take time to understand the problem fully. Ask clarifying questions and discuss edge cases."}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                        <h4 className="font-semibold text-sm text-foreground mb-2">Next Steps</h4>
                        <p className="text-sm text-muted-foreground">{scores.recommendations?.nextSteps || "Review your responses, practice similar questions, and schedule another mock interview session."}</p>
                      </div>
                    </div>
                  </Card>

                  <div className="flex gap-4 justify-center mt-8 mb-10">
                    <Button size="lg" onClick={() => window.location.reload()} className="rounded-xl h-12 px-8">Start New Session</Button>
                    <Button size="lg" variant="outline" onClick={() => window.location.href = '/dashboard'} className="rounded-xl h-12 px-8">Return to Dashboard</Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-[400px]">
                  <div className="relative w-24 h-24 mb-8">
                    <div className="absolute inset-0 rounded-full border-t-2 border-primary animate-spin" />
                    <div className="absolute inset-2 rounded-full border-r-2 border-accent animate-spin-slow" />
                  </div>
                  <h3 className="text-xl font-bold mb-2">Analyzing Performance</h3>
                  <p className="text-muted-foreground">Compiling feedback and scoring your responses...</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main >
    </div >
  )
}
