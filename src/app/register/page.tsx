'use client'

import { useState } from 'react'
import Link from 'next/link'
import { MailCheck } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import IdCard from '@/components/auth/IdCard'
import PasswordField from '@/components/auth/PasswordField'
import CardPicker from '@/components/auth/CardPicker'

export default function RegisterPage() {
  const supabase = createClient()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [themeId, setThemeId] = useState('learntodig')
  const [roles, setRoles] = useState<string[]>([])
  const [typing, setTyping] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    if (password.length < 8) {
      setError('Şifrə ən azı 8 simvol olmalıdır')
      setLoading(false)
      return
    }

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName.trim(), card_theme: themeId, card_roles: roles },
      },
    })

    setLoading(false)

    if (error) {
      setError(
        error.message === 'User already registered'
          ? 'Bu email ilə artıq hesab mövcuddur'
          : 'Qeydiyyat zamanı xəta baş verdi: ' + error.message
      )
      return
    }

    setSuccess(true)
  }

  const shell = 'ld-page relative min-h-screen overflow-hidden px-4 py-10 sm:py-14'
  const bg = (
    <>
      <div className="ld-aurora pointer-events-none absolute inset-0 opacity-80" />
      <div className="ld-grid pointer-events-none absolute inset-x-0 top-0 h-[520px]" />
    </>
  )

  if (success) {
    return (
      <main className={shell}>
        {bg}
        <div className="relative mx-auto flex max-w-md flex-col items-center">
          <IdCard fullName={fullName} themeId={themeId} roles={roles} typing={false} />
          <div className="ld-card mt-8 w-full rounded-3xl p-7 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FF6B2B]/12 text-[#FF6B2B]">
              <MailCheck size={24} />
            </div>
            <h1 className="text-xl font-bold">Kartın hazırdır, email-ini yoxla</h1>
            <p className="mt-2 text-sm leading-relaxed text-white/55">
              <span className="text-white/90">{email}</span> ünvanına təsdiq linki göndərdik.
              Hesabı aktivləşdirmək üçün linkə klikləyin.
            </p>
            <Link href="/login" className="mt-5 inline-block text-sm font-semibold text-[#FF6B2B] hover:text-[#FF8F5C]">
              Giriş səhifəsinə qayıt →
            </Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className={shell}>
      {bg}
      <div className="relative mx-auto grid max-w-5xl items-center gap-8 lg:grid-cols-[1fr_380px] lg:gap-14">
        {/* Forma */}
        <div className="ld-card order-2 w-full max-w-md justify-self-center rounded-3xl p-7 sm:p-8 lg:order-1 lg:justify-self-end">
          <p className="ld-eyebrow mb-2">Qeydiyyat</p>
          <h1 className="text-2xl font-bold">Hesab yarat</h1>
          <p className="mt-1 text-sm text-white/50">Kartın sən yazdıqca canlı hazırlanır</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="fullName" className="mb-1.5 block text-[13px] font-semibold text-white/70">Ad Soyad</label>
              <input
                id="fullName"
                type="text"
                required
                maxLength={60}
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                onFocus={() => setTyping(true)}
                onBlur={() => setTyping(false)}
                className="ld-input"
                placeholder="Nicat Əmrahlı"
              />
            </div>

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
              <label htmlFor="password" className="mb-1.5 block text-[13px] font-semibold text-white/70">Şifrə</label>
              <PasswordField id="password" value={password} onChange={setPassword} placeholder="ən azı 8 simvol" autoComplete="new-password" minLength={8} />
            </div>

            {error && <p className="rounded-xl bg-[#F87171]/10 px-3 py-2 text-sm text-[#F87171]" role="alert">{error}</p>}

            <button type="submit" disabled={loading} className="ld-btn ld-btn-primary w-full px-4 py-3 text-[15px]">
              {loading ? 'Yaradılır...' : 'Hesab yarat'}
            </button>

            <p className="text-center text-xs text-white/40">
              Hesab yaratmaqla{' '}
              <Link href="/privacy" className="underline hover:text-white/70">Gizlilik siyasəti</Link>{' '}
              və{' '}
              <Link href="/terms" className="underline hover:text-white/70">İstifadə qaydaları</Link>{' '}
              ilə razılaşırsınız.
            </p>
          </form>

          <p className="mt-6 text-center text-sm text-white/50">
            Artıq hesabınız var?{' '}
            <Link href="/login" className="font-semibold text-[#FF6B2B] hover:text-[#FF8F5C]">Daxil olun</Link>
          </p>
        </div>

        {/* Kart + fərdiləşdirmə */}
        <div className="order-1 w-full lg:order-2">
          <IdCard fullName={fullName} themeId={themeId} roles={roles} typing={typing} />

          <div className="mx-auto mt-5 max-w-[340px]">
            <CardPicker themeId={themeId} roles={roles} onTheme={setThemeId} onRoles={setRoles} />
          </div>
        </div>
      </div>
    </main>
  )
}
