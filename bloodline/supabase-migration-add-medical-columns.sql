-- ========================================
-- BLOOD CONNECT - ADD MEDICAL COLUMNS TO DONORS TABLE
-- ========================================
-- RUN ALL THESE QUERIES IN YOUR SUPABASE SQL EDITOR
-- ========================================

-- Add medical/AI verification columns to donors table
ALTER TABLE donors ADD COLUMN IF NOT EXISTS hemoglobin_level NUMERIC;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS rbc_count NUMERIC;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS wbc_count NUMERIC;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS platelets_count NUMERIC;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS medical_conditions TEXT[] DEFAULT '{}';
ALTER TABLE donors ADD COLUMN IF NOT EXISTS ai_remarks TEXT;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS admin_remarks TEXT;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS verification_history JSONB DEFAULT '[]';
ALTER TABLE donors ADD COLUMN IF NOT EXISTS report_pdf_url TEXT;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS reviewed_by TEXT;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS ocr_extracted_text TEXT;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS ai_confidence_score NUMERIC DEFAULT 0;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS risk_flags TEXT[] DEFAULT '{}';
ALTER TABLE donors ADD COLUMN IF NOT EXISTS decision_reasons TEXT[] DEFAULT '{}';
ALTER TABLE donors ADD COLUMN IF NOT EXISTS recommendations TEXT[] DEFAULT '{}';
ALTER TABLE donors ADD COLUMN IF NOT EXISTS verification_timestamp TIMESTAMPTZ;
ALTER TABLE donors ADD COLUMN IF NOT EXISTS report_uploaded_at TIMESTAMPTZ;
