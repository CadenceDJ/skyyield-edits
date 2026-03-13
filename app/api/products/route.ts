// app/api/products/route.ts
// PUBLIC products API - fetches visible products for the store (no auth required)

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const category = searchParams.get('category')
    const search = searchParams.get('search')

    // Build query - only visible and active products
    let query = supabase
      .from('store_products')
      .select('*')
      .eq('is_visible', true)
      .eq('is_active', true)
      .order('category', { ascending: true })
      .order('name', { ascending: true })

    // Filter by category
    if (category && category !== 'All' && category !== 'all') {
      query = query.eq('category', category)
    }

    // Search
    if (search) {
      query = query.or(`name.ilike.%${search}%,sku.ilike.%${search}%,description.ilike.%${search}%`)
    }

    const { data, error } = await query

    if (error) {
      console.error('Supabase error:', error)
      return NextResponse.json({ error: 'Failed to fetch products', products: [] }, { status: 500 })
    }

    // Map Supabase fields to frontend format
    const products = (data || []).map(p => ({
      id: p.id,
      priceId: p.stripe_price_id || p.product_id || p.id,
      stripeProductId: p.stripe_product_id || null,
      name: p.name,
      description: p.description || '',
      sku: p.sku || '',
      category: p.category || 'Uncategorized',
      manufacturer: p.manufacturer || '',
      msrp: parseFloat(p.msrp) || 0,
      storePrice: parseFloat(p.store_price) || 0,
      partnerPrice: parseFloat(p.partner_price) || parseFloat(p.msrp) || 0,
      features: p.features || '',
      availability: p.availability || 'In Stock',
      productUrl: p.product_url || '',
      images: [p.image_1_url, p.image_2_url, p.image_3_url].filter(Boolean),
      showInStore: p.is_visible !== false,
    }))

    // Get categories for filter
    const { data: allProducts } = await supabase
      .from('store_products')
      .select('category')
      .eq('is_visible', true)
      .eq('is_active', true)

    const categoryCounts: Record<string, number> = {}
    allProducts?.forEach(p => {
      const cat = p.category || 'Uncategorized'
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1
    })

    return NextResponse.json({
      success: true,
      products,
      categories: Object.keys(categoryCounts).sort(),
      categoryCounts,
      total: products.length
    })

  } catch (error) {
    console.error('Products API error:', error)
    return NextResponse.json({
      error: 'Failed to fetch products',
      products: []
    }, { status: 500 })
  }
}
