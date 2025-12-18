"use client"

import { useState, useEffect, use } from "react"
import { useUser } from "@clerk/nextjs"
import { motion } from "framer-motion"
import { Header } from "@/components/layout/header"
import { LessonPlayer } from "@/components/lesson/lesson-player"
import { NotesPanel } from "@/components/lesson/notes-panel"
import { ResourceList } from "@/components/lesson/resource-list"
import { ChatWidget } from "@/components/chat/chat-widget"
import { mockLessonContent } from "@/lib/mocks/lessons"
import { Badge } from "@/components/ui/badge"
import { Loader2 } from "lucide-react"

export default function LessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = use(params)
  const { user } = useUser()
  const [loading, setLoading] = useState(true)
  const [lesson, setLesson] = useState<typeof mockLessonContent | null>(null)
  const [chatOpen, setChatOpen] = useState(false)
  const [originalTopic, setOriginalTopic] = useState<string>("") // Store original topic for progress tracking

  useEffect(() => {
    const fetchLesson = async () => {
      try {
        setLoading(true)
        const searchParams = new URLSearchParams(window.location.search)
        const topic = searchParams.get("topic") || lessonId
        const context = searchParams.get("context") || ""
        setOriginalTopic(topic) // Save original topic for progress tracking

        const response = await fetch("/api/v1/agents/lesson", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topic, context })
        })

        if (!response.ok) throw new Error("Failed to load lesson")

        const data = await response.json()

        // Map backend response to UI structure
        // data is { agent_output: { payload: { title, items, ... }, sources: [...] } }
        let lessonData = data.payload || {}
        let sources = data.sources || []

        if (data.agent_output) {
          lessonData = data.agent_output.payload || {}
          sources = data.agent_output.sources || []
        }

        // Handle raw_response if schema validation failed backend-side
        if (!lessonData.title && lessonData.raw_response) {
          try {
            // Clean markdown code blocks if present
            const cleanJson = lessonData.raw_response
              .replace(/^\s*```json\s*/, '')  // Remove start block with optional whitespace
              .replace(/^\s*```\s*/, '')      // Remove start block without json tag
              .replace(/\s*```\s*$/, '')      // Remove end block with optional whitespace
              .trim()                         // Trim any remaining whitespace
            lessonData = JSON.parse(cleanJson);
          } catch (e) {
            console.error("Failed to parse raw_response", e);
          }
        }


        // Find video
        const videoItem = lessonData.items?.find((item: any) => item.type === 'video')

        // Concatenate text for notes (Allow 'text', 'code', 'reading') - filter out null content
        let notesContent = lessonData.items
          ?.filter((item: any) => (item.type === 'text' || item.type === 'code' || item.type === 'reading') && item.content)
          .map((item: any) => {
            if (item.type === 'code') return `\n\`\`\`${item.language || ''}\n${item.content}\n\`\`\`\n`
            return item.content
          })
          .filter((content: any) => content) // Remove any null/undefined from map
          .join('\n\n')

        // Fallback to structured notes if items are empty
        if (!notesContent && lessonData.notes) {
          const { summary, bullets, code_snippets } = lessonData.notes
          notesContent = ''
          if (summary) notesContent += `### Summary\n${summary}\n\n`
          if (bullets && bullets.length) notesContent += `### Key Points\n${bullets.map((b: string) => `- ${b}`).join('\n')}\n\n`
          if (code_snippets && code_snippets.length) {
            notesContent += `### Code Examples\n`
            code_snippets.forEach((snippet: any) => {
              notesContent += `\n\`\`\`${snippet.language || ''}\n${snippet.code}\n\`\`\`\n`
            })
          }
        }

        // Try to extract from raw_response if still no content
        if (!notesContent && lessonData.raw_response) {
          notesContent = "Content is being processed. Please refresh the page."
        }

        const aiNotes = notesContent || "No notes available for this lesson."

        // Extract YouTube ID from URL using robust matching
        const videoUrl = videoItem?.url || ""
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/
        const match = videoUrl.match(regExp)
        const videoId = (match && match[2].length === 11) ? match[2] : ""

        setLesson({
          title: lessonData.title || topic,
          videoId: videoId,
          resources: sources,
          aiNotes: aiNotes
        })
      } catch (error) {
        console.error("Lesson load error:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchLesson()
  }, [lessonId])

  const [completed, setCompleted] = useState(false)
  const [isMarking, setIsMarking] = useState(false)

  const handleComplete = async () => {
    setIsMarking(true)
    try {
      // Call backend to update progress
      const response = await fetch("/api/v1/progress/update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer test-key"
        },
        body: JSON.stringify({
          user_id: user!.id,
          item_type: "lesson",
          item_id: lessonId,
          title: originalTopic || lesson?.title || "Unknown Lesson", // Use original topic for matching
          completed_at: new Date().toISOString()
        })
      })

      const data = await response.json()
      console.log("📝 Mark complete response:", data)

      if (!response.ok) {
        console.error("Failed to mark complete:", data)
      }

      setCompleted(true)
    } catch (err) {
      console.error("Failed to mark complete", err)
    } finally {
      setIsMarking(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center py-32">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-0 -left-4 w-96 h-96 bg-primary/10 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-pulse-slow" />
        <div className="absolute bottom-0 -right-4 w-96 h-96 bg-accent/10 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-pulse-slow animation-delay-2000" />
      </div>

      <Header />

      <main className="container mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-7xl mx-auto"
        >
          {/* Header Section */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 bg-card/50 backdrop-blur-sm p-6 rounded-2xl border border-white/10 shadow-lg">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20">
                <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 px-3 py-1">
                  Topic
                </Badge>
              </div>
              <h1 className="text-2xl md:text-3xl font-bold font-display bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/70">
                {lesson?.title}
              </h1>
            </div>

            <button
              onClick={handleComplete}
              disabled={completed || isMarking}
              className={`px-6 py-2.5 rounded-xl font-medium transition-all duration-300 flex items-center gap-2 shadow-md ${completed
                ? "bg-green-500/10 text-green-600 border border-green-500/20 cursor-default"
                : "bg-gradient-to-r from-primary to-accent text-white hover:shadow-lg hover:scale-105 active:scale-95"
                }`}
            >
              {isMarking ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {completed ? "Completed ✅" : "Mark as Complete"}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-8">
              {/* Video Section */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="rounded-3xl overflow-hidden shadow-2xl ring-1 ring-white/10 bg-black/50 backdrop-blur-xl"
              >
                {lesson?.videoId ? (
                  <LessonPlayer videoId={lesson.videoId} />
                ) : (
                  <div className="p-12 text-center flex flex-col items-center justify-center min-h-[400px]">
                    <div className="w-16 h-16 rounded-full bg-muted/20 flex items-center justify-center mb-4">
                      <Loader2 className="h-8 w-8 text-muted-foreground animate-spin-slow" />
                    </div>
                    <p className="text-muted-foreground">Video content is unavailable</p>
                  </div>
                )}
              </motion.div>

              <div className="bg-card/30 backdrop-blur-md rounded-2xl border border-white/5 p-6 shadow-xl">
                <ResourceList resources={lesson?.resources || []} />
              </div>
            </div>

            <div className="space-y-6">
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-card/50 backdrop-blur-xl rounded-2xl border border-white/10 shadow-xl overflow-hidden"
              >
                <div className="p-1">
                  <NotesPanel notes={lesson?.aiNotes || ""} />
                </div>
              </motion.div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setChatOpen(true)}
                className="w-full p-4 rounded-xl bg-gradient-to-r from-primary via-accent to-chart-4 text-white font-bold shadow-lg hover:shadow-primary/25 transition-all flex items-center justify-center gap-2 group"
              >
                <span className="bg-white/20 p-1.5 rounded-lg group-hover:rotate-12 transition-transform">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z" /></svg>
                </span>
                Ask AI Assistant
              </motion.button>
            </div>
          </div>
        </motion.div>
      </main>

      <ChatWidget
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        lessonId={lessonId}
        lessonTitle={lesson?.title}
        lessonContent={lesson?.aiNotes}
      />
    </div>
  )
}
