'use client'

import { useSignIn } from '@clerk/nextjs'
import { useState } from 'react'
import Link from 'next/link'

export default function ForgotPasswordPage() {
  const { isLoaded, signIn } = useSignIn()
  const [email, setEmail] = useState('')
  const [successfulCreation, setSuccessfulCreation] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isLoaded) return

    try {
      await signIn.create({
        strategy: 'reset_password_email_code',
        identifier: email,
      })
      setSuccessfulCreation(true)
      setError('')
    } catch (err: any) {
      setError(err.errors?.[0]?.message || 'Something went wrong')
    }
  }

  if (successfulCreation) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0A0F2C]">
        <div className="bg-[#1A1F3A] p-8 rounded-xl border border-[#2D3B5F] max-w-md w-full text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Check your email</h1>
          <p className="text-[#94A3B8] mb-6">We sent a password reset code to {email}</p>
          <Link href="/reset-password" className="text-[#0EA5E9] hover:underline">
            Enter reset code →
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0A0F2C]">
      <div className="bg-[#1A1F3A] p-8 rounded-xl border border-[#2D3B5F] max-w-md w-full">
        <h1 className="text-2xl font-bold text-white mb-2">Forgot password?</h1>
        <p className="text-[#94A3B8] mb-6">Enter your email to receive a reset code</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full px-4 py-3 bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg text-white"
            required
          />
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button
            type="submit"
            className="w-full py-3 bg-[#0EA5E9] text-white rounded-lg font-medium hover:bg-[#0284C7]"
          >
            Send reset code
          </button>
        </form>

        <Link href="/sign-in" className="block text-center text-[#0EA5E9] mt-4 hover:underline">
          Back to sign in
        </Link>
      </div>
    </div>
  )
}
