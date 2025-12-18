"use client"

import { motion } from "framer-motion"
import Link from "next/link"
import {
    Video,
    Target,
    GraduationCap,
    MessageSquare,
    Trophy,
    Sparkles,
    TrendingUp,
    Users
} from "lucide-react"

const features = [
    {
        icon: Video,
        title: "Space - AI Video Learning",
        description: "Learn from YouTube videos with an AI companion that understands the content and helps you master concepts faster.",
        href: "/space",
        gradient: "from-purple-500 to-pink-500",
        badge: "Main Feature"
    },
    {
        icon: Target,
        title: "Mock Interviews",
        description: "Practice with AI-powered interviews. Upload job descriptions, record with camera, and get detailed feedback on communication, technical skills, and confidence.",
        href: "/interview",
        gradient: "from-blue-500 to-cyan-500",
        badge: "Main Feature"
    },
    {
        icon: GraduationCap,
        title: "Adaptive Assessment",
        description: "Take skill assessments that adapt to your level. Questions generated based on your badges, past quizzes, and learning goals.",
        href: "/assessment",
        gradient: "from-orange-500 to-red-500",
        badge: null
    },
    {
        icon: Sparkles,
        title: "AI-Powered Roadmaps",
        description: "Get personalized learning paths based on what you've completed and what you want to learn. Clear, crisp, and reason-driven recommendations.",
        href: "/roadmap",
        gradient: "from-green-500 to-emerald-500",
        badge: null
    },
    {
        icon: MessageSquare,
        title: "24/7 Doubt Assistant",
        description: "Stuck on a concept? Ask our AI assistant anytime. Get instant, contextual answers with code examples and explanations.",
        href: "/lesson/sample",
        gradient: "from-yellow-500 to-amber-500",
        badge: null
    },
    {
        icon: Trophy,
        title: "Achievement Badges",
        description: "Earn cryptographically signed badges as you progress. Show your achievements with verified credentials.",
        href: "/dashboard",
        gradient: "from-purple-500 to-indigo-500",
        badge: null
    },
    {
        icon: TrendingUp,
        title: "Progress Tracking",
        description: "Visualize your learning journey with detailed analytics, completion rates, and skill development charts.",
        href: "/dashboard",
        gradient: "from-pink-500 to-rose-500",
        badge: null
    },
    {
        icon: Users,
        title: "Live Lessons",
        description: "Access curated video lessons with AI-generated notes, summaries, and practice questions tailored to your level.",
        href: "/lesson/sample",
        gradient: "from-teal-500 to-cyan-500",
        badge: null
    }
]

export function AllFeaturesSection() {
    return (
        <section className="py-20 bg-muted/30">
            <div className="container mx-auto px-4">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    className="text-center mb-12"
                >
                    <h2 className="text-3xl md:text-4xl font-bold mb-4">
                        Everything You Need to{" "}
                        <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                            Excel
                        </span>
                    </h2>
                    <p className="text-muted-foreground max-w-2xl mx-auto">
                        Our AI-powered platform provides comprehensive tools to accelerate your learning journey and career growth
                    </p>
                </motion.div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {features.map((feature, idx) => (
                        <motion.div
                            key={feature.title}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: idx * 0.05 }}
                        >
                            <Link href={feature.href}>
                                <div className="group relative h-full p-6 rounded-2xl bg-card border border-border hover:border-primary/50 hover:shadow-xl hover:shadow-primary/5 transition-all cursor-pointer overflow-hidden">
                                    {/* Gradient Background on Hover */}
                                    <div className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-5 transition-opacity`} />

                                    {/* Badge */}
                                    {feature.badge && (
                                        <div className="absolute top-4 right-4">
                                            <span className="text-xs px-2 py-1 rounded-full bg-gradient-to-r from-primary to-accent text-primary-foreground font-medium">
                                                {feature.badge}
                                            </span>
                                        </div>
                                    )}

                                    {/* Icon */}
                                    <div className={`relative h-12 w-12 mb-4 rounded-xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                                        <feature.icon className="h-6 w-6 text-white" />
                                    </div>

                                    {/* Content */}
                                    <h3 className="font-semibold text-lg mb-2 group-hover:text-primary transition-colors">
                                        {feature.title}
                                    </h3>
                                    <p className="text-sm text-muted-foreground">
                                        {feature.description}
                                    </p>

                                    {/* Hover Arrow */}
                                    <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                                            <span className="text-primary">→</span>
                                        </div>
                                    </div>
                                </div>
                            </Link>
                        </motion.div>
                    ))}
                </div>
            </div>
        </section>
    )
}
