import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { calculateDistance } from "@/lib/utils";
import { sendEmergencyEmail } from "@/lib/email";
import { emergencyRequestSchema } from "@/lib/schemas";
import { DonorMatchingService } from "@/lib/donor-matching";
import { NotificationService } from "@/lib/notification-service";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

const sanitizeString = (str: string | null | undefined): string => {
  if (!str) return '';
  return str.trim().replace(/[^a-zA-Z0-9\s\-'.,]/g, '');
};

export async function POST(req: Request) {
  try {
    // 0. Authenticate user first
    const cookieStore = cookies();
    const supabaseServer = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (cookies: any[]) => {
            cookies.forEach(({ name, value, options }) => {
              cookieStore.set({ name, value, ...options });
            });
          },
        },
      } as any
    );

    const { data: { user }, error: authError } = await supabaseServer.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rawData = await req.json();
    console.log('Incoming emergency request payload:', rawData);

    // 1. Validate input using schema
    console.log("1. Validating emergency request data...");
    const validation = emergencyRequestSchema.safeParse(rawData);
    if (!validation.success) {
      console.log('Validation errors:', validation.error.format());
    }
    if (!validation.success) {
      return NextResponse.json({ error: "Invalid request data" }, { status: 400 });
    }

    const data = validation.data;

    // 2. Server-side Rate Limiting (2 hours) - based on authenticated user ID, not client input
    try {
      const { data: lastRequest } = await supabaseServer
        .from('requests')
        .select('created_at')
        .eq('requester_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (lastRequest) {
        const timeDiff = Date.now() - new Date(lastRequest.created_at).getTime();
        const hoursDiff = timeDiff / (1000 * 60 * 60);
        if (hoursDiff < 2) {
          return NextResponse.json({ error: "Rate limit exceeded. You can only submit one emergency request every 2 hours." }, { status: 429 });
        }
      }
    } catch (e) {
      console.log("No previous requests");
    }

    // 3. Sanitize and insert request - whitelist only allowed fields, no mass assignment
    const { data: requestData, error: insertError } = await supabaseServer
      .from('requests')
      .insert({
        patient_name: sanitizeString(data.patientName),
        hospital_name: sanitizeString(data.hospitalName),
        blood_group: data.bloodGroup,
        units_needed: Math.max(1, Math.min(20, data.unitsNeeded)), // Sanitize number range
        // Store full E.164 phone number; already combined on client side
        contact_number: data.contactNumber,
        city: sanitizeString(data.city),
        priority: data.priority,
        latitude: data.latitude ? Number(data.latitude) : null,
        longitude: data.longitude ? Number(data.longitude) : null,
        requester_id: user.id, // Use authenticated user ID, not client input
        status: "Pending",
      })
      .select()
      .single();

    console.log("Emergency request created successfully:", requestData.id);

    if (insertError) {
      console.error("Insert error:", insertError);
      // Graceful error handling for constraints
      if (insertError.code === '23505') {
        return NextResponse.json({ error: "A similar request already exists." }, { status: 409 });
      }
      return NextResponse.json({ error: "Failed to submit request. Please try again." }, { status: 500 });
    }

    // 4. If location provided, find compatible donors (no failure on this step)
    console.log("4. Finding compatible donors...");
    if (data.latitude && data.longitude) {
      try {
        const getCompatibleBloodTypes = (requestedType: string): string[] => {
          const compatibilities: Record<string, string[]> = {
            'A+': ['A+', 'A-', 'O+', 'O-'],
            'O+': ['O+', 'O-'],
            'B+': ['B+', 'B-', 'O+', 'O-'],
            'AB+': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
            'A-': ['A-', 'O-'],
            'O-': ['O-'],
            'B-': ['B-', 'O-'],
            'AB-': ['AB-', 'A-', 'B-', 'O-']
          };
          return compatibilities[requestedType] || [requestedType];
        };

        const compatibleTypes = getCompatibleBloodTypes(data.bloodGroup);

        const { data: donors } = await supabaseServer
          .from('donors')
          .select('id, latitude, longitude, blood_group, is_eligible, last_donation_date, gender, phone, email')
          .in('blood_group', compatibleTypes)
          .not('latitude', 'is', null)
          .not('longitude', 'is', null);

        if (donors) {
          console.log(`Total active donors found in DB before strict matching: ${donors.length}`);

          const rankedDonors = DonorMatchingService.findMatches(donors, {
            latitude: Number(data.latitude),
            longitude: Number(data.longitude),
            bloodGroup: data.bloodGroup,
            radiusKm: 50, // Configurable radius
            requesterId: user.id
          });

          console.log(`Strict matching eligible donors found: ${rankedDonors.length}`);

          // Limit to top 5 closest eligible donors
          const topMatches = rankedDonors.slice(0, 5);
          console.log(`Top matches limited to: ${topMatches.length}`);

          if (topMatches.length > 0) {
            // Fetch verified emails for matches
            const { data: usersData } = await supabaseServer
              .from('users')
              .select('id, email')
              .in('id', topMatches.map(d => d.id));
            
            if (usersData?.length) {
              const matchesWithEmail = topMatches.map(match => {
                const userObj = usersData.find(u => u.id === match.id);
                return {
                  ...match,
                  email: userObj?.email
                };
              });

              console.log(`Emails fetched for ${matchesWithEmail.length} matches.`);

              // Dispatch and wait for stats
              console.log("Dispatching notifications via NotificationService...");
              const stats = await NotificationService.dispatchNotifications(matchesWithEmail, {
                id: requestData.id,
                bloodGroup: data.bloodGroup,
                hospitalName: sanitizeString(data.hospitalName),
                city: sanitizeString(data.city),
                patientName: sanitizeString(data.patientName),
                unitsNeeded: data.unitsNeeded,
                contactNumber: data.contactNumber,
                priority: data.priority,
              }, supabaseServer);
              
              console.log("Notification dispatch successfully completed:", stats);
              
              return NextResponse.json({ 
                success: true, 
                message: "Request submitted successfully",
                stats: stats
              });
            }
          }
        }
      } catch (err) {
        console.error("Donor matching/notification error (non-critical):", err);
      }
    }

    return NextResponse.json({ 
      success: true, 
      message: "Request submitted successfully",
      stats: {
        donorsMatched: 0,
        notificationsCreated: 0,
        emailsSent: 0,
        emailsFailed: 0
      }
    });

  } catch (err: any) {
    console.error("Emergency request error:", err);
    return NextResponse.json({ error: "Internal server error", details: err?.message || String(err) }, { status: 500 });
  }
}
