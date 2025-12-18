"use client"

import { motion } from "framer-motion"
import { User, Sparkles } from "lucide-react"
import { ChatMarkdown } from "@/components/ui/chat-markdown"

interface ChatMessageProps {
  message: {
    role: "user" | "assistant"
    content: string
  }
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user"

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}
    >
      <div
        className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${isUser ? "bg-muted" : "bg-gradient-to-br from-primary to-accent"
          }`}
      >
        {isUser ? (
          <User className="h-4 w-4 text-muted-foreground" />
        ) : (
          <Sparkles className="h-4 w-4 text-primary-foreground" />
        )}
      </div>

      <div
        className={`max-w-[85%] p-3 rounded-2xl ${isUser ? "bg-primary text-primary-foreground rounded-tr-sm" : "bg-muted text-foreground rounded-tl-sm"
          }`}
      >
        {isUser ? (
          <p className="text-sm whitespace-pre-wrap">{message.content || "..."}</p>
        ) : (
          <ChatMarkdown content={message.content || "..."} className="text-sm" />
        )}
      </div>
    </motion.div>
  )
}
