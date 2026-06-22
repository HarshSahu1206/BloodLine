import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = process.env.GEMINI_API_KEY ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY) : null;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

export async function POST(req: Request) {
  try {
    console.log("=== AI Verification request received ===");
    const cookieStore = cookies();
    const supabaseServer = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return cookieStore.get(name)?.value;
          },
          set(name: string, value: string, options: any) {
            try {
              cookieStore.set({ name, value, ...options });
            } catch (error) {
              // Ignore - Server Component limitation
            }
          },
          remove(name: string, options: any) {
            try {
              cookieStore.set({ name, value: '', ...options });
            } catch (error) {
              // Ignore - Server Component limitation
            }
          },
        },
      }
    );

    const { data: { user }, error: authError } = await supabaseServer.auth.getUser();
    if (authError || !user) {
      console.error("Auth error:", authError);
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.log("User ID:", user.id);

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const manualDataRaw = formData.get('manualData') as string | null;
    console.log("File present:", !!file, "Manual data present:", !!manualDataRaw);

    let hemoglobin_level: number | null = null;
    let rbc_count: number | null = null;
    let wbc_count: number | null = null;
    let platelets_count: number | null = null;
    let medical_conditions: string[] = [];
    let ai_remarks: string = "Verified";

    if (manualDataRaw) {
      try {
        console.log("Parsing manual data:", manualDataRaw);
        const parsedData = JSON.parse(manualDataRaw);
        hemoglobin_level = parsedData.hemoglobin_level;
        rbc_count = parsedData.rbc_count;
        wbc_count = parsedData.wbc_count;
        platelets_count = parsedData.platelets_count;
        medical_conditions = parsedData.medical_conditions || [];
        ai_remarks = "Manually entered by donor";
        console.log("Parsed manual data successfully:", {
          hemoglobin_level, rbc_count, wbc_count, platelets_count, medical_conditions });
      } catch (parseErr) {
        console.error("Error parsing manual data:", parseErr);
        return NextResponse.json({ error: "Invalid manual data" }, { status: 400 });
      }
    } else if (file) {
      console.log("Processing file:", file.name, file.type, file.size);

      if (!genAI) {
        console.error("GEMINI_API_KEY not configured");
        return NextResponse.json({ error: "AI verification not configured" }, { status: 501 });
      }

      if (file.size > MAX_FILE_SIZE) {
        console.error("File too large:", file.size);
        return NextResponse.json({ error: "File too large (max 5MB)" }, { status: 400 });
      }

      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        console.error("Invalid file type:", file.type);
        return NextResponse.json({ error: "Invalid file type (PDF, JPG, PNG only)" }, { status: 400 });
      }

      const bytes = await file.arrayBuffer();
      const base64Data = Buffer.from(bytes).toString('base64');
      const mimeType = file.type;

      const prompt = `
        Analyze this medical report / blood test result. Extract ONLY the following fields as valid JSON (no extra text, no markdown, just the JSON):
        {
          "hemoglobin_level": number or null,
          "rbc_count": number or null (red blood cell count, millions per cubic mm),
          "wbc_count": number or null (white blood cell count, thousands per cubic mm),
          "platelets_count": number or null (platelet count, thousands per cubic mm),
          "medical_conditions": array of strings (any conditions mentioned, empty array if none),
          "ai_remarks": string (brief summary of findings, max 200 chars)
        }
        
        If a value can't be read confidently, use null instead of guessing.
      `;

      // Retry logic for 503 errors
      let result;
      let retries = 3;
      while (retries > 0) {
        try {
          console.log("Calling Gemini API...");
          const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;
          const response = await fetch(apiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: prompt },
                    { inlineData: { data: base64Data, mimeType } }
                  ]
                }
              ]
            })
          });
          
          if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`API error: ${response.status} - ${errorText}`);
          }
          
          result = await response.json();
          break;
        } catch (err: any) {
          // Check if it's a 503-like error
          const isRetryable = err.message?.includes("503") || 
                             err.message?.includes("Service Unavailable") ||
                             err.message?.includes("RESOURCE_EXHAUSTED");
          
          retries--;
          if (retries > 0 && isRetryable) {
            console.log(`Gemini API failed, retrying in 2 seconds... (${retries} retries left)`);
            await new Promise(resolve => setTimeout(resolve, 2000));
          } else {
            throw err;
          }
        }
      }

      const cleanJson = result.candidates[0].content.parts[0].text.replace(/```json/g, '').replace(/```/g, '').trim();
      console.log("Gemini raw response:", cleanJson);
      const parsedData = JSON.parse(cleanJson);
      console.log("Gemini parsed data:", parsedData);

      hemoglobin_level = parsedData.hemoglobin_level;
      rbc_count = parsedData.rbc_count;
      wbc_count = parsedData.wbc_count;
      platelets_count = parsedData.platelets_count;
      medical_conditions = parsedData.medical_conditions || [];
      ai_remarks = parsedData.ai_remarks || "AI extracted values from uploaded file";
    } else {
      return NextResponse.json({ error: "File or manual data is required" }, { status: 400 });
    }

    // Calculate proper eligibility!
    let is_eligible = true;
    let final_status = 'Eligible';
    let decision_reasons: string[] = [];
    let risk_flags: string[] = [];
    let passed_checks = 0;
    let total_checks = 0;

    // Check hemoglobin: 12-17 g/dL
    if (hemoglobin_level !== null && hemoglobin_level !== undefined) {
      total_checks++;
      if (hemoglobin_level >= 12 && hemoglobin_level <= 17) {
        decision_reasons.push(`✅ Hemoglobin: ${hemoglobin_level} g/dL (normal range)`);
        passed_checks++;
      } else {
        decision_reasons.push(`❌ Hemoglobin: ${hemoglobin_level} g/dL (out of normal range 12-17)`);
        risk_flags.push('Abnormal Hemoglobin');
        is_eligible = false;
      }
    }

    // Check RBC:4.5-5.5 M/mm³
    if (rbc_count !== null && rbc_count !== undefined) {
      total_checks++;
      if (rbc_count >=4.5 && rbc_count <=5.5) {
        decision_reasons.push(`✅ RBC: ${rbc_count} M/mm³ (normal range)`);
        passed_checks++;
      } else {
        decision_reasons.push(`❌ RBC: ${rbc_count} M/mm³ (out of normal range 4.5-5.5)`);
        risk_flags.push('Abnormal RBC');
        is_eligible = false;
      }
    }

    // Check WBC:4.5-11 K/mm³
    if (wbc_count !== null && wbc_count !== undefined) {
      total_checks++;
      if (wbc_count >=4.5 && wbc_count <=11) {
        decision_reasons.push(`✅ WBC: ${wbc_count} K/mm³ (normal range)`);
        passed_checks++;
      } else {
        decision_reasons.push(`❌ WBC: ${wbc_count} K/mm³ (out of normal range 4.5-11)`);
        risk_flags.push('Abnormal WBC');
        is_eligible = false;
      }
    }

    // Check platelets:150-450 K/mm³
    if (platelets_count !== null && platelets_count !== undefined) {
      total_checks++;
      if (platelets_count >=150 && platelets_count <=450) {
        decision_reasons.push(`✅ Platelets: ${platelets_count} K/mm³ (normal range)`);
        passed_checks++;
      } else {
        decision_reasons.push(`❌ Platelets: ${platelets_count} K/mm³ (out of normal range 150-450)`);
        risk_flags.push('Abnormal Platelets');
        is_eligible = false;
      }
    }

    // Check medical conditions
    if (medical_conditions?.length >0) {
      decision_reasons.push(`⚠️ Medical conditions detected: ${medical_conditions.join(', ')}`);
      risk_flags.push(...medical_conditions);
      is_eligible = false;
    }

    if (!is_eligible) {
      final_status = 'Temporarily Unfit';
    } else {
      final_status = 'Eligible';
    }

    const ai_confidence_score = total_checks>0? passed_checks/total_checks:0;

    console.log("Calculated final status:", final_status);
    console.log("Decision reasons:", decision_reasons);

    // NOW SAVE ALL MEDICAL DATA!
    // Try to save all columns from migration!
    const updateData: any = {
      final_status,
      is_eligible,
      hemoglobin_level,
      rbc_count,
      wbc_count,
      platelets_count,
      medical_conditions,
      ai_remarks,
      ai_confidence_score,
      decision_reasons,
      risk_flags,
      verification_timestamp: new Date().toISOString(),
      report_uploaded_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    console.log("Updating donor record with all data:", updateData);

    // Try first with all columns!
    let { error: updateError } = await supabaseServer
      .from('donors')
      .update(updateData)
      .eq('id', user.id);

    if (updateError) {
      console.error("Full update failed, trying minimal update (no medical columns):", updateError);
      // If it fails, fall back to minimal columns we KNOW exist!
      const minimalUpdateData: any = {
        final_status,
        is_eligible,
        updated_at: new Date().toISOString()
      };
      const { error: minimalError } = await supabaseServer
        .from('donors')
        .update(minimalUpdateData)
        .eq('id', user.id);
      if (minimalError) {
        console.error("Minimal update also failed:", minimalError);
        return NextResponse.json({ error: `Failed to update profile: ${minimalError.message}` }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: true,
      finalStatus: final_status,
      is_eligible,
    });

  } catch (error: any) {
    console.error("=== AI Verification route ERROR ===");
    console.error("Error message:", error.message);
    console.error("Error stack:", error.stack);
    return NextResponse.json({ error: error.message || "Verification failed" }, { status: 500 });
  }
}