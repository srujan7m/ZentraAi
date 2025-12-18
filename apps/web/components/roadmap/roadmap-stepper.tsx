"use client"

import { motion } from "framer-motion"
import { ModuleCard } from "./module-card"
import type { RoadmapModule } from "@/lib/types"

interface RoadmapStepperProps {
  modules: RoadmapModule[]
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
    },
  },
}

const itemVariants = {
  hidden: { opacity: 0, x: -20 },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      type: "spring",
      damping: 14,
      stiffness: 120,
    },
  },
}

export function RoadmapStepper({ modules }: RoadmapStepperProps) {
  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="relative pl-4 md:pl-0">
      {/* Vertical line with gradient */}
      <div className="absolute left-[2.25rem] md:left-6 top-6 bottom-6 w-0.5 bg-gradient-to-b from-primary/50 via-accent/50 to-transparent" />

      <div className="space-y-8">
        {modules.map((module, index) => (
          <motion.div key={module.moduleId || `module-${index}`} variants={itemVariants} className="relative">
            {/* Step indicator */}
            <div className="absolute left-6 md:left-0 w-12 h-12 -translate-x-1/2 rounded-full bg-background border-4 border-card shadow-xl flex items-center justify-center z-10 group">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-primary to-accent opacity-20 group-hover:opacity-40 transition-opacity" />
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold text-sm shadow-inner">
                {index + 1}
              </div>
            </div>

            <div className="ml-16 md:ml-16">
              <ModuleCard module={module} />
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  )
}
