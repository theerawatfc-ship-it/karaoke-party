'use client'
import { useRouter } from 'next/navigation'
import { copy } from '@/lib/copy'
import { PrizeWheel } from '@/components/tv/PrizeWheel'

export default function PrizePage() {
  const router = useRouter()
  return (
    <main className="stagepage">
      <div className="tv curtain">
        <PrizeWheel
          backLabel={copy.wheel.backHome}
          onClose={() => router.push('/')}
          onSwitchToSinger={() => router.push('/wheel')}
        />
      </div>
    </main>
  )
}
