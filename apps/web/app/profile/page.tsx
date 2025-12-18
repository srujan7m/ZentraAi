"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Header } from "@/components/layout/header"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Trophy, Clock, Target, TrendingUp, Award, Zap } from "lucide-react"
import type { UserProfile, UserBadge } from "@/lib/types"

// Mock user data
const mockProfile: UserProfile = {
    userId: "user123",
    name: "Alex Johnson",
    email: "alex.johnson@example.com",
    avatar: "",
    badges: [
        { badgeId: "1", name: "First Lesson", description: "Completed your first lesson", earnedAt: Date.now() - 86400000, icon: "🎓", category: "learning" },
        { badgeId: "2", name: "Week Streak", description: "7 days learning streak", earnedAt: Date.now() - 172800000, icon: "🔥", category: "streak" },
        { badgeId: "3", name: "Quiz Master", description: "Scored 90%+ on 3 quizzes", earnedAt: Date.now() - 259200000, icon: "🏆", category: "achievement" },
        { badgeId: "4", name: "Interview Ready", description: "Completed 5 mock interviews", earnedAt: Date.now() - 345600000, icon: "💼", category: "achievement" },
    ],
    stats: {
        completedQuizzes: 12,
        totalScore: 87,
        videoHoursWatched: 24,
        interviewsPracticed: 5,
        currentStreak: 7,
        totalLearningHours: 36
    },
    completedModules: ["react-basics", "js-advanced", "node-fundamentals"],
    currentGoal: "Full Stack Developer"
}

export default function ProfilePage() {
    const [profile] = useState<UserProfile>(mockProfile)

    const stats = [
        { icon: Trophy, label: "Total Score", value: `${profile.stats.totalScore}%`, color: "text-yellow-500" },
        { icon: Clock, label: "Learning Hours", value: profile.stats.totalLearningHours, color: "text-blue-500" },
        { icon: Target, label: "Quizzes Completed", value: profile.stats.completedQuizzes, color: "text-green-500" },
        { icon: Zap, label: "Current Streak", value: `${profile.stats.currentStreak} days`, color: "text-orange-500" },
    ]

    return (
        <div className="min-h-screen bg-background">
            <Header />

            <main className="container mx-auto px-4 py-8">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="max-w-5xl mx-auto"
                >
                    {/* Header */}
                    <div className="flex flex-col md:flex-row items-center md:items-start gap-6 mb-8 p-8 rounded-2xl bg-card border border-border">
                        <Avatar className="h-24 w-24">
                            <AvatarImage src={profile.avatar} />
                            <AvatarFallback className="text-2xl bg-gradient-to-br from-primary to-accent text-primary-foreground">
                                {profile.name.split(' ').map(n => n[0]).join('')}
                            </AvatarFallback>
                        </Avatar>

                        <div className="flex-1 text-center md:text-left">
                            <h1 className="text-3xl font-bold mb-2">{profile.name}</h1>
                            <p className="text-muted-foreground mb-4">{profile.email}</p>
                            {profile.currentGoal && (
                                <Badge className="bg-gradient-to-r from-primary to-accent">
                                    🎯 Goal: {profile.currentGoal}
                                </Badge>
                            )}
                        </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                        {stats.map((stat, idx) => (
                            <motion.div
                                key={stat.label}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.1 }}
                            >
                                <Card className="p-6 text-center hover:shadow-lg transition-shadow">
                                    <stat.icon className={`h-8 w-8 mx-auto mb-2 ${stat.color}`} />
                                    <p className="text-2xl font-bold mb-1">{stat.value}</p>
                                    <p className="text-sm text-muted-foreground">{stat.label}</p>
                                </Card>
                            </motion.div>
                        ))}
                    </div>

                    {/* Badges */}
                    <div className="mb-8">
                        <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                            <Award className="h-6 w-6 text-primary" />
                            Achievement Badges
                        </h2>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {profile.badges.map((badge, idx) => (
                                <motion.div
                                    key={badge.badgeId}
                                    initial={{ opacity: 0, scale: 0.8 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ delay: 0.4 + idx * 0.05 }}
                                    className="p-6 rounded-xl bg-card border border-border hover:border-primary/50 transition-all text-center"
                                >
                                    <div className="text-4xl mb-2">{badge.icon}</div>
                                    <h3 className="font-semibold mb-1">{badge.name}</h3>
                                    <p className="text-xs text-muted-foreground mb-2">{badge.description}</p>
                                    <Badge variant="secondary" className="text-xs">
                                        {badge.category}
                                    </Badge>
                                </motion.div>
                            ))}
                        </div>
                    </div>

                    {/* Progress */}
                    <div>
                        <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                            <TrendingUp className="h-6 w-6 text-primary" />
                            Learning Progress
                        </h2>
                        <Card className="p-6">
                            <div className="space-y-4">
                                <div>
                                    <div className="flex justify-between mb-2">
                                        <span className="text-sm font-medium">Overall Progress</span>
                                        <span className="text-sm text-muted-foreground">{profile.stats.totalScore}%</span>
                                    </div>
                                    <Progress value={profile.stats.totalScore} />
                                </div>
                                <div>
                                    <div className="flex justify-between mb-2">
                                        <span className="text-sm font-medium">Video Completion</span>
                                        <span className="text-sm text-muted-foreground">{profile.stats.videoHoursWatched}h watched</span>
                                    </div>
                                    <Progress value={(profile.stats.videoHoursWatched / 50) * 100} />
                                </div>
                                <div>
                                    <div className="flex justify-between mb-2">
                                        <span className="text-sm font-medium">Interview Practice</span>
                                        <span className="text-sm text-muted-foreground">{profile.stats.interviewsPracticed} sessions</span>
                                    </div>
                                    <Progress value={(profile.stats.interviewsPracticed / 10) * 100} />
                                </div>
                            </div>
                        </Card>
                    </div>
                </motion.div>
            </main>
        </div>
    )
}
