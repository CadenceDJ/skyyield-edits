'use client'

import Link from 'next/link'
import { Shield, ArrowLeft, MessageSquare, Lock, Eye, UserCheck, Bell, Phone } from 'lucide-react'

export default function PrivacyPage() {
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
              <Shield className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-white">Privacy Policy</h1>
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
              SkyYield ("we," "us," or "our") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our website, use our services, or become a partner in our decentralized wireless network.
            </p>
          </section>

          {/* Section 1 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Eye className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">1. Information We Collect</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <h3 className="text-lg font-semibold text-white mb-3">Personal Information</h3>
              <p className="text-[#94A3B8] mb-4">We may collect personal information that you voluntarily provide, including:</p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>Name and contact information (email address, phone number, mailing address)</li>
                <li>Business information (company name, business type, EIN)</li>
                <li>Financial information for payment processing (bank account details, payment preferences)</li>
                <li>Government-issued identification for verification purposes</li>
                <li>Location data for hotspot deployment and coverage mapping</li>
                <li>Mobile phone number for SMS communications</li>
              </ul>

              <h3 className="text-lg font-semibold text-white mt-6 mb-3">Automatically Collected Information</h3>
              <p className="text-[#94A3B8] mb-4">When you access our services, we automatically collect:</p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>Device information (IP address, browser type, operating system)</li>
                <li>Usage data (pages visited, time spent, click patterns)</li>
                <li>Cookies and similar tracking technologies</li>
              </ul>
            </div>
          </section>

          {/* Section 2 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <UserCheck className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">2. How We Use Your Information</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">We use the information we collect to:</p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>Process your partner application and manage your account</li>
                <li>Facilitate hotspot deployment and network operations</li>
                <li>Process payments and commissions</li>
                <li>Send transactional communications (order confirmations, payment notifications)</li>
                <li>Send SMS notifications about your account and partnership status</li>
                <li>Provide customer support and respond to inquiries</li>
                <li>Improve our services and develop new features</li>
                <li>Comply with legal obligations and protect our rights</li>
              </ul>
            </div>
          </section>

          {/* Section 3 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Lock className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">3. Information Sharing and Disclosure</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">We may share your information with:</p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li><strong className="text-white">Service Providers:</strong> Third parties who perform services on our behalf (payment processing, cloud hosting, analytics)</li>
                <li><strong className="text-white">Business Partners:</strong> When necessary to fulfill partnership obligations</li>
                <li><strong className="text-white">Legal Requirements:</strong> When required by law, subpoena, or legal process</li>
                <li><strong className="text-white">Business Transfers:</strong> In connection with a merger, acquisition, or sale of assets</li>
              </ul>
            </div>
          </section>

          {/* Section 4 - SMS Policy */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#10F981]/10 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-[#10F981]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">4. SMS/Text Messaging Policy</h2>
            </div>
            <div className="bg-gradient-to-br from-[#10F981]/5 to-[#0EA5E9]/5 rounded-xl p-6 border border-[#10F981]/20">
              <p className="text-[#CBD5E1] mb-6">
                When you provide your mobile phone number and consent to receive SMS messages from SkyYield, you agree to the following terms:
              </p>

              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-white mb-2 flex items-center">
                    <Phone className="w-5 h-5 text-[#10F981] mr-2" />
                    Consent and Data Protection
                  </h3>
                  <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F]">
                    <p className="text-[#10F981] font-semibold mb-2">
                      We do not sell, rent, lease, or share your mobile phone number or SMS opt-in consent with any third parties or affiliates for marketing or promotional purposes.
                    </p>
                    <p className="text-[#94A3B8]">
                      Your phone number is used solely for sending you SMS messages related to your SkyYield partnership, account notifications, and service updates.
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">Types of Messages</h3>
                  <p className="text-[#94A3B8] mb-3">By opting in, you may receive SMS messages including:</p>
                  <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                    <li>Partner application status updates</li>
                    <li>Account verification codes</li>
                    <li>Payment and commission notifications</li>
                    <li>Hotspot deployment and installation updates</li>
                    <li>Important service announcements</li>
                    <li>Appointment and scheduling reminders</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">Message Frequency</h3>
                  <p className="text-[#94A3B8]">
                    Message frequency varies based on your account activity and partnership status. You may receive multiple messages per month depending on transactions and updates related to your account.
                  </p>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">Message and Data Rates</h3>
                  <p className="text-[#94A3B8]">
                    Message and data rates may apply. Please check with your mobile carrier for details about your text messaging plan.
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F]">
                    <h4 className="text-white font-semibold mb-2">Opt-Out Instructions</h4>
                    <p className="text-[#94A3B8]">
                      To stop receiving SMS messages, reply <span className="text-[#10F981] font-mono font-bold">STOP</span> to any message. You will receive a confirmation and no further messages will be sent.
                    </p>
                  </div>
                  <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F]">
                    <h4 className="text-white font-semibold mb-2">Help and Support</h4>
                    <p className="text-[#94A3B8]">
                      For assistance, reply <span className="text-[#0EA5E9] font-mono font-bold">HELP</span> to any message or contact us at <a href="mailto:support@skyyield.io" className="text-[#0EA5E9] hover:underline">support@skyyield.io</a>.
                    </p>
                  </div>
                </div>

                <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F]">
                  <h4 className="text-white font-semibold mb-2">Carrier Liability</h4>
                  <p className="text-[#94A3B8]">
                    Carriers are not liable for delayed or undelivered messages. Message delivery is subject to effective transmission from your mobile carrier.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Section 5 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Lock className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">5. Data Security</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8]">
                We implement appropriate technical and organizational security measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. These measures include encryption, secure servers, and regular security assessments. However, no method of transmission over the Internet or electronic storage is 100% secure.
              </p>
            </div>
          </section>

          {/* Section 6 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <UserCheck className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">6. Your Rights and Choices</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">You have the right to:</p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>Access and receive a copy of your personal information</li>
                <li>Correct inaccurate or incomplete information</li>
                <li>Request deletion of your personal information (subject to legal requirements)</li>
                <li>Opt out of marketing communications</li>
                <li>Opt out of SMS messages by replying STOP</li>
                <li>Withdraw consent where processing is based on consent</li>
              </ul>
              <p className="text-[#94A3B8] mt-4">
                To exercise these rights, contact us at <a href="mailto:privacy@skyyield.io" className="text-[#0EA5E9] hover:underline">privacy@skyyield.io</a>.
              </p>
            </div>
          </section>

          {/* Section 7 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Bell className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">7. Cookies and Tracking</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8]">
                We use cookies and similar technologies to enhance your experience, analyze usage patterns, and deliver personalized content. You can control cookie preferences through your browser settings. Disabling cookies may affect some functionality of our services.
              </p>
            </div>
          </section>

          {/* Section 8 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Shield className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">8. Children's Privacy</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8]">
                Our services are not intended for individuals under 18 years of age. We do not knowingly collect personal information from children. If we become aware that we have collected information from a child, we will take steps to delete that information.
              </p>
            </div>
          </section>

          {/* Section 9 */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Eye className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">9. Changes to This Policy</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8]">
                We may update this Privacy Policy from time to time. We will notify you of any material changes by posting the updated policy on our website and updating the "Last updated" date. Your continued use of our services after changes constitutes acceptance of the updated policy.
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
                If you have questions about this Privacy Policy or our data practices, please contact us:
              </p>
              <div className="space-y-2 text-[#94A3B8]">
                <p><strong className="text-white">SkyYield</strong></p>
                <p>Email: <a href="mailto:privacy@skyyield.io" className="text-[#0EA5E9] hover:underline">privacy@skyyield.io</a></p>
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
