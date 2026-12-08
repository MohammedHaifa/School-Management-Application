"use client";

import { motion } from "framer-motion";
import {
  GraduationCap,
  FileText,
  DollarSign,
  ClipboardCheck,
  Users,
  Bus,
  Calendar,
  BookOpen,
  ArrowRight,
  Sparkles,
} from "lucide-react";

import type { ZaiSurface } from "@/stores/zai-surface-store"

interface ZaiWelcomeProps {
  onQuestionClick: (question: string) => void;
  /** Tighter layout for floating panel / mobile full-screen */
  compact?: boolean;
  surface?: ZaiSurface;
  isParent?: boolean
  childName?: string | null
}

const SCHOOL_PROMPTS = [
  {
    icon: GraduationCap,
    label: "Students",
    question: "List students in section A",
    color: "text-blue-500 bg-blue-500/10",
  },
  {
    icon: FileText,
    label: "Exams",
    question: "Exam marks for a student",
    color: "text-amber-500 bg-amber-500/10",
  },
  {
    icon: DollarSign,
    label: "Fees",
    question: "Fee payments above 5000 this month",
    color: "text-green-500 bg-green-500/10",
  },
  {
    icon: ClipboardCheck,
    label: "Attendance",
    question: "How many students are present today?",
    color: "text-purple-500 bg-purple-500/10",
  },
  {
    icon: Users,
    label: "Teachers",
    question: "Teachers for section B",
    color: "text-rose-500 bg-rose-500/10",
  },
  {
    icon: BookOpen,
    label: "Counts",
    question: "How many students in each grade?",
    color: "text-cyan-500 bg-cyan-500/10",
  },
];

const ACADEMICS_PROMPTS = [
  {
    icon: BookOpen,
    label: "Explain",
    question: "Explain photosynthesis for Grade 9 Science",
    color: "text-teal-600 bg-teal-500/10",
  },
  {
    icon: FileText,
    label: "Practice",
    question: "Give me 5 MCQs on acids and bases for Grade 10 Science",
    color: "text-amber-500 bg-amber-500/10",
  },
  {
    icon: GraduationCap,
    label: "Path",
    question: "What should a student know before atoms and molecules in Grade 9 Science?",
    color: "text-indigo-500 bg-indigo-500/10",
  },
  {
    icon: ClipboardCheck,
    label: "Paper",
    question: "Generate a weekly test paper for Grade 8 Mathematics",
    color: "text-rose-500 bg-rose-500/10",
  },
];

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 },
};

export function ZaiWelcome({
  onQuestionClick,
  compact = false,
  surface = "learn",
  isParent = false,
  childName = null,
}: ZaiWelcomeProps) {
  const academics = surface === "academics"
  const parentPrompts = [
    {
      icon: ClipboardCheck,
      label: "Attendance",
      question: childName
        ? `How has ${childName}'s attendance been this month?`
        : "How has my child's attendance been this month?",
      color: "text-purple-500 bg-purple-500/10",
    },
    {
      icon: FileText,
      label: "Results",
      question: childName
        ? `Show ${childName}'s latest exam marks`
        : "Show my child's latest exam marks",
      color: "text-amber-500 bg-amber-500/10",
    },
    {
      icon: DollarSign,
      label: "Fees",
      question: childName
        ? `Are there any pending fees for ${childName}?`
        : "Are there any pending fees for my child?",
      color: "text-green-500 bg-green-500/10",
    },
    {
      icon: Calendar,
      label: "Leave",
      question: childName
        ? `Any leave requests for ${childName}?`
        : "Any leave requests for my child?",
      color: "text-rose-500 bg-rose-500/10",
    },
  ]
  const prompts = academics
    ? ACADEMICS_PROMPTS
    : isParent
      ? parentPrompts
      : SCHOOL_PROMPTS
  return (
    <div
      className={
        compact
          ? "flex min-h-full flex-col items-center justify-center px-3 py-6"
          : "flex min-h-full flex-col items-center justify-center px-4 py-12"
      }
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className={compact ? "mb-5 flex flex-col items-center" : "mb-10 flex flex-col items-center"}
      >
        {/* Animated gradient orb */}
        <div className="relative mb-6">
          <div
            className="absolute -inset-8 rounded-full opacity-20 animate-pulse"
            style={{
              background:
                "radial-gradient(circle, var(--primary), var(--gradient-mid), transparent 70%)",
              animationDuration: "4s",
            }}
          />
          <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center shadow-[0_8px_32px_-8px_var(--primary)]">
            <Sparkles className="h-8 w-8 text-primary-foreground" />
          </div>
        </div>

        <h1
          className={
            compact
              ? "mb-1.5 text-xl font-bold gradient-text"
              : "mb-2 text-2xl font-bold gradient-text sm:text-3xl"
          }
        >
          {academics ? "Learn With Zai" : "Hi, I\u2019m ZAI"}
        </h1>
        <p
          className={
            compact
              ? "max-w-sm text-center text-xs text-muted-foreground"
              : "max-w-md text-center text-sm text-muted-foreground sm:text-base"
          }
        >
          {academics
            ? "Ask about the textbooks your school published for Learn — explanations, practice questions, and learning paths. Include the grade and subject, e.g. Class 9 Science."
            : isParent
              ? childName
                ? `Ask about ${childName}'s attendance, fees, results, or leave. If you have more than one child, pick them above.`
                : "Ask about your child's attendance, fees, results, or leave. If you have more than one child, pick them first."
              : "Ask in plain English about students, attendance, fees, exams, and staff. Results are read-only. If several people match a name, I\u2019ll ask you to pick one."}
        </p>
      </motion.div>

      {/* Suggested prompts */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className={compact ? "w-full max-w-md" : "w-full max-w-2xl"}
      >
        <p className="mb-3 text-center text-xs font-medium uppercase tracking-wider text-muted-foreground/60">
          Try asking
        </p>
        <div
          className={
            compact ? "grid grid-cols-1 gap-2" : "grid grid-cols-1 gap-3 sm:grid-cols-2"
          }
        >
          {(compact ? prompts.slice(0, 4) : prompts).map((prompt, i) => (
            <motion.button
              key={i}
              variants={item}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onQuestionClick(prompt.question)}
              className={
                compact
                  ? "group flex items-start gap-2.5 rounded-xl border border-border/50 bg-card/50 p-3 text-left transition-all hover:border-border hover:bg-card"
                  : "group flex items-start gap-3 rounded-xl border border-border/50 bg-card/50 p-4 text-left transition-all duration-200 hover:border-border hover:bg-card hover:shadow-md"
              }
            >
              <div className={`p-2 rounded-lg ${prompt.color} flex-shrink-0`}>
                <prompt.icon className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium mb-1 text-foreground/80">
                  {prompt.label}
                </p>
                <p className="text-sm text-muted-foreground line-clamp-2 group-hover:text-foreground/70 transition-colors">
                  {prompt.question}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground/30 group-hover:text-primary group-hover:translate-x-1 transition-all flex-shrink-0 mt-1" />
            </motion.button>
          ))}
        </div>
      </motion.div>

      {/* Footer tips */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="mt-10 flex flex-wrap justify-center gap-3"
      >
        {(academics
          ? ["From published textbooks", "Not school records", "Tip: include grade and subject"]
          : [
              "Read-only insights",
              "Uses your role permissions",
              "Tip: include section or admission no.",
            ]
        ).map((tip) => (
          <span
            key={tip}
            className="px-3 py-1.5 rounded-full bg-muted/50 text-xs text-muted-foreground 
              border border-border/30"
          >
            {tip}
          </span>
        ))}
      </motion.div>
    </div>
  );
}