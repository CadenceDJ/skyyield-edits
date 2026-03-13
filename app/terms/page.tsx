'use client'

import Link from 'next/link'
import { FileText, ArrowLeft, Shield, Users, DollarSign, AlertTriangle, MessageSquare, Scale, Clock, Globe } from 'lucide-react'

export default function TermsPage() {
  const currentDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })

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
          <p className="text-[#94A3B8]">Last updated: {currentDate}</p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="prose prose-invert max-w-none">

          {/* Introduction */}
          <section className="mb-12">
            <p className="text-[#CBD5E1] text-lg leading-relaxed">
              Welcome to SkyYield. These Terms of Service ("Terms") govern your access to and use of our website, services, and partner programs. By accessing or using our services, you agree to be bound by these Terms. If you do not agree, please do not use our services.
            </p>
          </section>

          {/* Section 1 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Users className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">1. Acceptance of Terms</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                By creating an account, submitting a partner application, or using any SkyYield services, you acknowledge that you:
              </p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>Are at least 18 years of age</li>
                <li>Have the legal authority to enter into these Terms</li>
                <li>Will comply with all applicable laws and regulations</li>
                <li>Have read and understood our <Link href="/privacy-policy" className="text-[#0EA5E9] hover:underline">Privacy Policy</Link></li>
              </ul>
            </div>
          </section>

          {/* Section 2 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Globe className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">2. Description of Services</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                SkyYield operates a decentralized wireless network platform that enables partners to:
              </p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>Deploy and host 6G wireless hotspots</li>
                <li>Earn USD rewards for providing network coverage</li>
                <li>Participate in various partnership programs (Location Partner, Referral Partner, Channel Partner, Contractor, etc.)</li>
                <li>Access partner portals and management tools</li>
                <li>Receive payments and commissions</li>
              </ul>
            </div>
          </section>

          {/* Section 3 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Shield className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">3. Partner Accounts</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <h3 className="text-lg font-semibold text-white mb-3">Account Registration</h3>
              <p className="text-[#94A3B8] mb-4">
                To become a partner, you must complete our application process and provide accurate, complete information. You are responsible for maintaining the confidentiality of your account credentials.
              </p>

              <h3 className="text-lg font-semibold text-white mb-3">Account Responsibilities</h3>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>You are responsible for all activities under your account</li>
                <li>You must notify us immediately of any unauthorized access</li>
                <li>You may not share your account with others</li>
                <li>We reserve the right to suspend or terminate accounts that violate these Terms</li>
              </ul>
            </div>
          </section>

          {/* Section 4 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">4. Payments and Commissions</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                Partner earnings are subject to the following terms:
              </p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>Commission rates vary by partnership type and are specified in your partner agreement</li>
                <li>Payments are processed according to our standard payment schedule</li>
                <li>You are responsible for providing accurate payment information</li>
                <li>All payments are subject to applicable taxes; you are responsible for tax compliance</li>
                <li>We reserve the right to withhold payments pending verification or investigation</li>
                <li>Minimum payout thresholds may apply</li>
              </ul>
            </div>
          </section>

          {/* Section 5 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Scale className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">5. Partner Obligations</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">As a SkyYield partner, you agree to:</p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>Comply with all applicable laws and regulations</li>
                <li>Provide accurate information and documentation</li>
                <li>Maintain required equipment in good working condition</li>
                <li>Not engage in fraudulent or deceptive practices</li>
                <li>Not interfere with network operations or other partners</li>
                <li>Maintain the confidentiality of proprietary information</li>
                <li>Follow brand guidelines when representing SkyYield</li>
              </ul>
            </div>
          </section>

          {/* Section 6 - SMS Communications */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#10F981]/10 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-[#10F981]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">6. SMS Communications Consent</h2>
            </div>
            <div className="bg-gradient-to-br from-[#10F981]/5 to-[#0EA5E9]/5 rounded-xl p-6 border border-[#10F981]/20">
              <p className="text-[#CBD5E1] mb-6">
                By providing your mobile phone number and opting in to receive SMS messages from SkyYield, you expressly consent to the following:
              </p>

              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">Consent to Receive Messages</h3>
                  <p className="text-[#94A3B8]">
                    You consent to receive automated SMS/text messages from SkyYield at the mobile number provided. This consent is not a condition of becoming a partner or purchasing any goods or services.
                  </p>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">Types of Messages</h3>
                  <p className="text-[#94A3B8] mb-3">You may receive the following types of SMS messages:</p>
                  <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                    <li>Partner application and onboarding updates</li>
                    <li>Account verification and security codes</li>
                    <li>Payment confirmations and commission notifications</li>
                    <li>Hotspot deployment status and installation scheduling</li>
                    <li>Service alerts and important announcements</li>
                    <li>Appointment reminders and follow-ups</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">Message Frequency</h3>
                  <p className="text-[#94A3B8]">
                    Message frequency varies based on your account activity, partnership status, and transaction volume. You may receive multiple messages per week or month depending on your engagement with our services.
                  </p>
                </div>

                <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F]">
                  <h3 className="text-lg font-semibold text-white mb-2">Costs and Carrier Rates</h3>
                  <p className="text-[#94A3B8]">
                    <span className="text-[#10F981] font-semibold">Message and data rates may apply.</span> Standard messaging and data rates from your wireless carrier may apply to messages you send and receive. Check with your mobile carrier for details.
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F]">
                    <h4 className="text-white font-semibold mb-2">How to Opt Out</h4>
                    <p className="text-[#94A3B8]">
                      Reply <span className="text-[#10F981] font-mono font-bold">STOP</span> to any SMS message to unsubscribe. You will receive a confirmation message and will no longer receive SMS messages from us.
                    </p>
                  </div>
                  <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F]">
                    <h4 className="text-white font-semibold mb-2">How to Get Help</h4>
                    <p className="text-[#94A3B8]">
                      Reply <span className="text-[#0EA5E9] font-mono font-bold">HELP</span> to any SMS message for assistance, or email us at <a href="mailto:support@skyyield.io" className="text-[#0EA5E9] hover:underline">support@skyyield.io</a>.
                    </p>
                  </div>
                </div>

                <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F]">
                  <h4 className="text-white font-semibold mb-2">SMS Not Required</h4>
                  <p className="text-[#94A3B8]">
                    <span className="text-[#10F981] font-semibold">SMS consent is not required to become a SkyYield partner or to use our services.</span> You may opt out at any time without affecting your partnership status.
                  </p>
                </div>

                <p className="text-[#94A3B8]">
                  For complete details on how we handle your mobile phone number and SMS data, please review our <Link href="/privacy#sms" className="text-[#0EA5E9] hover:underline">SMS/Text Messaging Policy</Link> in our Privacy Policy.
                </p>
              </div>
            </div>
          </section>

          {/* Section 7 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Shield className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">7. Intellectual Property</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                All content, trademarks, and intellectual property on our platform are owned by SkyYield or our licensors. You may not:
              </p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>Copy, modify, or distribute our content without permission</li>
                <li>Use our trademarks without written authorization</li>
                <li>Reverse engineer our technology or software</li>
                <li>Remove any copyright or proprietary notices</li>
              </ul>
            </div>
          </section>

          {/* Section 8 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">8. Disclaimers and Limitations</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <h3 className="text-lg font-semibold text-white mb-3">Service Disclaimer</h3>
              <p className="text-[#94A3B8] mb-4">
                Our services are provided "as is" and "as available" without warranties of any kind, either express or implied. We do not guarantee uninterrupted or error-free service.
              </p>

              <h3 className="text-lg font-semibold text-white mb-3">Limitation of Liability</h3>
              <p className="text-[#94A3B8]">
                To the maximum extent permitted by law, SkyYield shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including loss of profits, data, or business opportunities.
              </p>
            </div>
          </section>

          {/* Section 9 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Clock className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">9. Termination</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                Either party may terminate the partnership relationship:
              </p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>With written notice as specified in your partner agreement</li>
                <li>Immediately for material breach of these Terms</li>
                <li>If required by law or regulatory action</li>
              </ul>
              <p className="text-[#94A3B8] mt-4">
                Upon termination, you must cease using our services and return any SkyYield equipment. Outstanding payments will be processed according to our standard procedures.
              </p>
            </div>
          </section>

          {/* Section 10 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Scale className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">10. Dispute Resolution</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                Any disputes arising from these Terms shall be:
              </p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>First attempted to be resolved through good-faith negotiation</li>
                <li>Subject to binding arbitration in accordance with AAA rules</li>
                <li>Governed by the laws of the State of Georgia</li>
                <li>Conducted on an individual basis (no class actions)</li>
              </ul>
            </div>
          </section>

          {/* Section 11 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <FileText className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">11. Changes to Terms</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8]">
                We may update these Terms from time to time. We will notify you of material changes by posting the updated Terms on our website and updating the "Last updated" date. Your continued use of our services after changes constitutes acceptance of the updated Terms.
              </p>
            </div>
          </section>

          {/* Contact Section */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">12. Contact Us</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                If you have questions about these Terms of Service, please contact us:
              </p>
              <div className="space-y-2 text-[#94A3B8]">
                <p><strong className="text-white">SkyYield</strong></p>
                <p>Email: <a href="mailto:legal@skyyield.io" className="text-[#0EA5E9] hover:underline">legal@skyyield.io</a></p>
                <p>Phone: (678) 203-5517</p>
                <p>Address: Atlanta, GA</p>
              </div>
            </div>
          </section>

        </div>
      </div>
    </div>
  )
}
