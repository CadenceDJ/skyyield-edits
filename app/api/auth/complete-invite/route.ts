// app/api/auth/complete-invite/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { completeInvite } from '@/lib/auth/portal-invite'

export async function POST(request: NextRequest) {
  try {
    const { token, password } = await request.json()

    if (!token || !password) {
      return NextResponse.json({ error: 'Token and password required' }, { status: 400 })
    }

    const result = await completeInvite(token, password)
    return NextResponse.json(result)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }
}
