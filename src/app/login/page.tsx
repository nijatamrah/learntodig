'use client'
 
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { safeRedirectPath } from '@/lib/safe-redirect'
import PasswordField from '@/components/auth/PasswordField'
 
function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClient()
 
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
 
  const redirectTo = safeRedirectPath(searchParams.get('redirect'))
  const cameFromProtected = searchParams.get('redirect') !== null
 
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
 
    const { error } = await supabase.auth.signInWithPassword({ email, password })
 
    setLoading(false)
 
    if (error) {
      setError('Email və ya şifrə yanlışdır')
      return
    }
 
    router.push(redirectTo === "/" ? "/dashboard" : redirectTo)
    router.refresh()
  }
 
  return (
    <main className="ld-page relative min-h-screen overflow-hidden px-4 py-12 sm:py-20">
      <div className="ld-aurora pointer-events-none absolute inset-0 opacity-80" />
      <div className="ld-grid pointer-events-none absolute inset-x-0 top-0 h-[480px]" />
      <div className="ld-card relative mx-auto w-full max-w-md rounded-3xl p-7 sm:p-8">
        <p className="ld-eyebrow mb-2">Giriş</p>
        <h1 className="text-2xl font-bold">Daxil ol</h1>
        <p className="mt-1 text-sm text-white/50">LearntoDig hesabınıza giriş edin</p>

        {cameFromProtected && (
          <p className="mt-4 rounded-xl bg-[#FBBF24]/10 px-3 py-2 text-sm text-[#FBBF24]">
            Bu bölməyə daxil olmaq üçün əvvəlcə hesabınıza giriş etməlisiniz.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-[13px] font-semibold text-white/70">Email</label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="ld-input"
              placeholder="ad@nümunə.com"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="password" className="block text-[13px] font-semibold text-white/70">Şifrə</label>
              <Link href="/forgot-password" className="text-xs text-[#FF6B2B] transition-colors hover:text-[#FF8F5C]">
                Şifrəni unutdun?
              </Link>
            </div>
            <PasswordField id="password" value={password} onChange={setPassword} placeholder="••••••••" autoComplete="current-password" />
          </div>

          {error && <p className="rounded-xl bg-[#F87171]/10 px-3 py-2 text-sm text-[#F87171]" role="alert">{error}</p>}

          <button type="submit" disabled={loading} className="ld-btn ld-btn-primary w-full px-4 py-3 text-[15px]">
            {loading ? 'Daxil olunur...' : 'Daxil ol'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-white/50">
          Hesabınız yoxdur?{' '}
          <Link href="/register" className="font-semibold text-[#FF6B2B] hover:text-[#FF8F5C]">Qeydiyyatdan keçin</Link>
        </p>
      </div>
    </main>
  )
}
 
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  )
}
