"use client"

import { useEffect, useState } from "react"
import { useParams, useSearchParams } from "next/navigation"
import { supabase } from "@/lib/supabase"
import {
  CheckCircle, XCircle, HeartHandshake, Loader2, User,
  Phone, MapPin, Hospital, Droplets, AlertTriangle,
  ShieldCheck, Clock, Mail
} from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────
interface EmergencyRequest {
  patient_name: string;
  blood_group: string;
  units_needed: number;
  hospital_name: string;
  city: string;
  priority: string;
  status: string;
  contact_number: string;
  requester_id: string;
}

interface RequesterContact {
  full_name: string;
  phone: string;
  email: string;
}

// ─────────────────────────────────────────────
// Utility: Priority badge
// ─────────────────────────────────────────────
function PriorityBadge({ priority }: { priority: string }) {
  const isEmergency = priority === "Emergency"
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black uppercase tracking-widest ${
        isEmergency
          ? "bg-red-600 text-white animate-pulse"
          : "bg-amber-100 text-amber-800"
      }`}
    >
      {isEmergency ? "🚨 URGENT" : "⚠ Normal"}
    </span>
  )
}

// ─────────────────────────────────────────────
// Decline Confirmation dialog
// ─────────────────────────────────────────────
function DeclineConfirmDialog({
  onConfirm,
  onCancel,
  loading,
}: {
  onConfirm: () => void
  onCancel: () => void
  loading: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl text-center"
      >
        <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <XCircle className="w-8 h-8 text-slate-400" />
        </div>
        <h3 className="text-xl font-black text-slate-900 mb-2">Decline Request?</h3>
        <p className="text-slate-500 text-sm mb-6">
          Are you sure you want to decline this emergency blood request?
          We'll continue searching for other matching donors.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-3 rounded-xl border-2 border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-all"
          >
            Go Back
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 py-3 rounded-xl bg-slate-700 hover:bg-slate-800 text-white font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Yes, Decline
          </button>
        </div>
      </motion.div>
    </div>
  )
}

// ─────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────
export default function ResponsePage() {
  const params = useParams()
  const requestId = params?.requestId as string
  const searchParams = useSearchParams()
  const donorId = searchParams?.get("donor")

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [showDeclineConfirm, setShowDeclineConfirm] = useState(false)
  const [requestData, setRequestData] = useState<EmergencyRequest | null>(null)
  const [responseStatus, setResponseStatus] = useState<string | null>(null)
  const [requesterContact, setRequesterContact] = useState<RequesterContact | null>(null)
  const [error, setError] = useState<string | null>(null)

  // ─────────────────────────────────────────────
  // Load request + existing response status
  // ─────────────────────────────────────────────
  useEffect(() => {
    if (!requestId || !donorId) return

    const fetchDetails = async () => {
      setLoading(true)
      setError(null)

      try {
        // 1. Verify this donor was actually matched to this request
        const { data: notification, error: notifError } = await supabase
          .from("notifications")
          .select("response_status")
          .eq("request_id", requestId)
          .eq("donor_id", donorId)
          .single()

        if (notifError || !notification) {
          setError("This link is invalid or has expired. You were not matched to this request.")
          setLoading(false)
          return
        }

        setResponseStatus(notification.response_status)

        // 2. Fetch request details
        const { data: reqData, error: reqError } = await supabase
          .from("requests")
          .select("patient_name, blood_group, units_needed, hospital_name, city, priority, status, contact_number, requester_id")
          .eq("id", requestId)
          .single()

        if (reqError || !reqData) {
          setError("This request could not be found or is no longer available.")
          setLoading(false)
          return
        }

        setRequestData(reqData)

        // 3. If already accepted, reveal contact info immediately
        if (notification.response_status === "accepted") {
          await fetchRequesterContact(reqData.requester_id)
        }
      } catch (err) {
        setError("Something went wrong. Please try again.")
        console.error("Response page fetch error:", err)
      }
      setLoading(false)
    }

    fetchDetails()
  }, [requestId, donorId])

  // ─────────────────────────────────────────────
  // Fetch requester contact info (only after accept)
  // ─────────────────────────────────────────────
  const fetchRequesterContact = async (requesterId: string) => {
    try {
      // Fetch donor profile (requester may also be registered as a user)
      const { data: donorData } = await supabase
        .from("donors")
        .select("full_name, phone")
        .eq("id", requesterId)
        .single()

      const { data: userData } = await supabase
        .from("users")
        .select("email")
        .eq("id", requesterId)
        .single()

      if (donorData || userData) {
        setRequesterContact({
          full_name: donorData?.full_name || "Requester",
          phone: donorData?.phone || "Not available",
          email: userData?.email || "Not available",
        })
      }
    } catch (err) {
      console.error("Failed to fetch requester contact:", err)
    }
  }

  // ─────────────────────────────────────────────
  // Handle Accept
  // ─────────────────────────────────────────────
  const handleAccept = async () => {
    if (!requestId || !donorId) return
    setSubmitting(true)

    const { error } = await supabase
      .from("notifications")
      .update({
        response_status: "accepted",
        read_at: new Date().toISOString(),
      })
      .eq("request_id", requestId)
      .eq("donor_id", donorId)

    if (error) {
      console.error("Accept error:", error)
      setSubmitting(false)
      return
    }

    // Log activity
    try {
      await supabase.from("activity_log").insert({
        user_id: donorId,
        activity_type: "request",
        description: `Accepted emergency request for ${requestData?.blood_group} blood`,
      });
    } catch { /* non-critical */ }

    setResponseStatus("accepted")

    // Now reveal contact info
    if (requestData?.requester_id) {
      await fetchRequesterContact(requestData.requester_id)
    }

    setSubmitting(false)
  }

  // ─────────────────────────────────────────────
  // Handle Decline (with confirmation)
  // ─────────────────────────────────────────────
  const handleDeclineConfirmed = async () => {
    if (!requestId || !donorId) return
    setSubmitting(true)

    const { error } = await supabase
      .from("notifications")
      .update({
        response_status: "declined",
        read_at: new Date().toISOString(),
      })
      .eq("request_id", requestId)
      .eq("donor_id", donorId)

    if (!error) {
      try {
        await supabase.from("activity_log").insert({
          user_id: donorId,
          activity_type: "request",
          description: `Declined emergency request for ${requestData?.blood_group} blood`,
        });
      } catch { /* non-critical */ }
      setResponseStatus("declined")
    }
    setShowDeclineConfirm(false)
    setSubmitting(false)
  }

  // ─────────────────────────────────────────────
  // Guard: Invalid link
  // ─────────────────────────────────────────────
  if (!requestId || !donorId) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-12 text-center max-w-md shadow-xl border border-slate-100">
          <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-800 mb-2">Invalid Link</h2>
          <p className="text-slate-500 text-sm">This link is missing required parameters. Please use the link from your email.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-rose-50 flex items-center justify-center p-4 py-16">

      {/* Decline Confirmation Dialog */}
      <AnimatePresence>
        {showDeclineConfirm && (
          <DeclineConfirmDialog
            onConfirm={handleDeclineConfirmed}
            onCancel={() => setShowDeclineConfirm(false)}
            loading={submitting}
          />
        )}
      </AnimatePresence>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg"
      >
        {/* Header Card */}
        <div className="bg-gradient-to-r from-red-600 to-rose-600 rounded-t-3xl p-8 text-white">
          <div className="flex items-center justify-center gap-3 mb-2">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-black">Emergency Blood Request</h1>
          </div>
          <p className="text-red-100 text-center text-sm">
            Your blood type matches an urgent patient need
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-b-3xl shadow-2xl border border-t-0 border-slate-100 overflow-hidden">
          <div className="p-8">
            {/* Loading State */}
            {loading ? (
              <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                <Loader2 className="w-10 h-10 animate-spin mb-4 text-red-500" />
                <p>Loading emergency details...</p>
              </div>
            ) : error ? (
              <div className="text-center py-8">
                <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
                <h3 className="text-lg font-bold text-slate-800 mb-2">Access Denied</h3>
                <p className="text-slate-500 text-sm">{error}</p>
              </div>
            ) : !requestData ? (
              <div className="text-center py-8 text-slate-500">
                Request not found or no longer active.
              </div>
            ) : requestData.status === "Cancelled" ? (
              <div className="text-center py-8">
                <XCircle className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                <h3 className="text-lg font-bold text-slate-700 mb-2">Request Cancelled</h3>
                <p className="text-slate-500 text-sm">
                  This emergency blood request has been cancelled by the requester.
                  No further action is needed. Thank you for being willing to help!
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Request Details */}
                <div className="bg-gradient-to-br from-red-50 to-rose-50 rounded-2xl p-5 border border-red-100 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-slate-700 text-sm uppercase tracking-wider">Patient Details</h2>
                    <PriorityBadge priority={requestData.priority} />
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center flex-shrink-0 shadow-sm">
                        <User className="w-4 h-4 text-red-500" />
                      </div>
                      <div>
                        <div className="text-xs text-slate-400 font-medium">Patient Name</div>
                        <div className="font-semibold text-slate-800">{requestData.patient_name}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center flex-shrink-0 shadow-sm">
                        <Droplets className="w-4 h-4 text-red-500" />
                      </div>
                      <div>
                        <div className="text-xs text-slate-400 font-medium">Blood Required</div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl font-black text-red-600">{requestData.blood_group}</span>
                          <span className="text-slate-500 text-sm">· {requestData.units_needed} unit{requestData.units_needed !== 1 ? "s" : ""}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center flex-shrink-0 shadow-sm">
                        <MapPin className="w-4 h-4 text-red-500" />
                      </div>
                      <div>
                        <div className="text-xs text-slate-400 font-medium">Location</div>
                        <div className="font-semibold text-slate-800">{requestData.hospital_name}</div>
                        <div className="text-slate-500 text-sm">{requestData.city}</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ─── Response States ─── */}

                {/* ACCEPTED: Show contact info */}
                {responseStatus === "accepted" && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="space-y-4"
                  >
                    <div className="bg-emerald-50 rounded-2xl p-5 border border-emerald-200 text-center">
                      <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                      <h3 className="text-xl font-black text-emerald-800 mb-1">You're a Hero! 🎉</h3>
                      <p className="text-emerald-700 text-sm">
                        Thank you for accepting. Please contact the family immediately.
                      </p>
                    </div>

                    {/* Contact Info — revealed only after acceptance */}
                    <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
                      <div className="bg-emerald-600 px-5 py-3 flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-white" />
                        <span className="text-white font-bold text-sm">Requester Contact Details</span>
                        <span className="ml-auto text-emerald-100 text-xs">Revealed after acceptance</span>
                      </div>
                      <div className="p-5 space-y-3">
                        {requesterContact ? (
                          <>
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center">
                                <User className="w-4 h-4 text-emerald-600" />
                              </div>
                              <div>
                                <div className="text-xs text-slate-400">Name</div>
                                <div className="font-semibold text-slate-800">{requesterContact.full_name}</div>
                              </div>
                            </div>

                            <a
                              href={`tel:${requesterContact.phone}`}
                              className="flex items-center gap-3 p-3 bg-emerald-50 hover:bg-emerald-100 rounded-xl border border-emerald-100 transition-all group"
                            >
                              <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center flex-shrink-0">
                                <Phone className="w-4 h-4 text-white" />
                              </div>
                              <div className="flex-1">
                                <div className="text-xs text-slate-400">Phone Number</div>
                                <div className="font-bold text-emerald-700 group-hover:text-emerald-800">
                                  {requesterContact.phone}
                                </div>
                              </div>
                              <span className="text-xs text-emerald-500 font-medium group-hover:underline">Tap to Call →</span>
                            </a>

                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center">
                                <Mail className="w-4 h-4 text-slate-500" />
                              </div>
                              <div>
                                <div className="text-xs text-slate-400">Email</div>
                                <div className="font-medium text-slate-700">{requesterContact.email}</div>
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center gap-2 text-slate-500 text-sm">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Loading contact information...
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* DECLINED */}
                {responseStatus === "declined" && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-slate-50 rounded-2xl p-6 text-center border border-slate-200"
                  >
                    <XCircle className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                    <h3 className="text-xl font-bold text-slate-700 mb-2">Request Declined</h3>
                    <p className="text-slate-500 text-sm">
                      Thank you for letting us know. We will continue searching for other compatible donors.
                    </p>
                  </motion.div>
                )}

                {/* PENDING — show action buttons */}
                {(!responseStatus || responseStatus === "no_response") && (
                  <div className="space-y-4">
                    <div className="bg-amber-50 rounded-xl p-4 border border-amber-100 flex items-start gap-3">
                      <Clock className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-amber-800 text-sm">Time Sensitive</div>
                        <div className="text-amber-700 text-xs mt-0.5">
                          Every minute counts. The patient is waiting for blood. 
                          Contact information will be revealed only if you accept.
                        </div>
                      </div>
                    </div>

                    <p className="text-center text-slate-600 font-medium text-sm">
                      Are you available to donate right now?
                    </p>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setShowDeclineConfirm(true)}
                        disabled={submitting}
                        className="py-4 rounded-xl border-2 border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 hover:border-slate-300 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <XCircle className="w-4 h-4" />
                        I can't donate
                      </button>
                      <button
                        onClick={handleAccept}
                        disabled={submitting}
                        className="py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-emerald-100"
                      >
                        {submitting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <CheckCircle className="w-4 h-4" />
                        )}
                        Yes, I Can Donate
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-8 py-4 bg-slate-50 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-400">
              🩸 BloodLine — Saving lives through community. Your donation can save up to 3 lives.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
