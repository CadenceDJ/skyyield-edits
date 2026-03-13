import { Metadata } from 'next'
import Link from 'next/link'
import { Shield, ArrowLeft, MessageSquare, Lock, Eye, UserCheck, Bell, Phone, Database, Trash2 } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Privacy Policy | SkyYield Partner Notifications',
  description: 'SkyYield LLC Privacy Policy - Learn how we collect, use, and protect your personal information including SMS/text messaging data.',
  openGraph: {
    title: 'Privacy Policy | SkyYield',
    description: 'Privacy Policy for SkyYield Partner Notifications program.',
    type: 'website',
  },
}

export default function PrivacyPolicyPage() {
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
          <p className="text-[#94A3B8]">Last updated: February 2026</p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="prose prose-invert max-w-none">

          {/* Introduction */}
          <section className="mb-12">
            <p className="text-[#CBD5E1] text-lg leading-relaxed">
              SkyYield, operated by <strong className="text-white">SkyYield LLC</strong> (&quot;we,&quot; &quot;us,&quot; or &quot;our&quot;), is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our services, including our partner portal, SMS notification services, and related programs.
            </p>
          </section>

          {/* Section 1: Information We Collect */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Eye className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">1. Information We Collect</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <h3 className="text-lg font-semibold text-white mb-3">Personal Information</h3>
              <p className="text-[#94A3B8] mb-4">We collect the following personal information when you register as a partner or use our services:</p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li><strong className="text-white">Name</strong> - Your full legal name for account identification</li>
                <li><strong className="text-white">Email address</strong> - For account communications and notifications</li>
                <li><strong className="text-white">Phone number</strong> - For SMS notifications and account verification</li>
                <li><strong className="text-white">Business information</strong> - Company name, business type, EIN/Tax ID, and business address</li>
                <li><strong className="text-white">Payment information</strong> - Bank account details for commission payments</li>
              </ul>

              <h3 className="text-lg font-semibold text-white mt-6 mb-3">Automatically Collected Information</h3>
              <p className="text-[#94A3B8] mb-4">When you access our services, we may automatically collect:</p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li>Device information (IP address, browser type, operating system)</li>
                <li>Usage data (pages visited, features used, timestamps)</li>
                <li>Cookies and similar tracking technologies</li>
              </ul>
            </div>
          </section>

          {/* Section 2: How We Use Your Information */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <UserCheck className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">2. How We Use Your Information</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">We use your personal information for the following purposes:</p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li><strong className="text-white">Account Management</strong> - Creating and maintaining your partner account</li>
                <li><strong className="text-white">SMS Notifications</strong> - Sending text messages about your account activity, earnings, and important updates</li>
                <li><strong className="text-white">Service Updates</strong> - Informing you about changes to our platform, new features, and service announcements</li>
                <li><strong className="text-white">Payment Processing</strong> - Processing commissions and earnings payments</li>
                <li><strong className="text-white">Customer Support</strong> - Responding to your inquiries and providing assistance</li>
                <li><strong className="text-white">Legal Compliance</strong> - Meeting our regulatory and legal obligations</li>
              </ul>
            </div>
          </section>

          {/* Section 3: SMS/Text Messaging Disclosure */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#10F981]/10 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-[#10F981]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">3. SMS/Text Messaging Disclosure</h2>
            </div>
            <div className="bg-gradient-to-br from-[#10F981]/5 to-[#0EA5E9]/5 rounded-xl p-6 border border-[#10F981]/20">
              <p className="text-[#CBD5E1] mb-6">
                By providing your mobile phone number and opting in to receive SMS messages from SkyYield, you agree to the following:
              </p>

              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-white mb-2 flex items-center">
                    <Phone className="w-5 h-5 text-[#10F981] mr-2" />
                    Message Frequency
                  </h3>
                  <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F]">
                    <p className="text-[#94A3B8]">
                      <strong className="text-white">Message frequency varies based on your account activity.</strong> You may receive messages related to earnings updates, payment notifications, document signing reminders, and account alerts. The number of messages depends on your partnership activity and account status.
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">Message and Data Rates</h3>
                  <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#2D3B5F]">
                    <p className="text-[#10F981] font-semibold text-lg">
                      Message and data rates may apply.
                    </p>
                    <p className="text-[#94A3B8] mt-2">
                      Standard messaging and data rates from your wireless carrier may apply. Please check with your mobile carrier for details about your text messaging plan.
                    </p>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#10F981]/30">
                    <h4 className="text-white font-semibold mb-2">How to Opt-Out</h4>
                    <p className="text-[#94A3B8]">
                      To stop receiving SMS messages, reply <span className="text-[#10F981] font-mono font-bold text-lg">STOP</span> to any message from SkyYield. You will receive a confirmation message and no further SMS messages will be sent.
                    </p>
                  </div>
                  <div className="bg-[#0A0F2C] rounded-lg p-4 border border-[#0EA5E9]/30">
                    <h4 className="text-white font-semibold mb-2">How to Get Help</h4>
                    <p className="text-[#94A3B8]">
                      For assistance, reply <span className="text-[#0EA5E9] font-mono font-bold text-lg">HELP</span> to any message, or contact us at <a href="mailto:partners@skyyield.io" className="text-[#0EA5E9] hover:underline">partners@skyyield.io</a>.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Section 4: Data Sharing */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Lock className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">4. Data Sharing and Third Parties</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <div className="bg-[#10F981]/10 rounded-lg p-4 border border-[#10F981]/30 mb-6">
                <p className="text-[#10F981] font-semibold">
                  We do NOT sell, rent, or share your personal information with third parties for marketing purposes.
                </p>
              </div>
              <p className="text-[#94A3B8] mb-4">We may share your information only in the following limited circumstances:</p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li><strong className="text-white">Service Providers:</strong> Trusted third parties who help us operate our services (payment processors, SMS delivery, cloud hosting)</li>
                <li><strong className="text-white">Legal Requirements:</strong> When required by law, subpoena, or legal process</li>
                <li><strong className="text-white">Business Transfers:</strong> In connection with a merger, acquisition, or sale of assets</li>
                <li><strong className="text-white">Protection of Rights:</strong> To protect the safety, rights, or property of SkyYield or others</li>
              </ul>
            </div>
          </section>

          {/* Section 5: Data Retention */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Database className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">5. Data Retention Policy</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                We retain your personal information for as long as necessary to fulfill the purposes outlined in this Privacy Policy, unless a longer retention period is required by law.
              </p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside">
                <li><strong className="text-white">Active Accounts:</strong> Data is retained while your partnership account remains active</li>
                <li><strong className="text-white">Closed Accounts:</strong> Data may be retained for up to 7 years for tax and legal compliance purposes</li>
                <li><strong className="text-white">SMS Consent Records:</strong> Opt-in/opt-out records are retained for compliance documentation</li>
                <li><strong className="text-white">Communication Logs:</strong> SMS and email logs may be retained for up to 3 years for service quality and dispute resolution</li>
              </ul>
            </div>
          </section>

          {/* Section 6: Data Deletion Requests */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">6. Your Rights and Data Deletion</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">You have the following rights regarding your personal information:</p>
              <ul className="text-[#94A3B8] space-y-2 list-disc list-inside mb-6">
                <li><strong className="text-white">Access:</strong> Request a copy of the personal information we hold about you</li>
                <li><strong className="text-white">Correction:</strong> Request correction of inaccurate or incomplete information</li>
                <li><strong className="text-white">Deletion:</strong> Request deletion of your personal information (subject to legal retention requirements)</li>
                <li><strong className="text-white">Opt-out:</strong> Opt out of SMS communications by replying STOP</li>
              </ul>

              <div className="bg-[#0EA5E9]/10 rounded-lg p-4 border border-[#0EA5E9]/30">
                <h4 className="text-white font-semibold mb-2">How to Request Data Deletion</h4>
                <p className="text-[#94A3B8]">
                  To request deletion of your personal data, please email us at{' '}
                  <a href="mailto:partners@skyyield.io" className="text-[#0EA5E9] hover:underline font-semibold">partners@skyyield.io</a>{' '}
                  with the subject line &quot;Data Deletion Request.&quot; We will respond to your request within 30 days.
                </p>
              </div>
            </div>
          </section>

          {/* Section 7: Data Security */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Lock className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">7. Data Security</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8]">
                We implement appropriate technical and organizational security measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. These measures include encryption, secure servers, access controls, and regular security assessments. However, no method of transmission over the Internet or electronic storage is 100% secure.
              </p>
            </div>
          </section>

          {/* Section 8: Changes */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <Bell className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">8. Changes to This Policy</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8]">
                We may update this Privacy Policy from time to time. We will notify you of any material changes by posting the updated policy on our website and updating the &quot;Last updated&quot; date. Your continued use of our services after changes constitutes acceptance of the updated policy.
              </p>
            </div>
          </section>

          {/* Contact Section */}
          <section className="mb-12">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-[#0EA5E9]/10 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-2xl font-bold text-white m-0">9. Contact Us</h2>
            </div>
            <div className="bg-[#1A1F3A] rounded-xl p-6 border border-[#2D3B5F]">
              <p className="text-[#94A3B8] mb-4">
                If you have questions about this Privacy Policy or our data practices, please contact us:
              </p>
              <div className="space-y-2 text-[#94A3B8]">
                <p><strong className="text-white">SkyYield LLC</strong></p>
                <p>Email: <a href="mailto:partners@skyyield.io" className="text-[#0EA5E9] hover:underline">partners@skyyield.io</a></p>
                <p>Phone: (404) 341-5888</p>
              </div>
            </div>
          </section>

          {/* Related Links */}
          <section className="mb-12">
            <div className="bg-[#1A1F3A]/50 rounded-xl p-6 border border-[#2D3B5F]">
              <h3 className="text-lg font-semibold text-white mb-4">Related Documents</h3>
              <div className="flex flex-wrap gap-4">
                <Link
                  href="/terms-of-service"
                  className="inline-flex items-center px-4 py-2 bg-[#0EA5E9]/10 border border-[#0EA5E9]/30 rounded-lg text-[#0EA5E9] hover:bg-[#0EA5E9]/20 transition-colors"
                >
                  Terms of Service
                </Link>
              </div>
            </div>
          </section>

        </div>
      </div>
    </div>
  )
}
