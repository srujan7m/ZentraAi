"use client"

import { useState, useEffect } from "react"
import { useUser } from "@clerk/nextjs"
import { motion, AnimatePresence } from "framer-motion"
import { Header } from "@/components/layout/header"
import { RoadmapStepper } from "@/components/roadmap/roadmap-stepper"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { mockRoadmap } from "@/lib/mocks/roadmap"
import type { RoadmapModule } from "@/lib/types"
import { Loader2, Compass, Clock, Target } from "lucide-react"

type RoadmapStage = "input" | "loading" | "display"

export default function RoadmapPage() {
  const { user } = useUser()
  const [stage, setStage] = useState<RoadmapStage>("input")
  const [technology, setTechnology] = useState("")
  const [level, setLevel] = useState("beginner")
  const [timeCommitment, setTimeCommitment] = useState("10")
  const [roadmap, setRoadmap] = useState<RoadmapModule[] | null>(null)
  const [assessmentData, setAssessmentData] = useState<any>(null)

  useEffect(() => {
    const savedResult = localStorage.getItem("assessmentResult")
    const savedTopic = localStorage.getItem("assessmentTopic")

    if (savedResult && savedTopic) {
      setAssessmentData(JSON.parse(savedResult))
      setTechnology(savedTopic)
      handleGenerateRoadmap(savedTopic)
    }
  }, [])

  const handleGenerateRoadmap = async (tech?: string) => {
    const targetTech = tech || technology

    if (!targetTech.trim()) {
      alert("Please enter a technology or field")
      return
    }

    setStage("loading")

    try {
      const response = await fetch("/api/v1/agents/planner", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer test-key",
        },
        body: JSON.stringify({
          user_goal: `Learn ${targetTech} from ${level} level`,
          availability_hours_per_week: parseInt(timeCommitment),
          plan_type: "curriculum",
          time_horizon_weeks: 12,
          model: "planner-v1",
          temperature: 0.0,
          max_tokens: 40000,
          messages: [
            {
              role: "user",
              content: `Create a comprehensive learning roadmap for ${targetTech} at ${level} level, with ${timeCommitment} hours per week available. Generate as many modules as the topic genuinely requires for complete coverage - don't limit to a fixed number. Complex topics may need 10-15 modules.`
            }
          ],
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to generate roadmap')
      }

      const data = await response.json()

      console.log('API Response:', data)

      // Parse roadmap from backend response
      let parsedRoadmap: RoadmapModule[] | null = null

      // Handle OpenAI-compatible agent response structure
      if (data.agent_output?.payload?.modules && Array.isArray(data.agent_output.payload.modules)) {
        parsedRoadmap = data.agent_output.payload.modules
      }
      // Handle direct payload (if wrapper was stripped or different version)
      else if (data.payload?.modules && Array.isArray(data.payload.modules)) {
        parsedRoadmap = data.payload.modules
      }
      // Handle legacy/alternate field names
      else if (data.roadmap && Array.isArray(data.roadmap)) {
        parsedRoadmap = data.roadmap
      } else if (data.payload?.roadmap && Array.isArray(data.payload.roadmap)) {
        parsedRoadmap = data.payload.roadmap
      } else if (data.agent_output?.payload?.roadmap && Array.isArray(data.agent_output.payload.roadmap)) {
        parsedRoadmap = data.agent_output.payload.roadmap
      }

      if (parsedRoadmap) {
        setRoadmap(parsedRoadmap)
      } else {
        console.error('Unexpected response format:', data)
        const errorMessage = data.agent_output?.caveat_reason || 'Received unexpected data format from AI.'
        alert(`${errorMessage} Please try again.`)
        setStage("input")
        return
      }

      setStage("display")
    } catch (error) {
      console.error("Error generating roadmap:", error)
      alert(`Failed to generate roadmap: ${error instanceof Error ? error.message : 'Unknown error'}`)
      setStage("input")
    }
  }

  const [isSaving, setIsSaving] = useState(false)

  const handleReset = () => {
    setStage("input")
    setTechnology("")
    setLevel("beginner")
    setTimeCommitment("10")
    setRoadmap(null)
    setAssessmentData(null)
    localStorage.removeItem("assessmentResult")
    localStorage.removeItem("assessmentTopic")
  }

  const handleSave = async () => {
    if (!roadmap) return

    setIsSaving(true)
    try {
      const response = await fetch("/api/v1/roadmap/save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          roadmap,
          technology,
          level,
          userId: user?.id || null
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to save roadmap")
      }

      window.location.href = "/dashboard"
    } catch (error) {
      console.error("Error saving roadmap:", error)
      alert("Failed to save roadmap. Please try again.")
      setIsSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] -left-10 w-[40rem] h-[40rem] bg-primary/5 rounded-full mix-blend-multiply filter blur-3xl opacity-50 animate-pulse-slow" />
        <div className="absolute top-[20%] -right-20 w-[35rem] h-[35rem] bg-accent/5 rounded-full mix-blend-multiply filter blur-3xl opacity-50 animate-pulse-slow animation-delay-2000" />
        <div className="absolute bottom-[-10%] left-1/3 w-[45rem] h-[45rem] bg-chart-4/5 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse-slow animation-delay-4000" />
      </div>

      <Header />

      <main className="container mx-auto px-4 py-8 relative">
        <AnimatePresence mode="wait">
          {stage === "input" && (
            <motion.div
              key="input"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              transition={{ duration: 0.4 }}
              className="max-w-2xl mx-auto"
            >
              <div className="text-center mb-10">
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.2 }}
                  className="inline-block mb-3 px-4 py-1.5 rounded-full bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/20 text-primary font-medium text-sm"
                >
                  AI Course Generator
                </motion.div>
                <h1 className="text-4xl md:text-5xl font-bold font-display mb-4 tracking-tight">
                  <span className="bg-gradient-to-r from-primary via-accent to-chart-4 bg-clip-text text-transparent">
                    Design Your Path
                  </span>
                </h1>
                <p className="text-lg text-muted-foreground max-w-lg mx-auto leading-relaxed">
                  Get a personalized step-by-step learning roadmap tailored to your goals and pace.
                </p>
              </div>

              <Card className="p-8 md:p-10 space-y-8 bg-card/80 backdrop-blur-xl border border-white/10 shadow-2xl relative overflow-hidden rounded-3xl">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-accent/5 pointer-events-none" />

                <div className="space-y-3 relative">
                  <label className="text-sm font-semibold flex items-center gap-2 text-foreground/90">
                    <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                      <Compass className="h-4 w-4" />
                    </div>
                    Technology / Field
                  </label>
                  <div className="relative">
                    <Input
                      placeholder="e.g., React, AI, DevOps, Full Stack Development..."
                      value={technology}
                      onChange={(e) => setTechnology(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleGenerateRoadmap()}
                      className="text-lg py-6 px-5 rounded-xl border-border/50 bg-background/50 focus:bg-background transition-all shadow-sm focus:ring-2 focus:ring-primary/20"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 hidden md:block">
                      <span className="text-xs text-muted-foreground bg-muted/50 px-2 py-1 rounded border border-border/50">Press Enter</span>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground pl-1">
                    Enter any technology, framework, or field you want to master
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative">
                  <div className="space-y-3">
                    <label className="text-sm font-semibold flex items-center gap-2 text-foreground/90">
                      <div className="p-1.5 rounded-lg bg-accent/10 text-accent">
                        <Target className="h-4 w-4" />
                      </div>
                      Current Level
                    </label>
                    <Select value={level} onValueChange={setLevel}>
                      <SelectTrigger className="h-12 rounded-xl border-border/50 bg-background/50 focus:bg-background transition-all">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="beginner">Complete Beginner</SelectItem>
                        <SelectItem value="intermediate">Some Experience</SelectItem>
                        <SelectItem value="advanced">Advanced</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-3">
                    <label className="text-sm font-semibold flex items-center gap-2 text-foreground/90">
                      <div className="p-1.5 rounded-lg bg-chart-4/10 text-chart-4">
                        <Clock className="h-4 w-4" />
                      </div>
                      Weekly Commitment
                    </label>
                    <Select value={timeCommitment} onValueChange={setTimeCommitment}>
                      <SelectTrigger className="h-12 rounded-xl border-border/50 bg-background/50 focus:bg-background transition-all">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">5 hours/week</SelectItem>
                        <SelectItem value="10">10 hours/week</SelectItem>
                        <SelectItem value="20">20 hours/week</SelectItem>
                        <SelectItem value="40">Full-time (40h/week)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button
                  className="w-full h-14 text-lg font-bold bg-gradient-to-r from-primary via-accent to-primary bg-[length:200%_100%] hover:bg-[100%_0] transition-all duration-500 shadow-xl shadow-primary/20 rounded-xl"
                  size="lg"
                  onClick={() => handleGenerateRoadmap()}
                  disabled={!technology.trim()}
                >
                  Generate Roadmap
                </Button>

                <div className="pt-6 border-t border-border/50 relative">
                  <h3 className="font-semibold mb-3 text-sm text-muted-foreground uppercase tracking-wider">Popular Paths</h3>
                  <div className="flex flex-wrap gap-2">
                    {["React", "Node.js", "Python", "AI Engineering", "DevOps", "Full Stack", "Mobile Dev"].map((t) => (
                      <Button
                        key={t}
                        variant="outline"
                        size="sm"
                        onClick={() => setTechnology(t)}
                        className="rounded-full border-border/50 bg-background/30 hover:bg-primary/10 hover:border-primary/30 hover:text-primary transition-all"
                      >
                        {t}
                      </Button>
                    ))}
                  </div>
                </div>

                {assessmentData && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 rounded-xl bg-primary/5 border border-primary/20 relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-20 h-20 bg-primary/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2" />
                    <p className="text-sm relative z-10 flex items-center gap-2">
                      <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse" />
                      <strong>Context from Assessment:</strong> Score {assessmentData.score}% - {assessmentData.suggested_goal}
                    </p>
                  </motion.div>
                )}
              </Card>
            </motion.div>
          )}

          {stage === "loading" && (
            <motion.div
              key="loading"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-2xl mx-auto text-center py-20"
            >
              <div className="relative w-24 h-24 mx-auto mb-8">
                <div className="absolute inset-0 rounded-full border-4 border-muted opacity-20" />
                <div className="absolute inset-0 rounded-full border-4 border-primary border-t-transparent animate-spin" />
                <div className="absolute inset-4 rounded-full bg-primary/10 flex items-center justify-center animate-pulse">
                  <Compass className="h-8 w-8 text-primary" />
                </div>
              </div>
              <h2 className="text-3xl font-bold mb-4 font-display">Crafting Your Roadmap</h2>
              <p className="text-muted-foreground max-w-md mx-auto text-lg">
                Our AI is analyzing {technology} requirements, structuring modules, and curating resources specifically for you...
              </p>
            </motion.div>
          )}

          {stage === "display" && roadmap && (
            <motion.div
              key="display"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="max-w-4xl mx-auto"
            >
              <div className="text-center mb-12">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200, delay: 0.2 }}
                  className="inline-flex items-center justify-center p-3 mb-6 rounded-2xl bg-gradient-to-br from-primary/10 to-accent/10 border border-primary/20 shadow-lg"
                >
                  <Compass className="h-8 w-8 text-primary" />
                </motion.div>

                <h1 className="text-4xl md:text-5xl font-bold font-display mb-4">
                  <span className="bg-gradient-to-r from-primary via-accent to-chart-4 bg-clip-text text-transparent">
                    {technology}
                  </span>{" "}
                  Roadmap
                </h1>
                <p className="text-xl text-muted-foreground max-w-xl mx-auto mb-8">
                  A comprehensive step-by-step guide from {level} to mastery
                </p>

                <div className="inline-flex flex-wrap gap-4 justify-center bg-card/50 backdrop-blur-sm border border-border/50 p-2 rounded-2xl shadow-sm">
                  <span className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-background/50 border border-border/50 text-sm font-medium">
                    📅 {timeCommitment} hrs/week
                  </span>
                  <span className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-background/50 border border-border/50 text-sm font-medium">
                    📚 {roadmap.length} modules
                  </span>
                  <span className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-background/50 border border-border/50 text-sm font-medium">
                    ⏱️ {roadmap.reduce((acc, m) => acc + (m.estimated_hours || m.estimatedHours || 0), 0)} total hours
                  </span>
                </div>
              </div>

              <div className="bg-card/30 backdrop-blur-md rounded-3xl p-6 md:p-10 border border-white/5 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-accent to-chart-4 opacity-50" />
                <RoadmapStepper modules={roadmap} />
              </div>

              <div className="mt-10 flex gap-4 justify-center">
                <Button variant="outline" size="lg" onClick={handleReset} className="h-12 px-6 rounded-xl border-border/50 hover:bg-muted/50">
                  Generate Another
                </Button>
                <Button onClick={handleSave} size="lg" disabled={isSaving} className="h-12 px-8 rounded-xl bg-gradient-to-r from-primary to-accent hover:opacity-90 shadow-lg hover:shadow-primary/25 transition-all">
                  {isSaving ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save & Start Learning"
                  )}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  )
}
