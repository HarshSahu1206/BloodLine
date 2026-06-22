
export interface BloodStock {
    'A+': number;
    'A-': number;
    'B+': number;
    'B-': number;
    'AB+': number;
    'AB-': number;
    'O+': number;
    'O-': number;
}

export interface BloodBank {
    id: string;
    name: string;
    city: string;
    phone: string;
    address: string;
    stock: BloodStock;
    last_updated: string;
}

export interface Campaign {
    id: string;
    name: string;
    description: string;
    organizer: string;
    date: string;
    location: string;
    city: string;
    createdAt: string;
    status: 'pending' | 'approved';
    time?: string;
}

export interface EmergencyRequest {
    id: string;
    requester_id: string;
    patient_name: string;
    blood_group: string;
    units_needed: number;
    hospital_name: string;
    city: string;
    contact_number: string;
    priority: 'Emergency' | 'Normal';
    status: 'Pending' | 'Fulfilled' | 'Cancelled';
    created_at: string;
    latitude?: number;
    longitude?: number;
}

export interface Donor {
  id: string;
  full_name: string;
  email: string;
  age: number;
  weight?: number;
  gender: string;
  blood_group: string;
  phone: string;
  city: string;
  last_donation_date?: string;
  is_eligible: boolean;
  latitude?: number;
  longitude?: number;
  created_at: string;
  updated_at: string;
  total_donations?: number;
  
  // Final Verification Fields
  final_status?: 'Eligible' | 'Temporarily Unfit' | 'Permanently Unfit' | 'Pending';
  ai_remarks?: string;
  admin_remarks?: string;
  verification_history?: any[];
  report_pdf_url?: string;
  reviewed_by?: string;
  
  // Medical/AI Fields
  hemoglobin_level?: number;
  rbc_count?: number;
  wbc_count?: number;
  platelets_count?: number;
  medical_conditions?: string[];
  ocr_extracted_text?: string;
  ai_confidence_score?: number;
  risk_flags?: string[];
  decision_reasons?: string[];
  recommendations?: string[];
  verification_timestamp?: string;
  report_uploaded_at?: string;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  activity_type: 'donation' | 'request' | 'camp';
  description: string;
  created_at: string;
}

