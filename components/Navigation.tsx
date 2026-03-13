'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Menu, X, Wifi, ChevronDown } from 'lucide-react'
import { SignedIn, SignedOut, UserButton, useUser } from '@clerk/nextjs'

export default function Navigation() {
  const [isOpen, setIsOpen] = useState(false)
  const [partnerDropdown, setPartnerDropdown] = useState(false)
  const { user } = useUser()
  const [userStatus, setUserStatus] = useState<{ isApproved: boolean; userType: string | null; isAdmin: boolean }>({
    isApproved: false,
    userType: null,
    isAdmin: false
  })

  // Fetch user status from Supabase
  useEffect(() => {
    if (user) {
      fetch('/api/users/me')
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (data) {
            setUserStatus({
              isApproved: data.is_approved || data.portal_status === 'account_active' || data.is_admin,
              userType: data.user_type,
              isAdmin: data.is_admin
            })
          }
        })
        .catch(err => console.error('Error fetching user status:', err))
    }
  }, [user])

  // Check if user is approved
  const isApproved = () => userStatus.isApproved

  // Determine dashboard URL based on user type and approval status
  const getDashboardUrl = () => {
    if (!user) return '/dashboard'

    // If not approved, go to pending approval
    if (!userStatus.isApproved) {
      return '/pending-approval'
    }

    // Admin goes to admin portal
    if (userStatus.isAdmin) {
      return '/portals/admin'
    }

    // Route based on user_type from Supabase
    switch (userStatus.userType) {
      case 'employee':
        return '/portals/employee'
      case 'referral_partner':
        return '/portals/referral'
      case 'location_partner':
        return '/portals/location'
      case 'channel_partner':
        return '/portals/channel'
      case 'relationship_partner':
        return '/portals/relationship'
      case 'contractor':
        return '/portals/contractor'
      case 'calculator_subscriber':
      case 'calculator_user':
        return '/portals/calculator'
      case 'store_customer':
      case 'customer':
        return '/portals/store'
      default:
        return '/dashboard'
    }
  }

  // Get the label for the dashboard button
  const getDashboardLabel = () => {
    if (!user) return 'Dashboard'

    if (!userStatus.isApproved) {
      return 'Pending'
    }

    return 'Dashboard'
  }

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-[#0A0F2C]/95 backdrop-blur-md border-b border-[#2D3B5F]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2">
            <div className="w-10 h-10 bg-gradient-to-br from-[#0EA5E9] to-[#06B6D4] rounded-lg flex items-center justify-center">
              <Wifi className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold text-white">SkyYield</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-8">
            <Link href="/" className="text-gray-300 hover:text-white transition-colors">
              Home
            </Link>

            {/* Partner Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setPartnerDropdown(true)}
              onMouseLeave={() => setPartnerDropdown(false)}
            >
              <button className="flex items-center gap-1 text-gray-300 hover:text-white transition-colors py-4">
                Partners <ChevronDown className={`w-4 h-4 transition-transform ${partnerDropdown ? 'rotate-180' : ''}`} />
              </button>

              {partnerDropdown && (
                <div className="absolute top-full left-0 pt-2">
                  <div className="w-56 bg-[#1A1F3A] border border-[#2D3B5F] rounded-lg shadow-xl py-2">
                    <Link
                      href="/work-with-us"
                      className="block px-4 py-2 text-gray-300 hover:text-white hover:bg-[#2D3B5F] transition-colors"
                    >
                      Become a Partner
                    </Link>
                    <Link
                      href="/work-with-us#referral"
                      className="block px-4 py-2 text-gray-300 hover:text-white hover:bg-[#2D3B5F] transition-colors"
                    >
                      Referral Partner
                    </Link>
                    <Link
                      href="/work-with-us#location"
                      className="block px-4 py-2 text-gray-300 hover:text-white hover:bg-[#2D3B5F] transition-colors"
                    >
                      Location Partner
                    </Link>
                    <Link
                      href="/work-with-us#channel"
                      className="block px-4 py-2 text-gray-300 hover:text-white hover:bg-[#2D3B5F] transition-colors"
                    >
                      Channel Partner
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <Link href="/investment" className="text-gray-300 hover:text-white transition-colors">
              Invest
            </Link>
            <Link href="/store" className="text-gray-300 hover:text-white transition-colors">
              Store
            </Link>
            <Link href="/blog" className="text-gray-300 hover:text-white transition-colors">
              Blog
            </Link>
          </div>

          {/* CTA Buttons */}
          <div className="hidden md:flex items-center gap-4">
            <SignedOut>
              <Link
                href="/sign-in"
                className="text-gray-300 hover:text-white transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/sign-up"
                className="px-4 py-2 bg-gradient-to-r from-[#0EA5E9] to-[#06B6D4] text-white rounded-lg font-medium hover:shadow-lg hover:shadow-[#0EA5E9]/25 transition-all"
              >
                Get Started
              </Link>
            </SignedOut>

            <SignedIn>
              <Link
                href={getDashboardUrl()}
                className={`transition-colors ${isApproved() ? 'text-gray-300 hover:text-white' : 'text-yellow-400 hover:text-yellow-300'}`}
              >
                {getDashboardLabel()}
              </Link>
              <UserButton
                afterSignOutUrl="/"
                appearance={{
                  elements: {
                    avatarBox: "w-10 h-10"
                  }
                }}
              />
            </SignedIn>
          </div>

          {/* Mobile menu button */}
          <button
            className="md:hidden text-white"
            onClick={() => setIsOpen(!isOpen)}
          >
            {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Navigation */}
        {isOpen && (
          <div className="md:hidden py-4 border-t border-[#2D3B5F]">
            <div className="flex flex-col gap-4">
              <Link
                href="/"
                className="text-gray-300 hover:text-white transition-colors"
                onClick={() => setIsOpen(false)}
              >
                Home
              </Link>
              <Link
                href="/work-with-us"
                className="text-gray-300 hover:text-white transition-colors"
                onClick={() => setIsOpen(false)}
              >
                Become a Partner
              </Link>
              <Link
                href="/investment"
                className="text-gray-300 hover:text-white transition-colors"
                onClick={() => setIsOpen(false)}
              >
                Invest
              </Link>
              <Link
                href="/store"
                className="text-gray-300 hover:text-white transition-colors"
                onClick={() => setIsOpen(false)}
              >
                Store
              </Link>
              <Link
                href="/blog"
                className="text-gray-300 hover:text-white transition-colors"
                onClick={() => setIsOpen(false)}
              >
                Blog
              </Link>

              <SignedOut>
                <Link
                  href="/sign-in"
                  className="text-gray-300 hover:text-white transition-colors"
                  onClick={() => setIsOpen(false)}
                >
                  Sign In
                </Link>
                <Link
                  href="/sign-up"
                  className="px-4 py-2 bg-gradient-to-r from-[#0EA5E9] to-[#06B6D4] text-white rounded-lg font-medium text-center"
                  onClick={() => setIsOpen(false)}
                >
                  Get Started
                </Link>
              </SignedOut>

              <SignedIn>
                <Link
                  href={getDashboardUrl()}
                  className={`transition-colors ${isApproved() ? 'text-gray-300 hover:text-white' : 'text-yellow-400 hover:text-yellow-300'}`}
                  onClick={() => setIsOpen(false)}
                >
                  {getDashboardLabel()}
                </Link>
                <div className="flex items-center gap-3">
                  <UserButton afterSignOutUrl="/" />
                  <span className="text-gray-300">My Account</span>
                </div>
              </SignedIn>
            </div>
          </div>
        )}
      </div>
    </nav>
  )
}
