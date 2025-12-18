"use client"

import * as React from "react"
import { useUser } from "@clerk/nextjs" // Import useUser
import { motion } from "framer-motion"
import { Header } from "@/components/layout/header"
import { ProgressChart } from "@/components/dashboard/progress-chart"
import { BadgeDisplay } from "@/components/dashboard/badge-display"
import { StatsGrid } from "@/components/dashboard/stats-grid"
import { CourseContentModal } from "@/components/dashboard/course-content-modal"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Download, Trophy, Award, BookOpen, Clock, Target, Rocket, Pencil } from "lucide-react"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog"

export default function DashboardPage() {
  const handleExportPDF = () => {
    alert("PDF export triggered! (Mock implementation)")
  }

  const { user } = useUser() // Get user from Clerk

  // Get user profile from Clerk
  const userName = user?.fullName || user?.firstName || "User"
  const userEmail = user?.primaryEmailAddress?.emailAddress || ""
  const userAvatar = user?.imageUrl || ""

  // Editable Goal State
  const [currentGoal, setCurrentGoal] = React.useState<string>("")
  const [isEditingGoal, setIsEditingGoal] = React.useState(false)
  const [tempGoal, setTempGoal] = React.useState("")

  // Load goal from localStorage on mount
  React.useEffect(() => {
    const savedGoal = localStorage.getItem('userGoal')
    if (savedGoal) {
      setCurrentGoal(savedGoal)
    }
  }, [])

  const handleSaveGoal = () => {
    if (tempGoal.trim()) {
      setCurrentGoal(tempGoal.trim())
      localStorage.setItem('userGoal', tempGoal.trim())
    }
    setIsEditingGoal(false)
  }

  const handleOpenGoalEdit = () => {
    setTempGoal(currentGoal)
    setIsEditingGoal(true)
  }

  const initials = userName
    .split(" ")
    .map((n) => n[0])
    .join("")

  const [savedRoadmaps, setSavedRoadmaps] = React.useState<any[]>([])
  const [assessmentHistory, setAssessmentHistory] = React.useState<any[]>([]) // Add state
  const [loading, setLoading] = React.useState(true)

  // Progress State
  const [userProgress, setUserProgress] = React.useState<any>({ history: [], stats: {} })
  const [roadmapProgress, setRoadmapProgress] = React.useState<Record<string, number>>({})
  const [completedTopics, setCompletedTopics] = React.useState<Set<string>>(new Set())


  // Modal State
  const [selectedRoadmap, setSelectedRoadmap] = React.useState<any>(null)
  const [isModalOpen, setIsModalOpen] = React.useState(false)

  // Fetch Roadmaps and Progress
  const fetchUserProgress = React.useCallback(async () => {
    try {
      setLoading(true)
      if (!user) return

      // Use actual Clerk user ID for personalized data
      const userId = user.id

      // Parallel fetch
      const [roadmapRes, progressRes, assessmentRes] = await Promise.all([
        fetch(`/api/v1/roadmap/list?userId=${userId}`, {
          headers: { 'Authorization': 'Bearer test-key' }
        }),
        fetch(`/api/v1/progress/${userId}`, {
          headers: { 'Authorization': 'Bearer test-key' }
        }),
        fetch(`/api/v1/agents/assessment/history/${userId}`, {
          headers: { 'Authorization': 'Bearer test-key' }
        })
      ])

      const roadmapData = await roadmapRes.json()
      const progressData = await progressRes.json()

      // DEBUG: Log the responses
      console.log('[Dashboard] Roadmap response status:', roadmapRes.status, 'ok:', roadmapRes.ok)
      console.log('[Dashboard] Roadmap data:', JSON.stringify(roadmapData).substring(0, 200))
      console.log('[Dashboard] roadmapData.roadmaps length:', roadmapData.roadmaps?.length)

      // Check for API errors
      if (!roadmapRes.ok) {
        console.error('[Dashboard] Roadmap API failed:', roadmapRes.status, roadmapData)
      }

      if (assessmentRes && assessmentRes.ok) {
        const assessmentData = await assessmentRes.json()
        console.log('[Dashboard] Assessment data:', assessmentData.history?.length, 'items')
        setAssessmentHistory(assessmentData.history || [])
      } else {
        console.error('[Dashboard] Assessment API failed:', assessmentRes.status)
      }

      // Process roadmaps - check for both success AND data presence
      if (roadmapRes.ok && roadmapData.roadmaps && Array.isArray(roadmapData.roadmaps)) {
        console.log('[Dashboard] Setting savedRoadmaps with', roadmapData.roadmaps.length, 'items')
        setSavedRoadmaps(roadmapData.roadmaps)

        // Process Progress Data - handle multiple response formats:
        // 1. Direct Firestore: { history: [], stats: {} }
        // 2. Backend agent: { agent_output: { payload: { history: [], stats: {} } } }
        // 3. Legacy: { payload: { history: [], stats: {} } }
        const progressPayload = progressData.agent_output?.payload
          || progressData.payload
          || (progressData.history ? progressData : { history: [], stats: {} })

        console.log('[Dashboard] Progress payload:', JSON.stringify(progressPayload).substring(0, 200))
        setUserProgress(progressPayload)

        // Create set of completed topics for fast lookup (normalize strings for matching)
        // STRICT ALPHANUMERIC ONLY to ensure perfect matching
        const normalizeString = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

        const completedSet = new Set<string>()

        // Populate from history
        if (progressPayload.history) {
          progressPayload.history.forEach((item: any) => {
            if (item.item_type === 'lesson') {
              // Add all possible matching formats for the completed topic
              if (item.title) {
                const normalized = normalizeString(item.title)
                const slug = item.title.toLowerCase().replace(/\s+/g, '-')
                completedSet.add(normalized)
                completedSet.add(item.title)
                completedSet.add(item.title.toLowerCase())
                completedSet.add(slug)
              }
              // Add ID-based completions (for backend consistency)
              if (item.item_id) {
                completedSet.add(item.item_id)
              }
            }
          })
        }

        // Merge with any locally marked topics that might not be in history yet (optimistic updates)
        // This prevents flickering if the API is slow to index the new completion
        // Merge with any locally marked topics that might not be in history yet (optimistic updates)
        // This prevents flickering if the API is slow to index the new completion
        setCompletedTopics(prev => {
          // Merge server source of truth with local optimistic updates
          // This ensures that topics we just clicked don't disappear while backend syncs
          const mergedSet = new Set([...completedSet, ...prev])

          // Calculate % for each roadmap using the MERGED set (Source of Truth)
          const progressMap: Record<string, number> = {}
          roadmapData.roadmaps.forEach((map: any) => {
            let totalTopics = 0
            let completedCount = 0

            if (map.modules) {
              map.modules.forEach((mod: any) => {
                if (mod.topics) {
                  mod.topics.forEach((topic: string) => {
                    totalTopics++
                    const normalizedTopic = normalizeString(topic)
                    const slug = topic.toLowerCase().replace(/\s+/g, '-')

                    // Check against merged set using robust matching (including slug for backend consistency)
                    if (mergedSet.has(normalizedTopic) ||
                      mergedSet.has(topic) ||
                      mergedSet.has(topic.toLowerCase()) ||
                      mergedSet.has(slug)) {
                      completedCount++
                    }
                  })
                }
              })
            }

            progressMap[map.id] = totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0
          })

          // Update the progress map state here to ensure it uses the merged data
          setRoadmapProgress(progressMap)

          return mergedSet
        })

      }
    } catch (err) {
      console.error("Failed to fetch dashboard data", err)
    } finally {
      setLoading(false)
    }
  }, [user])

  // Calculate weekly activity
  const weeklyActivity = React.useMemo(() => {
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date()
      d.setDate(d.getDate() - (6 - i))
      return d
    })

    return last7Days.map(date => {
      const dayName = date.toLocaleDateString('en-US', { weekday: 'short' })
      const dateString = date.toISOString().split('T')[0]

      const count = userProgress.history?.filter((item: any) =>
        item.completed_at?.startsWith(dateString)
      ).length || 0

      return {
        day: dayName,
        progress: count
      }
    })
  }, [userProgress])

  React.useEffect(() => {
    if (user) {
      fetchUserProgress()
    } else {
      setLoading(false)
    }
  }, [user, fetchUserProgress])

  const handleOpenCourse = (roadmap: any) => {
    setSelectedRoadmap(roadmap)
    setIsModalOpen(true)
  }

  const handleStartLearning = (topic: string, context: string) => {
    window.location.href = `/lesson/l1?topic=${encodeURIComponent(topic)}&context=${encodeURIComponent(context)}`
  }

  const handleDeleteRoadmap = async (roadmapId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm("Are you sure you want to delete this roadmap? This action cannot be undone.")) return

    try {
      const response = await fetch(`/api/v1/roadmap/delete?roadmapId=${roadmapId}&userId=${user!.id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        setSavedRoadmaps(prev => prev.filter(map => map.id !== roadmapId))
        const { [roadmapId]: deleted, ...rest } = roadmapProgress
        setRoadmapProgress(rest)
      } else {
        alert("Failed to delete roadmap")
      }
    } catch (error) {
      console.error("Error deleting roadmap:", error)
      alert("Error deleting roadmap")
    }
  }

  // Calculate stats for grid
  const totalPlannedHours = savedRoadmaps.reduce((acc, map) => {
    const mapHours = map.modules?.reduce((mAcc: number, m: any) => mAcc + (m.estimated_hours || m.estimatedHours || 0), 0) || 0
    return acc + mapHours
  }, 0)

  // Calculate total completion average
  const totalCompletionXYZ = Object.values(roadmapProgress).reduce((a, b) => a + b, 0)
  const averageCompletion = savedRoadmaps.length > 0 ? Math.round(totalCompletionXYZ / savedRoadmaps.length) : 0

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-0 -left-4 w-96 h-96 bg-primary/10 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-pulse-slow" />
        <div className="absolute top-0 -right-4 w-96 h-96 bg-accent/10 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-pulse-slow animation-delay-2000" />
        <div className="absolute -bottom-8 left-1/2 w-96 h-96 bg-chart-4/10 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-pulse-slow animation-delay-4000" />
      </div>

      <Header />

      <main className="container mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="max-w-7xl mx-auto space-y-8"
        >
          {/* Profile Header - Premium Glassmorphism Design */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="relative group"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-primary/20 via-accent/20 to-chart-4/20 rounded-3xl blur-xl opacity-60 group-hover:opacity-80 transition-opacity duration-500" />
            <div className="relative flex flex-col md:flex-row items-center md:items-start gap-8 p-8 rounded-3xl bg-card/80 backdrop-blur-xl border border-white/10 shadow-2xl">
              {/* Avatar with animated ring */}
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-r from-primary via-accent to-chart-4 rounded-full blur-md opacity-75 animate-pulse-slow" />
                <Avatar className="relative h-28 w-28 ring-4 ring-white/20 shadow-2xl">
                  <AvatarImage src={userAvatar} className="object-cover" />
                  <AvatarFallback className="text-3xl font-bold bg-gradient-to-br from-primary via-accent to-chart-4 text-white">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                {/* Online indicator */}
                <div className="absolute bottom-1 right-1 w-5 h-5 bg-green-500 rounded-full border-4 border-card shadow-lg" />
              </div>

              <div className="flex-1 text-center md:text-left">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div>
                    <motion.p
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3 }}
                      className="text-sm text-muted-foreground mb-1"
                    >
                      Welcome back 👋
                    </motion.p>
                    <h1 className="text-4xl font-bold font-display mb-2">
                      <span className="bg-gradient-to-r from-primary via-accent to-chart-4 bg-clip-text text-transparent drop-shadow-sm">
                        {userName}
                      </span>
                    </h1>
                    <p className="text-muted-foreground mb-4 flex items-center gap-2 justify-center md:justify-start">
                      <span className="inline-block w-2 h-2 bg-primary rounded-full" />
                      {userEmail}
                    </p>
                    {currentGoal ? (
                      <motion.div
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={handleOpenGoalEdit}
                        className="cursor-pointer"
                      >
                        <Badge className="bg-gradient-to-r from-primary via-accent to-chart-4 text-white shadow-lg px-4 py-1.5 text-sm">
                          <Trophy className="h-4 w-4 mr-2" />
                          Goal: {currentGoal}
                          <Pencil className="h-3 w-3 ml-2 opacity-70" />
                        </Badge>
                      </motion.div>
                    ) : (
                      <motion.div
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleOpenGoalEdit}
                          className="border-primary/30 text-primary hover:bg-primary/10"
                        >
                          <Target className="h-4 w-4 mr-2" />
                          Set Your Goal
                        </Button>
                      </motion.div>
                    )}
                  </div>
                  {/* Quick Stats Mini Cards */}
                  <div className="flex gap-3 mt-4 md:mt-0">
                    <div className="px-4 py-2 rounded-xl bg-primary/10 border border-primary/20 text-center">
                      <p className="text-2xl font-bold text-primary">{savedRoadmaps.length}</p>
                      <p className="text-xs text-muted-foreground">Paths</p>
                    </div>
                    <div className="px-4 py-2 rounded-xl bg-accent/10 border border-accent/20 text-center">
                      <p className="text-2xl font-bold text-accent">{averageCompletion}%</p>
                      <p className="text-xs text-muted-foreground">Progress</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Active Learning Paths Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold font-display flex items-center gap-3">
                <div className="p-2 rounded-xl bg-gradient-to-br from-primary to-accent">
                  <Rocket className="h-5 w-5 text-white" />
                </div>
                Active Learning Paths
              </h2>
              <Button
                variant="ghost"
                size="sm"
                className="text-primary hover:text-primary/80"
                onClick={() => window.location.href = "/roadmap"}
              >
                + Add New
              </Button>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-16">
                <div className="flex flex-col items-center gap-4">
                  <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
                  <p className="text-muted-foreground">Loading your learning paths...</p>
                </div>
              </div>
            ) : savedRoadmaps.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {savedRoadmaps.map((map, index) => {
                  const progress = roadmapProgress[map.id] || 0
                  const gradients = [
                    "from-primary/5 to-accent/5 hover:from-primary/10 hover:to-accent/10",
                    "from-chart-4/5 to-chart-3/5 hover:from-chart-4/10 hover:to-chart-3/10",
                    "from-accent/5 to-chart-4/5 hover:from-accent/10 hover:to-chart-4/10",
                    "from-chart-3/5 to-primary/5 hover:from-chart-3/10 hover:to-primary/10"
                  ]
                  return (
                    <motion.div
                      key={map.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.1 * index }}
                      whileHover={{ y: -4, transition: { duration: 0.2 } }}
                    >
                      <Card
                        className={`relative overflow-hidden p-6 cursor-pointer flex flex-col justify-between bg-gradient-to-br ${gradients[index % 4]} border-white/10 backdrop-blur-sm shadow-lg hover:shadow-xl transition-all duration-300 group`}
                        onClick={() => handleOpenCourse(map)}
                      >
                        {/* Decorative gradient orb */}
                        <div className="absolute -top-12 -right-12 w-32 h-32 bg-gradient-to-br from-primary/20 to-accent/20 rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                        <div className="relative">
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <h3 className="font-bold text-xl mb-1 group-hover:text-primary transition-colors">{map.technology}</h3>
                              <p className="text-sm text-muted-foreground capitalize flex items-center gap-2">
                                <span className={`inline-block w-2 h-2 rounded-full ${map.level === 'beginner' ? 'bg-green-500' : map.level === 'intermediate' ? 'bg-yellow-500' : 'bg-red-500'}`} />
                                {map.level} Level
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge
                                variant={map.status === 'active' ? 'default' : 'secondary'}
                                className={map.status === 'active' ? 'bg-green-500/10 text-green-600 border-green-500/20' : ''}
                              >
                                {map.status || 'Active'}
                              </Badge>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 -mr-2"
                                onClick={(e: React.MouseEvent) => handleDeleteRoadmap(map.id, e)}
                                title="Delete Roadmap"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /><line x1="10" x2="10" y1="11" y2="17" /><line x1="14" x2="14" y1="11" y2="17" /></svg>
                              </Button>
                            </div>
                          </div>

                          <div className="space-y-3 mb-6">
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Progress</span>
                              <span className="font-semibold text-primary">{progress}%</span>
                            </div>
                            <div className="relative">
                              <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${progress}%` }}
                                  transition={{ duration: 1, delay: 0.2 + index * 0.1, ease: "easeOut" }}
                                  className="h-full bg-gradient-to-r from-primary to-accent rounded-full relative"
                                >
                                  <div className="absolute inset-0 bg-white/20 animate-pulse" />
                                </motion.div>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-sm text-muted-foreground mb-4">
                          <span className="flex items-center gap-1.5">
                            <BookOpen className="h-4 w-4" />
                            {map.modules?.length || 0} Modules
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Clock className="h-4 w-4" />
                            {Math.round(totalPlannedHours / savedRoadmaps.length)} Hours
                          </span>
                        </div>

                        <Button
                          className="w-full bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white shadow-lg group-hover:shadow-xl transition-all"
                          onClick={(e: React.MouseEvent) => {
                            e.stopPropagation();
                            handleOpenCourse(map)
                            // Recalculate progress for the selected roadmap
                            if (selectedRoadmap && user) {
                              // Refresh all data to ensure consistency with backend
                              fetchUserProgress()
                            }
                          }}
                        >
                          <Rocket className="h-4 w-4 mr-2" />
                          Continue Learning
                        </Button>
                      </Card>
                    </motion.div>
                  )
                })}
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                <Card className="p-12 text-center bg-gradient-to-br from-muted/30 to-muted/10 border-dashed border-2 border-muted-foreground/20">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                    <Rocket className="h-8 w-8 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">Start Your Learning Journey</h3>
                  <p className="text-muted-foreground mb-6">Create your first personalized learning roadmap</p>
                  <Button
                    className="bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white shadow-lg"
                    onClick={() => window.location.href = "/roadmap"}
                  >
                    <Rocket className="h-4 w-4 mr-2" />
                    Create Roadmap
                  </Button>
                </Card>
              </motion.div>
            )}
          </motion.div>

          {/* Recent Assessments */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold font-display flex items-center gap-3">
                <div className="p-2 rounded-xl bg-gradient-to-br from-chart-3 to-chart-4">
                  <Award className="h-5 w-5 text-white" />
                </div>
                Recent Assessments
              </h2>
              <Button
                variant="ghost"
                size="sm"
                className="text-primary hover:text-primary/80"
                onClick={() => window.location.href = "/assessment"}
              >
                Take Quiz →
              </Button>
            </div>

            {assessmentHistory.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {assessmentHistory.map((assessment, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 * i }}
                    whileHover={{ scale: 1.02 }}
                  >
                    <Card className="p-5 flex items-center justify-between bg-gradient-to-br from-card to-card/50 border-white/10 backdrop-blur-sm hover:shadow-lg transition-all group">
                      <div className="flex-1 min-w-0 mr-4">
                        <h3 className="font-semibold line-clamp-1 group-hover:text-primary transition-colors" title={assessment.topic}>
                          {assessment.topic}
                        </h3>
                        <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
                          <Clock className="h-3.5 w-3.5" />
                          {new Date(assessment.created_at || assessment.timestamp).toLocaleDateString()}
                        </p>
                      </div>
                      <div className={`flex items-center justify-center w-14 h-14 rounded-xl ${assessment.score >= 70 ? 'bg-green-500/10' : 'bg-orange-500/10'}`}>
                        <span className={`text-xl font-bold ${assessment.score >= 70 ? 'text-green-500' : 'text-orange-500'}`}>
                          {assessment.score}%
                        </span>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </div>
            ) : (
              <Card className="p-8 text-center bg-gradient-to-br from-muted/30 to-muted/10 border-dashed border-2 border-muted-foreground/20">
                <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-gradient-to-br from-chart-3/20 to-chart-4/20 flex items-center justify-center">
                  <Award className="h-7 w-7 text-chart-3" />
                </div>
                <p className="text-muted-foreground mb-4">Test your knowledge with a quiz</p>
                <Button
                  variant="outline"
                  className="border-primary/30 hover:bg-primary/10"
                  onClick={() => window.location.href = "/assessment"}
                >
                  Take a Quiz
                </Button>
              </Card>
            )}
          </motion.div>

          {/* Stats Grid */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <StatsGrid stats={[
              { label: "Active Roadmaps", value: savedRoadmaps.length.toString(), icon: Trophy, color: "from-primary to-accent" },
              { label: "Modules Completed", value: userProgress.stats?.lessons?.toString() || "0", icon: BookOpen, color: "from-accent to-chart-4" },
              { label: "Planned Hours", value: totalPlannedHours.toString(), icon: Clock, color: "from-chart-4 to-chart-3" },
              { label: "Avg. Completion", value: `${averageCompletion}%`, icon: Target, color: "from-chart-3 to-primary" },
            ]} />
          </motion.div>

          {/* Progress & Badges */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-6"
          >
            <div className="lg:col-span-2">
              <ProgressChart
                data={weeklyActivity}
                title="Learning Activity"
                description="Lessons completed over the last 7 days"
                unit=""
              />
            </div>
            <div>
              <BadgeDisplay
                stats={{
                  ...userProgress.stats,
                  quizzes: assessmentHistory.length // Add quiz count from assessments
                }}
                roadmapCount={savedRoadmaps.length}
              />
            </div>
          </motion.div>
        </motion.div>
      </main>

      {/* Course Content Modal */}
      <CourseContentModal
        roadmap={selectedRoadmap}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onStartLearning={handleStartLearning}
        completedTopics={completedTopics}
        onTopicComplete={(topic) => {
          // STRICT ALPHANUMERIC ONLY - same as fetchUserProgress to ensure consistent matching
          const normalizeString = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
          const normalized = normalizeString(topic)
          // Also create slug format to match what's stored in backend (item_id format)
          const slug = topic.toLowerCase().replace(/\s+/g, '-')

          // Add topic to completed set optimistically with ALL possible matching formats
          setCompletedTopics(prev => new Set([...prev, topic, topic.toLowerCase(), normalized, slug]))

          // Optimistically recalculate progress for the selected roadmap
          if (selectedRoadmap) {
            const newCompletedSet = new Set([...completedTopics, topic, topic.toLowerCase(), normalized, slug])
            let totalTopics = 0
            let completedCount = 0

            selectedRoadmap.modules?.forEach((mod: any) => {
              mod.topics?.forEach((t: string) => {
                totalTopics++
                const tNorm = normalizeString(t)
                const tSlug = t.toLowerCase().replace(/\s+/g, '-')
                // Check all possible matching formats
                const isMatch = newCompletedSet.has(t) ||
                  newCompletedSet.has(t.toLowerCase()) ||
                  newCompletedSet.has(tNorm) ||
                  newCompletedSet.has(tSlug)

                if (isMatch) {
                  completedCount++
                }
              })
            })

            setRoadmapProgress(prev => ({
              ...prev,
              [selectedRoadmap.id]: totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0
            }))
          }

          // Refresh all data from backend (non-blocking)
          if (user) {
            // Small delay to allow backend to index/write if needed
            setTimeout(() => fetchUserProgress(), 500)
          }
        }}

      />

      {/* Goal Editing Dialog */}
      <Dialog open={isEditingGoal} onOpenChange={setIsEditingGoal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" />
              {currentGoal ? 'Edit Your Goal' : 'Set Your Learning Goal'}
            </DialogTitle>
            <DialogDescription>
              What do you want to become? This helps us personalize your learning journey.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Input
              placeholder="e.g., Full Stack Developer, Data Scientist, ML Engineer..."
              value={tempGoal}
              onChange={(e) => setTempGoal(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveGoal()}
              className="w-full"
              autoFocus
            />
            <div className="flex flex-wrap gap-2">
              <p className="text-xs text-muted-foreground w-full mb-1">Popular choices:</p>
              {['Full Stack Developer', 'Frontend Developer', 'Backend Developer', 'Data Scientist', 'ML Engineer', 'DevOps Engineer', 'Mobile Developer', 'Cloud Architect'].map((goal) => (
                <Button
                  key={goal}
                  variant="outline"
                  size="sm"
                  className="text-xs h-7"
                  onClick={() => setTempGoal(goal)}
                >
                  {goal}
                </Button>
              ))}
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={handleSaveGoal} disabled={!tempGoal.trim()}>
              <Trophy className="h-4 w-4 mr-2" />
              Save Goal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
