import { Metadata } from 'next'
import Link from 'next/link'
import { FileText, ArrowLeft, MessageSquare, Shield, Phone, AlertCircle, CheckCircle2, HelpCircle } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Terms of Service | SkyYield Partner Notifications',
  description: 'SkyYield Partner Notifications Terms of Service - SMS messaging terms, opt-out instructions, and program details.',
  openGraph: {
    title: 'Terms of Service | SkyYield Partner Notifications',
    description: 'Terms of Service for SkyYield Partner Notifications SMS program.',
    type: 'website',
  },
}

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-[#0A0F2C]">
      {/* Header */}
      <div className="bg-gradient-to-b from-[#1A1F3A] to-[#0A0F2C] border-b border-[#2D3B5F]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <Link
            href="/"
            className="inline-flex items-center text-[#0EA5E9] hover:text-[#10F981] transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Home
          </Link>
          <div className="flex items-center space-x-4 mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-[#0EA5E9] to-[#06B6D4] rounded-xl flex items-center justify-center">
              <FileText className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-white">Terms of Service</h1>
          </div>
          <p className="text-[#94A3B8]">Last updated: February 2026</p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="prose prose-invert max-w-none">

          {/* Program Name Banner */}
          <section className="mb-12">
            <div className="bg-gradient-to-r from-[#0EA5E9]/10 to-[#10F981]/10 rounded-xl p-6 border border-[#0EA5E9]/30">
              <h2 className="text-2xl font-bold text-white m-0 mb-2">SkyYield Partner Notifications</h2>
              <p className="text-[#CBD5E1] text-lg leading-relaxed m-0">
                These Terms of Service govern the SMS/text messaging program operated by SkyYield LLC for partner communications. By opting in to receive SMS messages from SkyYield, you agree to these terms.
              </p>
            </div>
          </section>

          {/* Section 1: Program Description */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">1. Description of SMS Messages</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                When you opt in to SkyYield Partner Notifications, you may receive the following types of SMS/text messages:
              </p>
              <ul className="text-[#94A3B8] space-y-3">
                <li className="flex items-start">
                  <CheckCircle2 className="w-5 h-5 text-[#10F981] mr-3 mt-0.5 flex-shrink-0" />
                  <span><strong className="text-white">Earnings Updates</strong> - Notifications about your commission earnings, payout confirmations, and revenue reports</span>
                </li>
                <li className="flex items-start">
                  <CheckCircle2 className="w-5 h-5 text-[#10F981] mr-3 mt-0.5 flex-shrink-0" />
                  <span><strong className="text-white">Payment Notifications</strong> - Alerts when payments are processed, pending, or require action</span>
                </li>
                <li className="flex items-start">
                  <CheckCircle2 className="w-5 h-5 text-[#10F981] mr-3 mt-0.5 flex-shrink-0" />
                  <span><strong className="text-white">Document Signing Reminders</strong> - Reminders to complete required agreements, contracts, or forms</span>
                </li>
                <li className="flex items-start">
                  <CheckCircle2 className="w-5 h-5 text-[#10F981] mr-3 mt-0.5 flex-shrink-0" />
                  <span><strong className="text-white">Account Alerts</strong> - Important notifications about your account status, verification requirements, and security updates</span>
                </li>
              </ul>
            </div>
          </section>

          {/* Section 2: Message Frequency */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Phone className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">2. Message Frequency</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8]">
                <strong className="text-white">Message frequency varies based on your account activity.</strong> The number of messages you receive depends on your partnership activity, payment schedule, pending actions, and account status. You may receive multiple messages per week during active periods, or fewer messages during quieter periods.
              </p>
            </div>
          </section>

          {/* Section 3: Message and Data Rates */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#F59E0B]/10 rounded-lg flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-[#F59E0B]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">3. Costs and Charges</h2>
            </div>
            <div className="bg-gradient-to-br from-[#F59E0B]/10 to-[#F59E0B]/5 rounded-xl p-6 border border-[#F59E0B]/30">
              <p className="text-[#F59E0B] font-bold text-xl mb-4">
                Message and data rates may apply.
              </p>
              <p className="text-[#94A3B8]">
                Standard messaging and data rates from your wireless carrier may apply to SMS messages you receive from SkyYield. These rates vary by carrier and your mobile plan. Please check with your mobile carrier for specific details about your text messaging and data charges.
              </p>
            </div>
          </section>

          {/* Section 4: Opt-Out Instructions */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#10F981]/10 rounded-lg flex items-center justify-center">
                <Shield className="w-5 h-5 text-[#10F981]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">4. How to Opt-Out</h2>
            </div>
            <div className="bg-gradient-to-br from-[#10F981]/5 to-[#0EA5E9]/5 rounded-xl p-6 border border-[#10F981]/30">
              <div className="bg-[#0A0F2C] rounded-lg p-6 border border-[#10F981]/30 text-center mb-6">
                <p className="text-white text-lg mb-2">To stop receiving SMS messages:</p>
                <p className="text-[#10F981] font-bold text-3xl mb-2">Reply STOP to cancel</p>
                <p className="text-[#94A3B8]">
                  Reply <span className="font-mono font-bold text-[#10F981]">STOP</span> to any SMS message from SkyYield to unsubscribe from all text messages.
                </p>
              </div>
              <p className="text-[#94A3B8]">
                After you send STOP, you will receive a one-time confirmation message acknowledging your opt-out request. You will not receive any further SMS messages from SkyYield unless you opt back in. Opting out of SMS does not affect your partnership status or access to your portal.
              </p>
            </div>
          </section>

          {/* Section 5: Help Instructions */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <HelpCircle className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">5. How to Get Help</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <div className="bg-[#0A0F2C] rounded-lg p-6 border border-[#0EA5E9]/30 text-center mb-6">
                <p className="text-white text-lg mb-2">Need assistance?</p>
                <p className="text-[#0EA5E9] font-bold text-3xl mb-2">Reply HELP for help</p>
                <p className="text-[#94A3B8]">
                  Reply <span className="font-mono font-bold text-[#0EA5E9]">HELP</span> to any SMS message for assistance with the SMS program.
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F]">
                  <h4 className="text-white font-semibold mb-2">Email Support</h4>
                  <p className="text-[#94A3B8]">
                    <a href="mailto:partners@skyyield.io" className="text-[#0EA5E9] hover:underline font-semibold">partners@skyyield.io</a>
                  </p>
                </div>
                <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F]">
                  <h4 className="text-white font-semibold mb-2">Phone Support</h4>
                  <p className="text-[#94A3B8]">
                    <a href="tel:+14043415888" className="text-[#0EA5E9] hover:underline font-semibold">(404) 341-5888</a>
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Section 6: Privacy Policy Link */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Shield className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">6. Privacy Policy</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                Your privacy is important to us. Our Privacy Policy explains how we collect, use, and protect your personal information, including your mobile phone number and SMS consent data.
              </p>
              <Link
                href="/privacy-policy"
                className="inline-flex items-center px-6 py-3 bg-[#0EA5E9]/10 border border-[#0EA5E9]/30 rounded-lg text-[#0EA5E9] hover:bg-[#0EA5E9]/20 transition-colors font-semibold"
              >
                <Shield className="w-5 h-5 mr-2" />
                View Privacy Policy
              </Link>
            </div>
          </section>

          {/* Section 7: Carrier Disclaimer */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#94A3B8]/10 rounded-lg flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-[#94A3B8]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">7. Carrier Disclaimer</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                <strong className="text-white">Carriers are not liable for delayed or undelivered messages.</strong>
              </p>
              <p className="text-[#94A3B8]">
                Message delivery is subject to effective transmission from your wireless carrier. SkyYield is not responsible for incomplete, lost, late, or misdirected messages, including but not limited to failure of any SMS message to be sent or received, for any reason. Wireless carriers, including but not limited to AT&amp;T, T-Mobile, Verizon, and other carriers, are not liable for delayed or undelivered messages.
              </p>
            </div>
          </section>

          {/* Section 8: Consent */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">8. Consent and Agreement</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                By providing your mobile phone number and opting in to SkyYield Partner Notifications, you:
              </p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>Consent to receive automated SMS/text messages from SkyYield at the mobile number provided</li>
                <li>Confirm that you are the owner or authorized user of the mobile phone number</li>
                <li>Understand that consent is not a condition of becoming a partner or using our services</li>
                <li>Agree to these Terms of Service and our <Link href="/privacy-policy" className="text-[#0EA5E9] hover:underline">Privacy Policy</Link></li>
              </ul>
            </div>
          </section>

          {/* Section 9: Changes */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <FileText className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">9. Changes to These Terms</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8]">
                We may update these Terms of Service from time to time. We will notify you of any material changes by posting the updated terms on our website and updating the &quot;Last updated&quot; date. Your continued participation in the SMS program after changes constitutes acceptance of the updated terms.
              </p>
            </div>
          </section>

          {/* Contact Section */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">10. Contact Us</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                If you have questions about these Terms of Service or the SkyYield Partner Notifications program, please contact us:
              </p>
              <div className="space-y-2 text-[#94A3B8]">
                <p><strong className="text-white">SkyYield LLC</strong></p>
                <p>Email: <a href="mailto:partners@skyyield.io" className="text-[#0EA5E9] hover:underline">partners@skyyield.io</a></p>
                <p>Phone: <a href="tel:+14043415888" className="text-[#0EA5E9] hover:underline">(404) 341-5888</a></p>
              </div>
            </div>
          </section>

          {/* Quick Reference Summary */}
          <section className="mb-12">
            <div className="bg-gradient-to-r from-[#0EA5E9]/10 to-[#10F981]/10 rounded-xl p-6 border border-[#2D3B5F]">
              <h3 className="text-xl font-bold text-white mb-6 text-center">Quick Reference</h3>
              <div className="grid md:grid-cols-3 gap-4">
                <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F] text-center">
                  <p className="text-[#94A3B8] text-sm mb-1">To Stop Messages</p>
                  <p className="text-[#10F981] font-bold text-xl">Reply STOP</p>
                </div>
                <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F] text-center">
                  <p className="text-[#94A3B8] text-sm mb-1">To Get Help</p>
                  <p className="text-[#0EA5E9] font-bold text-xl">Reply HELP</p>
                </div>
                <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F] text-center">
                  <p className="text-[#94A3B8] text-sm mb-1">Email Support</p>
                  <p className="text-[#0EA5E9] font-bold text-sm">partners@skyyield.io</p>
                </div>
              </div>
            </div>
          </section>

          {/* Related Links */}
          <section className="mb-12">
            <div className="bg-[#1A1F3A]/50 rounded-xl p-6 border border-[#2D3B5F]">
              <h3 className="text-lg font-semibold text-white mb-4">Related Documents</h3>
              <div className="flex flex-wrap gap-4">
                <Link
                  href="/privacy-policy"
                  className="inline-flex items-center px-4 py-2 bg-[#0EA5E9]/10 border border-[#0EA5E9]/30 rounded-lg text-[#0EA5E9] hover:bg-[#0EA5E9]/20 transition-colors"
                >
                  <Shield className="w-4 h-4 mr-2" />
                  Privacy Policy
                </Link>
              </div>
            </div>
          </section>

        </div>
      </div>
    </div>
  )
}
