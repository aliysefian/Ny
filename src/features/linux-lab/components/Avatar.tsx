import { Bird, Cat, Fish, Ghost, Laptop, Leaf, Rocket, Star, type LucideIcon } from 'lucide-react'
import type { Profile } from '../storage/schema'

export const avatarIcons: Record<Profile['avatar'], { icon: LucideIcon; fa: string }> = {
  bird: { icon: Bird, fa: 'پرنده' },
  cat: { icon: Cat, fa: 'گربه' },
  rocket: { icon: Rocket, fa: 'موشک' },
  star: { icon: Star, fa: 'ستاره' },
  laptop: { icon: Laptop, fa: 'لپ‌تاپ' },
  leaf: { icon: Leaf, fa: 'برگ' },
  fish: { icon: Fish, fa: 'ماهی' },
  ghost: { icon: Ghost, fa: 'روح' },
}
export function Avatar({ id, className }: { id: Profile['avatar']; className?: string }) {
  const { icon: Icon } = avatarIcons[id]
  return <Icon aria-hidden className={className} />
}
