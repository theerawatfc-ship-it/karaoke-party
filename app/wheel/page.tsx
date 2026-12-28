'use client'
import { useRouter } from 'next/navigation'
import { copy } from '@/lib/copy'
import { SingerWheel } from '@/components/tv/SingerWheel'

export default function WheelPage() {
  const router = useRouter()
  return (
    <main className="stagepage">
      <div className="tv curtain">
        <SingerWheel
          backLabel={copy.wheel.backHome}
          onClose={() => router.push('/')}
          onSwitchToPrize={() => router.push('/prize')}
        />
      </div>
    </main>
  )
}
