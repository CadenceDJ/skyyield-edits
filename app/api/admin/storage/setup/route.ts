import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseServiceKey)

const BUCKET_NAME = 'partner-materials'
const BUCKET_CONFIG = {
  public: false,
  fileSizeLimit: 52428800, // 50MB in bytes
  allowedMimeTypes: [
    // Documents
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'text/csv',
    // Videos
    'video/mp4',
    'video/quicktime',
    'video/webm',
    'video/x-msvideo',
    // Images
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/svg+xml',
  ],
}

// POST - Create the partner-materials storage bucket
export async function POST(request: NextRequest) {
  try {
    // Check if bucket already exists
    const { data: existingBuckets, error: listError } = await supabase.storage.listBuckets()

    if (listError) {
      console.error('Error listing buckets:', listError)
      return NextResponse.json(
        { error: 'Failed to check existing buckets', details: listError.message },
        { status: 500 }
      )
    }

    const bucketExists = existingBuckets?.some(bucket => bucket.id === BUCKET_NAME)

    if (bucketExists) {
      // Update bucket configuration
      const { error: updateError } = await supabase.storage.updateBucket(BUCKET_NAME, {
        public: BUCKET_CONFIG.public,
        fileSizeLimit: BUCKET_CONFIG.fileSizeLimit,
        allowedMimeTypes: BUCKET_CONFIG.allowedMimeTypes,
      })

      if (updateError) {
        console.error('Error updating bucket:', updateError)
        return NextResponse.json(
          { error: 'Failed to update bucket configuration', details: updateError.message },
          { status: 500 }
        )
      }

      return NextResponse.json({
        success: true,
        message: 'Bucket already exists, configuration updated',
        bucket: BUCKET_NAME,
        config: {
          public: BUCKET_CONFIG.public,
          fileSizeLimit: `${BUCKET_CONFIG.fileSizeLimit / (1024 * 1024)}MB`,
          allowedMimeTypes: BUCKET_CONFIG.allowedMimeTypes.length + ' types',
        },
      })
    }

    // Create new bucket
    const { data, error: createError } = await supabase.storage.createBucket(BUCKET_NAME, {
      public: BUCKET_CONFIG.public,
      fileSizeLimit: BUCKET_CONFIG.fileSizeLimit,
      allowedMimeTypes: BUCKET_CONFIG.allowedMimeTypes,
    })

    if (createError) {
      console.error('Error creating bucket:', createError)
      return NextResponse.json(
        { error: 'Failed to create bucket', details: createError.message },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Bucket created successfully',
      bucket: BUCKET_NAME,
      config: {
        public: BUCKET_CONFIG.public,
        fileSizeLimit: `${BUCKET_CONFIG.fileSizeLimit / (1024 * 1024)}MB`,
        allowedMimeTypes: BUCKET_CONFIG.allowedMimeTypes.length + ' types',
      },
    })
  } catch (error: any) {
    console.error('Storage setup error:', error)
    return NextResponse.json(
      { error: 'Storage setup failed', details: error.message },
      { status: 500 }
    )
  }
}

// GET - Check bucket status
export async function GET(request: NextRequest) {
  try {
    const { data: buckets, error } = await supabase.storage.listBuckets()

    if (error) {
      console.error('Error listing buckets:', error)
      return NextResponse.json(
        { error: 'Failed to list buckets', details: error.message },
        { status: 500 }
      )
    }

    const bucket = buckets?.find(b => b.id === BUCKET_NAME)

    if (bucket) {
      return NextResponse.json({
        exists: true,
        bucket: {
          id: bucket.id,
          name: bucket.name,
          public: bucket.public,
          fileSizeLimit: bucket.file_size_limit,
          allowedMimeTypes: bucket.allowed_mime_types,
          createdAt: bucket.created_at,
        },
      })
    }

    return NextResponse.json({
      exists: false,
      message: 'Bucket does not exist. POST to this endpoint to create it.',
    })
  } catch (error: any) {
    console.error('Storage status check error:', error)
    return NextResponse.json(
      { error: 'Failed to check storage status', details: error.message },
      { status: 500 }
    )
  }
}
