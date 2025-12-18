"use client"

import { motion } from "framer-motion"
import { ExternalLink, FileText, Video, LinkIcon } from "lucide-react"

interface Resource {
  url: string
  title: string
  sourceType: string
}

interface ResourceListProps {
  resources: Resource[]
}

const iconMap: Record<string, typeof FileText> = {
  article: FileText,
  video: Video,
  link: LinkIcon,
}

export function ResourceList({ resources }: ResourceListProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className="p-5 rounded-2xl bg-card border border-border"
    >
      <h3 className="font-semibold text-foreground mb-4">Additional Resources</h3>

      <div className="space-y-3">
        {resources.map((resource, index) => {
          const Icon = iconMap[resource.sourceType] || LinkIcon
          // Fallback title if API returns null/undefined
          const displayTitle = resource.title || resource.url.substring(0, 50) + "..."
          return (
            <motion.a
              key={resource.url}
              href={resource.url}
              target="_blank"
              rel="noopener noreferrer"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted transition-colors group"
            >
              <div className="p-2 rounded-lg bg-muted group-hover:bg-primary/10 transition-colors">
                <Icon className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
              </div>
              <span className="flex-1 text-sm text-foreground">{displayTitle}</span>
              <ExternalLink className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            </motion.a>
          )
        })}
      </div>
    </motion.div>
  )
}
