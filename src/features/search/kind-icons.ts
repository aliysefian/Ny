import { BookOpen, ClipboardCheck, FileText, FolderKanban, HelpCircle, ListChecks, Library, PlayCircle, Wrench, type LucideIcon } from 'lucide-react'
import type { SearchKind } from './index-builder'

export const kindIcons: Record<SearchKind, LucideIcon> = {
  course: BookOpen,
  lesson: FileText,
  video: PlayCircle,
  question: HelpCircle,
  exercise: ListChecks,
  quiz: ClipboardCheck,
  resource: Library,
  project: FolderKanban,
  tool: Wrench,
}
