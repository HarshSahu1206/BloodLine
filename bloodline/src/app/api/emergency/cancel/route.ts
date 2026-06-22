import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NotificationService } from "@/lib/notification-service";

export async function POST(req: Request) {
  try {
    // 1. Authenticate the user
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
      console.error("[CANCEL] Auth error:", authError);
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { requestId, reason } = body;

    console.log(`[CANCEL] Received request body:`, body);
    if (!requestId || typeof requestId !== "string") {
      console.error("[CANCEL] Invalid requestId:", requestId);
      return NextResponse.json({ error: "Missing or invalid requestId" }, { status: 400 });
    }

    console.log(`[CANCEL] User ${user.id} attempting to cancel request ${requestId}`);

    // 2. Fetch the request and verify ownership
    const { data: request, error: fetchError } = await supabaseServer
      .from("requests")
      .select("id, patient_name, blood_group, status, requester_id")
      .eq("id", requestId)
      .single();

    if (fetchError || !request) {
      console.error("[CANCEL] Request not found:", fetchError);
      return NextResponse.json({ error: "Request not found" }, { status: 404 });
    }

    console.log("[CANCEL] Found request:", request);

    // Must be the owner
    if (request.requester_id !== user.id) {
      console.warn(`[CANCEL] Unauthorized: user ${user.id} tried to cancel request owned by ${request.requester_id}`);
      return NextResponse.json({ error: "You are not authorized to cancel this request" }, { status: 403 });
    }

    // Cannot cancel already-terminal requests
    if (["Cancelled", "Fulfilled", "Expired"].includes(request.status)) {
      console.error("[CANCEL] Request already terminal:", request.status);
      return NextResponse.json(
        { error: `This request is already "${request.status}" and cannot be cancelled.` },
        { status: 409 }
      );
    }

    // 3. Update request to Cancelled
    console.log("[CANCEL] Updating request to Cancelled...");
    const { error: updateError } = await supabaseServer
      .from("requests")
      .update({
        status: "Cancelled",
        cancelled_at: new Date().toISOString(),
        cancelled_by: user.id,
        cancellation_reason: reason || null,
      })
      .eq("id", requestId)
      .eq("requester_id", user.id); // Extra guard - RLS + double check

    if (updateError) {
      console.error("[CANCEL] Failed to update request:", updateError);
      return NextResponse.json({ error: "Failed to cancel request. Please try again." }, { status: 500 });
    }

    console.log(`[CANCEL] Request ${requestId} successfully cancelled.`);

    // 4. Notify pending donors that the request has been cancelled (best-effort, non-blocking)
    try {
      const { data: pendingNotifications } = await supabaseServer
        .from("notifications")
        .select("donor_id")
        .eq("request_id", requestId)
        .eq("response_status", "no_response");

      if (pendingNotifications && pendingNotifications.length > 0) {
        const donorIds = pendingNotifications.map((n) => n.donor_id);
        const { data: usersData } = await supabaseServer
          .from("users")
          .select("id, email")
          .in("id", donorIds);

        if (usersData && usersData.length > 0) {
          console.log(`[CANCEL] Sending cancellation notice to ${usersData.length} pending donors...`);
          await NotificationService.sendCancellationNotices(
            usersData.map((u) => ({ id: u.id, email: u.email })),
            {
              id: requestId,
              patientName: request.patient_name,
              bloodGroup: request.blood_group,
              reason: reason,
            }
          );
        }
      }
    } catch (notifErr) {
      // Non-critical — log but don't fail the response
      console.error("[CANCEL] Cancellation notice error (non-critical):", notifErr);
    }

    // 5. Log activity (best-effort)
    try {
      await supabaseServer.from("activity_log").insert({
        user_id: user.id,
        activity_type: "request",
        description: `Cancelled emergency request for ${request.blood_group} (${request.patient_name})`,
      });
    } catch (err) {
      console.error("[CANCEL] Activity log error (non-critical):", err);
    }

    return NextResponse.json({
      success: true,
      message: "Request cancelled successfully",
    });

  } catch (err) {
    console.error("[CANCEL] Unexpected error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
