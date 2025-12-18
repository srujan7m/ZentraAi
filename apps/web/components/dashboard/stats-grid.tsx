"use client"

import { motion } from "framer-motion"
import { BookOpen, Clock, Trophy, Target, TrendingUp } from "lucide-react"

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring" as const, stiffness: 100 }
  },
}

export function StatsGrid({ stats = [] }: { stats?: any[] }) {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="grid grid-cols-2 lg:grid-cols-4 gap-4"
    >
      {stats.map((stat, index) => (
        <motion.div
          key={stat.label}
          variants={itemVariants}
          whileHover={{ y: -6, scale: 1.03 }}
          whileTap={{ scale: 0.98 }}
          className="relative group cursor-pointer"
        >
          {/* Glow effect on hover */}
          <div className={`absolute inset-0 bg-gradient-to-br ${stat.color} rounded-2xl blur-xl opacity-0 group-hover:opacity-30 transition-opacity duration-500`} />

          <div className="relative p-6 rounded-2xl bg-card/80 backdrop-blur-sm border border-white/10 hover:border-primary/30 shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden">
            {/* Decorative gradient corner */}
            <div className={`absolute -top-8 -right-8 w-24 h-24 bg-gradient-to-br ${stat.color} rounded-full opacity-20 blur-2xl`} />

            <div className="relative">
              <div className={`h-12 w-12 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center mb-4 shadow-lg`}>
                <stat.icon className="h-6 w-6 text-white" />
              </div>

              <motion.p
                className="text-3xl font-bold text-foreground font-display"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 + index * 0.1 }}
              >
                {stat.value}
              </motion.p>

              <div className="flex items-center justify-between mt-1">
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                <TrendingUp className="h-4 w-4 text-green-500 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
          </div>
        </motion.div>
      ))}
    </motion.div>
  )
}
