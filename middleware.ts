import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isPublicRoute = createRouteMatcher([
  '/',
  '/login',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/forgot-password',
  '/reset-password',
  '/sso-callback',
  '/blog(.*)',
  '/store(.*)',
  '/investment',
  '/calculator',
  '/work-with-us',
  '/privacy',
  '/privacy-policy',
  '/terms',
  '/terms-of-service',
  '/api/webhooks(.*)',
  '/api/blog(.*)',
  '/api/crypto-prices(.*)',
  '/api/products(.*)',
  '/api/checkout',
  // Public application forms
  '/apply(.*)',
  '/forms(.*)',
  '/api/pipeline/partners',
  '/api/pipeline/partners/(.*)',
  '/api/pipeline/referral-partners',
  '/api/pipeline/channel-partners',
  '/api/pipeline/relationship-partners',
  '/api/pipeline/contractors',
  '/api/forms(.*)',
])

export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    await auth.protect()
  }
})

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
}
