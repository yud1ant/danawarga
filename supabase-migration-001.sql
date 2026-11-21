-- ============================================================
-- Migration 001: Add missing columns
-- Run this in Supabase SQL Editor if tables already exist
-- ============================================================

-- Add 'iuran' column to warga table
ALTER TABLE warga ADD COLUMN IF NOT EXISTS iuran JSONB DEFAULT '{}';

-- Add 'bukti' column to transaksi table (code uses 'bukti', schema had 'bukti_url')
ALTER TABLE transaksi ADD COLUMN IF NOT EXISTS bukti TEXT;

-- Add any other missing columns here as needed
