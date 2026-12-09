import { Bookmark, BookmarkCheck } from 'lucide-react'
import { learning, useLearning, type SavedKind } from '@/features/learning-progress/store'
import { Button } from '@/components/ui/button'

export function SaveButton({ kind, id, label }: { kind: SavedKind; id: string; label: string }) {
  const { progress } = useLearning()
  const saved = progress[kind].includes(id)
  return (
    <Button
      variant="secondary"
      size="sm"
      aria-pressed={saved}
      aria-label={`${saved ? 'حذف از ذخیره‌ها' : 'ذخیره'}: ${label}`}
      onClick={() => learning.toggleSaved(kind, id)}
    >
      {saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
      {saved ? 'ذخیره شد' : 'ذخیره'}
    </Button>
  )
}
