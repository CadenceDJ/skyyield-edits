"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"

interface BlogPost {
  id: string
  slug: string
  title: string
  summary: string
  content: string
  image: string
  image_url?: string
  author: string
  authorRole?: string
  authorBio?: string
  publishedAt: string
  published_at?: string
  readTime: string
  category: string
  tags: string[]
  sourceUrl?: string
  source_url?: string
}

export default function BlogArticlePage() {
  const params = useParams()
  const slug = params.slug as string

  const [post, setPost] = useState<BlogPost | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [shareModalOpen, setShareModalOpen] = useState(false)
  const [shareEmail, setShareEmail] = useState("")
  const [shareMessage, setShareMessage] = useState("")
  const [isSending, setIsSending] = useState(false)
  const [sendStatus, setSendStatus] = useState<string | null>(null)

  useEffect(() => {
    fetchArticle()
  }, [slug])

  const fetchArticle = async () => {
    try {
      // Use the Supabase-powered API (same as listing page)
      const response = await fetch(`/api/blog?slug=${slug}`)
      if (response.ok) {
        const data = await response.json()
        if (data.success && data.post) {
          setPost(data.post)
        } else {
          setNotFound(true)
        }
      } else {
        setNotFound(true)
      }
    } catch (error) {
      console.error("Error fetching article:", error)
      setNotFound(true)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSendEmail = async () => {
    if (!shareEmail || !post) return

    setIsSending(true)
    setSendStatus(null)

    try {
      const response = await fetch("/api/blog/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: shareEmail,
          postTitle: post.title,
          postSummary: post.summary,
          postUrl: typeof window !== "undefined" ? window.location.href : "",
          postImage: post.image || post.image_url,
          message: shareMessage,
        }),
      })

      if (!response.ok) throw new Error("Failed to send email")

      setSendStatus("success")
      setTimeout(() => {
        setShareModalOpen(false)
        setSendStatus(null)
      }, 2000)
    } catch (error) {
      setSendStatus("error")
    } finally {
      setIsSending(false)
    }
  }

  const formatDate = (dateStr: string) => {
    if (!dateStr) return ""
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric"
    })
  }

  // Process markdown-style content to HTML
  const processContent = (content: string) => {
    if (!content) return ""
    return content
      .replace(/## (.*)/g, '<h2 style="font-size: 28px; font-weight: bold; color: #FFFFFF; margin-top: 48px; margin-bottom: 16px;">$1</h2>')
      .replace(/### (.*)/g, '<h3 style="font-size: 22px; font-weight: bold; color: #FFFFFF; margin-top: 32px; margin-bottom: 12px;">$1</h3>')
      .replace(/\*\*(.*?)\*\*/g, '<strong style="color: #FFFFFF; font-weight: 600;">$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/- (.*)/g, '<li style="margin-left: 24px; margin-bottom: 8px; color: #CBD5E1;">$1</li>')
      .replace(/\n\n/g, '</p><p style="margin-bottom: 24px; color: #CBD5E1; line-height: 1.8;">')
  }

  // Get image with fallback
  const getImage = () => post?.image || post?.image_url || ""
  const getPublishedAt = () => post?.publishedAt || post?.published_at || ""
  const getSourceUrl = () => post?.sourceUrl || post?.source_url || ""

  if (isLoading) {
    return (
      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0A0F2C 0%, #0B0E28 100%)", color: "#FFFFFF", fontFamily: "system-ui, -apple-system, sans-serif", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ width: "48px", height: "48px", border: "3px solid #2D3B5F", borderTopColor: "#0EA5E9", borderRadius: "50%", animation: "spin 1s linear infinite", margin: "0 auto 16px" }} />
          <p style={{ color: "#94A3B8" }}>Loading article...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  if (notFound || !post) {
    return (
      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0A0F2C 0%, #0B0E28 100%)", color: "#FFFFFF", fontFamily: "system-ui, -apple-system, sans-serif", display: "flex", alignItems: "center", justifyContent: "center", paddingTop: "80px" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "64px", marginBottom: "24px" }}>📄</div>
          <h1 style={{ fontSize: "32px", marginBottom: "16px" }}>Article Not Found</h1>
          <p style={{ color: "#94A3B8", marginBottom: "24px" }}>The article you&apos;re looking for doesn&apos;t exist.</p>
          <Link href="/blog" style={{ color: "#0EA5E9", textDecoration: "none", fontWeight: "600" }}>
            ← Back to Blog
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0A0F2C 0%, #0B0E28 100%)", color: "#FFFFFF", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* Hero Section */}
      <div style={{ paddingTop: "100px", paddingBottom: "48px" }}>
        <div style={{ maxWidth: "900px", margin: "0 auto", padding: "0 24px" }}>
          {/* Back Link */}
          <Link href="/blog" style={{ color: "#0EA5E9", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "8px", marginBottom: "32px" }}>
            ← Back to Blog
          </Link>

          {/* Category & Date */}
          <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "16px" }}>
            <span style={{ padding: "6px 16px", backgroundColor: "rgba(14, 165, 233, 0.1)", color: "#0EA5E9", borderRadius: "9999px", fontSize: "14px", fontWeight: "500" }}>
              {post.category}
            </span>
            <span style={{ color: "#64748B", fontSize: "14px" }}>
              {formatDate(getPublishedAt())}
            </span>
            <span style={{ color: "#64748B", fontSize: "14px" }}>
              •
            </span>
            <span style={{ color: "#64748B", fontSize: "14px" }}>
              {post.readTime || "5 min read"}
            </span>
          </div>

          {/* Title */}
          <h1 style={{ fontSize: "42px", fontWeight: "bold", lineHeight: "1.2", marginBottom: "24px" }}>
            {post.title}
          </h1>

          {/* Summary */}
          <p style={{ fontSize: "20px", color: "#94A3B8", lineHeight: "1.6", marginBottom: "32px" }}>
            {post.summary}
          </p>

          {/* Author */}
          <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "32px" }}>
            <div style={{ width: "48px", height: "48px", borderRadius: "50%", background: "linear-gradient(135deg, #0EA5E9 0%, #10F981 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "bold", fontSize: "18px" }}>
              {post.author?.charAt(0) || "S"}
            </div>
            <div>
              <div style={{ fontWeight: "600" }}>{post.author || "SkyYield Team"}</div>
              <div style={{ color: "#64748B", fontSize: "14px" }}>{post.authorRole || "Content Team"}</div>
            </div>
          </div>

          {/* Featured Image */}
          {getImage() && (
            <div style={{ borderRadius: "16px", overflow: "hidden", marginBottom: "48px" }}>
              <img
                src={getImage()}
                alt={post.title}
                style={{ width: "100%", height: "auto", maxHeight: "500px", objectFit: "cover" }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Content Section */}
      <div style={{ maxWidth: "800px", margin: "0 auto", padding: "0 24px 80px" }}>
        {/* Article Content */}
        <div
          style={{ fontSize: "18px", lineHeight: "1.8", color: "#CBD5E1" }}
          dangerouslySetInnerHTML={{ __html: `<p style="margin-bottom: 24px; color: #CBD5E1; line-height: 1.8;">${processContent(post.content)}</p>` }}
        />

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div style={{ marginTop: "48px", paddingTop: "32px", borderTop: "1px solid #2D3B5F" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {post.tags.map((tag, index) => (
                <span
                  key={index}
                  style={{ padding: "6px 12px", backgroundColor: "#1A1F3A", border: "1px solid #2D3B5F", borderRadius: "6px", fontSize: "14px", color: "#94A3B8" }}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Source Link */}
        {getSourceUrl() && (
          <div style={{ marginTop: "32px", padding: "16px", backgroundColor: "#1A1F3A", border: "1px solid #2D3B5F", borderRadius: "8px" }}>
            <span style={{ color: "#64748B", fontSize: "14px" }}>Source: </span>
            <a
              href={getSourceUrl()}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#0EA5E9", textDecoration: "none", fontSize: "14px" }}
            >
              {new URL(getSourceUrl()).hostname.replace("www.", "")}
            </a>
          </div>
        )}

        {/* Share Section */}
        <div style={{ marginTop: "48px", paddingTop: "32px", borderTop: "1px solid #2D3B5F" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "16px" }}>
            <div>
              <h3 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "4px" }}>Share this article</h3>
              <p style={{ color: "#64748B", fontSize: "14px" }}>Help spread the knowledge</p>
            </div>
            <button
              onClick={() => setShareModalOpen(true)}
              style={{ padding: "12px 24px", backgroundColor: "#0EA5E9", color: "white", border: "none", borderRadius: "8px", fontWeight: "600", cursor: "pointer" }}
            >
              Share via Email
            </button>
          </div>
        </div>

        {/* Back to Blog */}
        <div style={{ marginTop: "48px", textAlign: "center" }}>
          <Link href="/blog" style={{ color: "#0EA5E9", textDecoration: "none", fontWeight: "600" }}>
            ← Back to all articles
          </Link>
        </div>
      </div>

      {/* Share Modal */}
      {shareModalOpen && (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: "16px" }}>
          <div style={{ backgroundColor: "#1A1F3A", borderRadius: "16px", padding: "32px", maxWidth: "480px", width: "100%" }}>
            <h3 style={{ fontSize: "24px", fontWeight: "bold", marginBottom: "24px" }}>Share Article</h3>

            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "8px", fontSize: "14px", color: "#94A3B8" }}>Recipient Email</label>
              <input
                type="email"
                value={shareEmail}
                onChange={(e) => setShareEmail(e.target.value)}
                placeholder="friend@example.com"
                style={{ width: "100%", padding: "12px 16px", backgroundColor: "#0A0F2C", border: "1px solid #2D3B5F", borderRadius: "8px", color: "white", fontSize: "16px" }}
              />
            </div>

            <div style={{ marginBottom: "24px" }}>
              <label style={{ display: "block", marginBottom: "8px", fontSize: "14px", color: "#94A3B8" }}>Personal Message (optional)</label>
              <textarea
                value={shareMessage}
                onChange={(e) => setShareMessage(e.target.value)}
                placeholder="I thought you might find this interesting..."
                rows={3}
                style={{ width: "100%", padding: "12px 16px", backgroundColor: "#0A0F2C", border: "1px solid #2D3B5F", borderRadius: "8px", color: "white", fontSize: "16px", resize: "none" }}
              />
            </div>

            {sendStatus === "success" && (
              <div style={{ padding: "12px", backgroundColor: "rgba(16, 249, 129, 0.1)", border: "1px solid rgba(16, 249, 129, 0.3)", borderRadius: "8px", marginBottom: "16px", color: "#10F981", textAlign: "center" }}>
                Email sent successfully!
              </div>
            )}

            {sendStatus === "error" && (
              <div style={{ padding: "12px", backgroundColor: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.3)", borderRadius: "8px", marginBottom: "16px", color: "#EF4444", textAlign: "center" }}>
                Failed to send email. Please try again.
              </div>
            )}

            <div style={{ display: "flex", gap: "12px" }}>
              <button
                onClick={() => setShareModalOpen(false)}
                style={{ flex: 1, padding: "12px", backgroundColor: "#2D3B5F", color: "white", border: "none", borderRadius: "8px", fontWeight: "600", cursor: "pointer" }}
              >
                Cancel
              </button>
              <button
                onClick={handleSendEmail}
                disabled={!shareEmail || isSending}
                style={{ flex: 1, padding: "12px", backgroundColor: "#0EA5E9", color: "white", border: "none", borderRadius: "8px", fontWeight: "600", cursor: "pointer", opacity: !shareEmail || isSending ? 0.5 : 1 }}
              >
                {isSending ? "Sending..." : "Send Email"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
