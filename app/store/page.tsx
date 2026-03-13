"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"

interface Product {
  id: string
  priceId: string
  stripeProductId?: string
  name: string
  description: string
  sku: string
  category: string
  manufacturer: string
  msrp: number
  storePrice: number
  features: string
  availability: string
  productUrl: string
  images: string[]
}

interface CartItem {
  product: Product
  quantity: number
}

const categories = ["All", "Access Points", "Switches", "Gateways", "Cameras", "Accessories"]

export default function StorePage() {
  const [products, setProducts] = useState<Product[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedCategory, setSelectedCategory] = useState("All")
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [cart, setCart] = useState<CartItem[]>([])
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [isCheckingOut, setIsCheckingOut] = useState(false)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)

  useEffect(() => {
    fetchProducts()
  }, [])

  const fetchProducts = async () => {
    try {
      setIsLoading(true)
      setLoadError(null)

      const response = await fetch("/api/products")

      if (!response.ok) {
        throw new Error("Failed to load products")
      }

      const data = await response.json()

      if (data.products && Array.isArray(data.products)) {
        // Only show visible products
        const visibleProducts = data.products.filter((p: any) => p.showInStore !== false)
        setProducts(visibleProducts)
      } else {
        setProducts([])
      }
    } catch (error) {
      console.error("Error fetching products:", error)
      setLoadError("Unable to load products. Please try again later.")
    } finally {
      setIsLoading(false)
    }
  }

  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      const matchesCategory = selectedCategory === "All" || product.category === selectedCategory
      const matchesSearch = searchQuery === "" ||
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.description.toLowerCase().includes(searchQuery.toLowerCase())
      return matchesCategory && matchesSearch
    })
  }, [products, selectedCategory, searchQuery])

  const addToCart = (product: Product) => {
    const existingItem = cart.find(item => item.product.id === product.id)
    if (existingItem) {
      setCart(cart.map(item =>
        item.product.id === product.id
          ? { ...item, quantity: item.quantity + 1 }
          : item
      ))
    } else {
      setCart([...cart, { product, quantity: 1 }])
    }
    setSelectedProduct(null)
    setIsCartOpen(true)
  }

  const removeFromCart = (productId: string) => {
    setCart(cart.filter(item => item.product.id !== productId))
  }

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId)
    } else {
      setCart(cart.map(item =>
        item.product.id === productId
          ? { ...item, quantity }
          : item
      ))
    }
  }

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + (item.product.storePrice * item.quantity), 0)
  }, [cart])

  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  const handleCheckout = async () => {
    if (cart.length === 0) return

    setIsCheckingOut(true)
    setCheckoutError(null)

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cartItems: cart.map(item => ({
            product: {
              id: item.product.id,
              name: item.product.name,
              sku: item.product.sku,
              partnerPrice: item.product.storePrice,
              description: item.product.description,
              priceId: item.product.priceId
            },
            quantity: item.quantity,
            addOns: []
          }))
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Checkout failed")
      }

      if (data.url) {
        window.location.href = data.url
      } else {
        throw new Error("No checkout URL returned")
      }
    } catch (error) {
      console.error("Checkout error:", error)
      setCheckoutError(error instanceof Error ? error.message : "An error occurred during checkout")
    } finally {
      setIsCheckingOut(false)
    }
  }

  const getProductImage = (product: Product) => {
    if (product.images && product.images.length > 0 && product.images[0]) {
      return product.images[0]
    }
    return "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80"
  }

  // Loading state
  if (isLoading) {
    return (
      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0A0F2C 0%, #0B0E28 100%)", color: "#FFFFFF", fontFamily: "system-ui, -apple-system, sans-serif", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ width: "48px", height: "48px", border: "3px solid #2D3B5F", borderTopColor: "#0EA5E9", borderRadius: "50%", animation: "spin 1s linear infinite", margin: "0 auto 16px" }} />
          <p style={{ color: "#94A3B8" }}>Loading products...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  // Error state
  if (loadError) {
    return (
      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0A0F2C 0%, #0B0E28 100%)", color: "#FFFFFF", fontFamily: "system-ui, -apple-system, sans-serif", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", maxWidth: "400px", padding: "24px" }}>
          <div style={{ fontSize: "48px", marginBottom: "24px" }}>⚠️</div>
          <h2 style={{ fontSize: "24px", marginBottom: "8px" }}>Unable to Load Store</h2>
          <p style={{ color: "#94A3B8", marginBottom: "24px" }}>{loadError}</p>
          <button
            onClick={() => fetchProducts()}
            style={{ padding: "12px 24px", borderRadius: "8px", fontSize: "16px", fontWeight: "600", cursor: "pointer", border: "none", background: "linear-gradient(135deg, #0EA5E9 0%, #06B6D4 100%)", color: "#fff" }}
          >
            Try Again
          </button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0A0F2C 0%, #0B0E28 100%)", color: "#FFFFFF", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* Header */}
      <div style={{ paddingTop: "120px", paddingBottom: "32px", textAlign: "center" }}>
        <h1 style={{ fontSize: "48px", fontWeight: "bold", marginBottom: "16px" }}>
          SkyYield <span style={{ color: "#0EA5E9" }}>Store</span>
        </h1>
        <p style={{ color: "#94A3B8", fontSize: "18px", maxWidth: "600px", margin: "0 auto" }}>
          Professional WiFi equipment for your network deployment needs
        </p>
      </div>

      {/* Search and Filter Bar */}
      <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "0 24px 32px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "center", justifyContent: "space-between" }}>
          {/* Search */}
          <div style={{ position: "relative", flex: "1", minWidth: "250px", maxWidth: "400px" }}>
            <input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: "100%", padding: "12px 16px 12px 44px", borderRadius: "8px", border: "1px solid #2D3B5F", backgroundColor: "#1A1F3A", color: "#FFFFFF", fontSize: "14px" }}
            />
            <span style={{ position: "absolute", left: "16px", top: "50%", transform: "translateY(-50%)", color: "#64748B" }}>🔍</span>
          </div>

          {/* Categories */}
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {categories.map(category => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "9999px",
                  fontSize: "14px",
                  fontWeight: "500",
                  cursor: "pointer",
                  border: "none",
                  backgroundColor: selectedCategory === category ? "#0EA5E9" : "#1A1F3A",
                  color: selectedCategory === category ? "#FFFFFF" : "#94A3B8",
                  transition: "all 0.2s"
                }}
              >
                {category}
              </button>
            ))}
          </div>

          {/* Cart Button */}
          <button
            onClick={() => setIsCartOpen(true)}
            style={{
              position: "relative",
              padding: "12px 20px",
              borderRadius: "8px",
              fontSize: "14px",
              fontWeight: "600",
              cursor: "pointer",
              border: "none",
              backgroundColor: "#10F981",
              color: "#0A0F2C",
              display: "flex",
              alignItems: "center",
              gap: "8px"
            }}
          >
            🛒 Cart
            {cartItemCount > 0 && (
              <span style={{
                position: "absolute",
                top: "-8px",
                right: "-8px",
                width: "24px",
                height: "24px",
                borderRadius: "50%",
                backgroundColor: "#EF4444",
                color: "#FFFFFF",
                fontSize: "12px",
                fontWeight: "bold",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}>
                {cartItemCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Products Grid */}
      <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "0 24px 64px" }}>
        {filteredProducts.length === 0 ? (
          <div style={{ textAlign: "center", padding: "64px", backgroundColor: "#1A1F3A", borderRadius: "16px", border: "1px solid #2D3B5F" }}>
            <div style={{ fontSize: "48px", marginBottom: "16px" }}>📦</div>
            <h3 style={{ fontSize: "20px", marginBottom: "8px" }}>
              {products.length === 0 ? "Store Coming Soon" : "No Products Found"}
            </h3>
            <p style={{ color: "#94A3B8" }}>
              {products.length === 0
                ? "We're adding products to our store. Check back soon!"
                : "Try adjusting your search or filter criteria"}
            </p>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "24px" }}>
            {filteredProducts.map(product => (
              <div
                key={product.id}
                onClick={() => setSelectedProduct(product)}
                style={{
                  backgroundColor: "#1A1F3A",
                  border: "1px solid #2D3B5F",
                  borderRadius: "16px",
                  overflow: "hidden",
                  cursor: "pointer",
                  transition: "all 0.2s",
                }}
                onMouseOver={(e) => e.currentTarget.style.borderColor = "#0EA5E9"}
                onMouseOut={(e) => e.currentTarget.style.borderColor = "#2D3B5F"}
              >
                {/* Product Image */}
                <div style={{ position: "relative", height: "200px", backgroundColor: "#0A0F2C" }}>
                  <img
                    src={getProductImage(product)}
                    alt={product.name}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80"
                    }}
                  />
                  {/* Category Badge */}
                  <span style={{
                    position: "absolute",
                    top: "12px",
                    left: "12px",
                    padding: "4px 12px",
                    borderRadius: "9999px",
                    fontSize: "12px",
                    fontWeight: "500",
                    backgroundColor: "rgba(14, 165, 233, 0.9)",
                    color: "#FFFFFF"
                  }}>
                    {product.category}
                  </span>
                  {/* Availability Badge */}
                  {product.availability && product.availability !== "In Stock" && (
                    <span style={{
                      position: "absolute",
                      top: "12px",
                      right: "12px",
                      padding: "4px 12px",
                      borderRadius: "9999px",
                      fontSize: "12px",
                      fontWeight: "500",
                      backgroundColor: product.availability === "Out of Stock" ? "rgba(239, 68, 68, 0.9)" : "rgba(251, 191, 36, 0.9)",
                      color: "#FFFFFF"
                    }}>
                      {product.availability}
                    </span>
                  )}
                </div>

                {/* Product Info */}
                <div style={{ padding: "20px" }}>
                  <h3 style={{ fontSize: "16px", fontWeight: "600", marginBottom: "8px", color: "#FFFFFF" }}>
                    {product.name}
                  </h3>
                  <p style={{ fontSize: "13px", color: "#94A3B8", marginBottom: "16px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                    {product.description}
                  </p>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      {product.msrp > product.storePrice && (
                        <div style={{ fontSize: "12px", textDecoration: "line-through", color: "#64748B" }}>
                          MSRP ${product.msrp.toFixed(2)}
                        </div>
                      )}
                      <div style={{ fontSize: "24px", fontWeight: "bold", color: "#10F981" }}>
                        ${product.storePrice.toFixed(2)}
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        addToCart(product)
                      }}
                      disabled={product.availability === "Out of Stock"}
                      style={{
                        padding: "10px 20px",
                        borderRadius: "8px",
                        fontSize: "14px",
                        fontWeight: "600",
                        cursor: product.availability === "Out of Stock" ? "not-allowed" : "pointer",
                        border: "none",
                        backgroundColor: product.availability === "Out of Stock" ? "#64748B" : "#0EA5E9",
                        color: "#FFFFFF",
                        opacity: product.availability === "Out of Stock" ? 0.5 : 1
                      }}
                    >
                      {product.availability === "Out of Stock" ? "Sold Out" : "Add to Cart"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div
          style={{ position: "fixed", inset: 0, zIndex: 50, backgroundColor: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
          onClick={() => setSelectedProduct(null)}
        >
          <div
            style={{ backgroundColor: "#1A1F3A", borderRadius: "16px", maxWidth: "800px", width: "100%", maxHeight: "90vh", overflow: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px", borderBottom: "1px solid #2D3B5F" }}>
              <h2 style={{ fontSize: "20px", fontWeight: "bold" }}>{selectedProduct.name}</h2>
              <button
                onClick={() => setSelectedProduct(null)}
                style={{ padding: "8px", backgroundColor: "transparent", border: "none", color: "#94A3B8", cursor: "pointer", fontSize: "24px" }}
              >
                ×
              </button>
            </div>

            {/* Modal Content */}
            <div style={{ padding: "24px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                {/* Image */}
                <div style={{ backgroundColor: "#0A0F2C", borderRadius: "12px", overflow: "hidden" }}>
                  <img
                    src={getProductImage(selectedProduct)}
                    alt={selectedProduct.name}
                    style={{ width: "100%", height: "300px", objectFit: "cover" }}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80"
                    }}
                  />
                </div>

                {/* Details */}
                <div>
                  <div style={{ marginBottom: "16px" }}>
                    <span style={{ padding: "4px 12px", borderRadius: "9999px", fontSize: "12px", backgroundColor: "rgba(14, 165, 233, 0.2)", color: "#0EA5E9" }}>
                      {selectedProduct.category}
                    </span>
                    {selectedProduct.manufacturer && (
                      <span style={{ marginLeft: "8px", color: "#64748B", fontSize: "14px" }}>
                        by {selectedProduct.manufacturer}
                      </span>
                    )}
                  </div>

                  <p style={{ color: "#94A3B8", marginBottom: "24px", lineHeight: "1.6" }}>
                    {selectedProduct.description}
                  </p>

                  {selectedProduct.features && (
                    <div style={{ marginBottom: "24px" }}>
                      <h4 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "8px", color: "#64748B" }}>Features</h4>
                      <p style={{ color: "#CBD5E1", fontSize: "14px", lineHeight: "1.6" }}>{selectedProduct.features}</p>
                    </div>
                  )}

                  <div style={{ marginBottom: "24px" }}>
                    <div style={{ fontSize: "14px", color: "#64748B", marginBottom: "4px" }}>SKU: {selectedProduct.sku}</div>
                    <div style={{ fontSize: "14px", color: selectedProduct.availability === "In Stock" ? "#10F981" : "#FBBF24" }}>
                      {selectedProduct.availability || "In Stock"}
                    </div>
                  </div>

                  {/* Price */}
                  <div style={{ marginBottom: "24px" }}>
                    {selectedProduct.msrp > selectedProduct.storePrice && (
                      <div style={{ fontSize: "14px", textDecoration: "line-through", color: "#64748B" }}>
                        MSRP ${selectedProduct.msrp.toFixed(2)}
                      </div>
                    )}
                    <div style={{ fontSize: "32px", fontWeight: "bold", color: "#10F981" }}>
                      ${selectedProduct.storePrice.toFixed(2)}
                    </div>
                  </div>

                  {/* Add to Cart Button */}
                  <button
                    onClick={() => addToCart(selectedProduct)}
                    disabled={selectedProduct.availability === "Out of Stock"}
                    style={{
                      width: "100%",
                      padding: "16px",
                      borderRadius: "8px",
                      fontSize: "16px",
                      fontWeight: "600",
                      cursor: selectedProduct.availability === "Out of Stock" ? "not-allowed" : "pointer",
                      border: "none",
                      background: selectedProduct.availability === "Out of Stock" ? "#64748B" : "linear-gradient(135deg, #0EA5E9 0%, #06B6D4 100%)",
                      color: "#FFFFFF",
                      opacity: selectedProduct.availability === "Out of Stock" ? 0.5 : 1
                    }}
                  >
                    {selectedProduct.availability === "Out of Stock" ? "Out of Stock" : "Add to Cart"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cart Sidebar */}
      {isCartOpen && (
        <div
          style={{ position: "fixed", inset: 0, zIndex: 50, backgroundColor: "rgba(0,0,0,0.5)" }}
          onClick={() => setIsCartOpen(false)}
        >
          <div
            style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: "100%", maxWidth: "420px", backgroundColor: "#1A1F3A", boxShadow: "-4px 0 24px rgba(0,0,0,0.3)" }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cart Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px", borderBottom: "1px solid #2D3B5F" }}>
              <h2 style={{ fontSize: "20px", fontWeight: "bold" }}>🛒 Your Cart ({cartItemCount})</h2>
              <button
                onClick={() => setIsCartOpen(false)}
                style={{ padding: "8px", backgroundColor: "transparent", border: "none", color: "#94A3B8", cursor: "pointer", fontSize: "24px" }}
              >
                ×
              </button>
            </div>

            {/* Cart Items */}
            <div style={{ padding: "20px", height: "calc(100vh - 280px)", overflowY: "auto" }}>
              {cart.length === 0 ? (
                <div style={{ textAlign: "center", padding: "48px 0" }}>
                  <div style={{ fontSize: "48px", marginBottom: "16px" }}>🛒</div>
                  <p style={{ color: "#94A3B8" }}>Your cart is empty</p>
                  <button
                    onClick={() => setIsCartOpen(false)}
                    style={{ marginTop: "16px", padding: "12px 24px", borderRadius: "8px", fontSize: "14px", fontWeight: "600", cursor: "pointer", border: "none", backgroundColor: "#0EA5E9", color: "#FFFFFF" }}
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  {cart.map(item => (
                    <div key={item.product.id} style={{ display: "flex", gap: "12px", padding: "16px", backgroundColor: "#0A0F2C", borderRadius: "12px" }}>
                      <img
                        src={getProductImage(item.product)}
                        alt={item.product.name}
                        style={{ width: "64px", height: "64px", borderRadius: "8px", objectFit: "cover" }}
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80"
                        }}
                      />
                      <div style={{ flex: 1 }}>
                        <h4 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "4px" }}>{item.product.name}</h4>
                        <p style={{ fontSize: "16px", fontWeight: "bold", color: "#10F981" }}>${item.product.storePrice.toFixed(2)}</p>

                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "8px" }}>
                          <button
                            onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                            style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid #2D3B5F", backgroundColor: "transparent", color: "#FFFFFF", cursor: "pointer" }}
                          >
                            -
                          </button>
                          <span style={{ width: "32px", textAlign: "center" }}>{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                            style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid #2D3B5F", backgroundColor: "transparent", color: "#FFFFFF", cursor: "pointer" }}
                          >
                            +
                          </button>
                          <button
                            onClick={() => removeFromCart(item.product.id)}
                            style={{ marginLeft: "auto", padding: "4px 8px", borderRadius: "6px", border: "none", backgroundColor: "rgba(239, 68, 68, 0.2)", color: "#EF4444", cursor: "pointer", fontSize: "12px" }}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Cart Footer */}
            {cart.length > 0 && (
              <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "20px", borderTop: "1px solid #2D3B5F", backgroundColor: "#1A1F3A" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "16px" }}>
                  <span style={{ color: "#94A3B8" }}>Subtotal</span>
                  <span style={{ fontSize: "24px", fontWeight: "bold", color: "#10F981" }}>${cartTotal.toFixed(2)}</span>
                </div>
                <p style={{ fontSize: "12px", color: "#64748B", marginBottom: "16px" }}>Shipping & taxes calculated at checkout</p>

                <button
                  onClick={handleCheckout}
                  disabled={isCheckingOut}
                  style={{
                    width: "100%",
                    padding: "16px",
                    borderRadius: "8px",
                    fontSize: "16px",
                    fontWeight: "600",
                    cursor: isCheckingOut ? "wait" : "pointer",
                    border: "none",
                    background: isCheckingOut ? "#64748B" : "linear-gradient(135deg, #10F981 0%, #00FF66 100%)",
                    color: "#0A0F2C",
                    opacity: isCheckingOut ? 0.7 : 1
                  }}
                >
                  {isCheckingOut ? "Processing..." : "Proceed to Checkout →"}
                </button>

                {checkoutError && (
                  <p style={{ marginTop: "12px", fontSize: "13px", color: "#EF4444", textAlign: "center" }}>{checkoutError}</p>
                )}

                <p style={{ marginTop: "12px", fontSize: "12px", color: "#64748B", textAlign: "center" }}>
                  🔒 Secure checkout powered by Stripe
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
