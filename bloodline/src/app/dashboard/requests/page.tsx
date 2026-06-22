"use client";

import { useEffect, useState, useCallback } from "react";
import { useUserAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { Navbar } from "@/components/navbar";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle, CheckCircle, XCircle, Clock, Loader2, Droplets,
  MapPin, Calendar, Users, Bell, BellOff, PhoneCall, Trash2,
  ChevronDown, ChevronUp, RefreshCw, Activity, HeartHandshake,
  UserCheck, TrendingUp, AlertTriangle
} from "lucide-react";
import { useRouter } from "next/navigation";

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────
interface EmergencyRequest {
  id: string;
  patient_name: string;
  blood_group: string;
  units_needed: number;
  hospital_name: string;
  city: string;
  priority: string;
  status: string;
  created_at: string;
  cancelled_at: string | null;
  cancellation_reason: string | null;
}

interface NotificationLog {
  id: string;
  request_id: string;
  donor_id: string;
  channel: string;
  status: string;
  response_status: string;
  sent_at: string;
  delivered_at: string | null;
  read_at: string | null;
  donor_name?: string;
}

interface RequestWithStats extends EmergencyRequest {
  notifications: NotificationLog[];
  totalSent: number;
  accepted: number;
  declined: number;
  pending: number;
}

// ─────────────────────────────────────────────
// Status badge helper
// ─────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  Pending:      { label: "Pending",      color: "bg-yellow-100 text-yellow-800 border-yellow-200",  icon: Clock },
  Broadcasting: { label: "Broadcasting", color: "bg-blue-100 text-blue-800 border-blue-200",        icon: Bell },
  Active:       { label: "Active",       color: "bg-green-100 text-green-800 border-green-200",     icon: Activity },
  Accepted:     { label: "Accepted",     color: "bg-emerald-100 text-emerald-800 border-emerald-200", icon: CheckCircle },
  Fulfilled:    { label: "Fulfilled",    color: "bg-purple-100 text-purple-800 border-purple-200",  icon: HeartHandshake },
  Cancelled:    { label: "Cancelled",   color: "bg-slate-100 text-slate-500 border-slate-200",     icon: XCircle },
  Expired:      { label: "Expired",     color: "bg-red-100 text-red-700 border-red-200",           icon: AlertTriangle },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG["Pending"];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${cfg.color}`}>
      <Icon className="w-3.5 h-3.5" />
      {cfg.label}
    </span>
  );
}

// ─────────────────────────────────────────────
// Confirmation Dialog
// ─────────────────────────────────────────────
function CancelDialog({
  requestId,
  patientName,
  onConfirm,
  onCancel,
  loading,
}: {
  requestId: string;
  patientName: string;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
  loading: boolean;
}) {
  const [reason, setReason] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl"
      >
        <div className="flex items-center justify-center w-16 h-16 bg-red-50 rounded-2xl mx-auto mb-4">
          <AlertTriangle className="w-8 h-8 text-red-500" />
        </div>
        <h3 className="text-xl font-black text-slate-900 text-center mb-2">Cancel Blood Request?</h3>
        <p className="text-slate-500 text-center text-sm mb-6">
          Are you sure you want to cancel the request for <span className="font-semibold text-slate-700">{patientName}</span>? 
          This action cannot be undone and will notify any pending donors.
        </p>
        <div className="mb-5">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">
            Reason (optional)
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Blood arranged from family, patient recovered..."
            className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-red-400 text-slate-700"
            rows={3}
          />
        </div>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-3 rounded-xl border-2 border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-all"
          >
            No, Keep Request
          </button>
          <button
            onClick={() => onConfirm(reason)}
            disabled={loading}
            className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Yes, Cancel
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Request Card
// ─────────────────────────────────────────────
function RequestCard({
  req,
  onCancel,
}: {
  req: RequestWithStats;
  onCancel: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const isCancellable = !["Cancelled", "Fulfilled", "Expired"].includes(req.status);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-white rounded-3xl shadow-sm border overflow-hidden transition-all ${
        req.status === "Cancelled" ? "opacity-60 border-slate-200" : "border-slate-100 hover:shadow-md"
      }`}
    >
      {/* Priority bar */}
      {req.priority === "Emergency" && req.status !== "Cancelled" && (
        <div className="h-1 bg-gradient-to-r from-red-500 to-rose-500 animate-pulse" />
      )}

      <div className="p-6">
        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center flex-shrink-0">
              <span className="text-xl font-black text-red-600">{req.blood_group}</span>
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-lg leading-tight">{req.patient_name}</h3>
              <p className="text-slate-500 text-sm flex items-center gap-1.5 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-rose-400" />
                {req.hospital_name}, {req.city}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <StatusBadge status={req.status} />
            {req.priority === "Emergency" && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-600 text-white">
                🚨 URGENT
              </span>
            )}
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <div className="bg-slate-50 rounded-2xl p-3 text-center">
            <div className="text-2xl font-black text-slate-800">{req.units_needed}</div>
            <div className="text-xs text-slate-500 font-medium mt-0.5">Units Needed</div>
          </div>
          <div className="bg-blue-50 rounded-2xl p-3 text-center">
            <div className="text-2xl font-black text-blue-700">{req.totalSent}</div>
            <div className="text-xs text-blue-500 font-medium mt-0.5">Notified</div>
          </div>
          <div className="bg-emerald-50 rounded-2xl p-3 text-center">
            <div className="text-2xl font-black text-emerald-700">{req.accepted}</div>
            <div className="text-xs text-emerald-500 font-medium mt-0.5">Accepted</div>
          </div>
          <div className="bg-rose-50 rounded-2xl p-3 text-center">
            <div className="text-2xl font-black text-rose-700">{req.declined}</div>
            <div className="text-xs text-rose-500 font-medium mt-0.5">Declined</div>
          </div>
        </div>

        {/* Meta Info */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            {new Date(req.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
          </div>
          <div className="flex items-center gap-2">
            {/* Expand/Collapse */}
            {req.totalSent > 0 && (
              <button
                onClick={() => setExpanded(!expanded)}
                className="flex items-center gap-1 text-blue-600 font-semibold hover:text-blue-700 text-xs"
              >
                <Users className="w-3.5 h-3.5" />
                {expanded ? "Hide" : "View"} Donors
                {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}
            {/* Cancel Button */}
            {isCancellable && (
              <button
                onClick={() => onCancel(req.id)}
                className="flex items-center gap-1 text-red-500 hover:text-red-700 font-semibold text-xs border border-red-200 hover:border-red-400 px-2.5 py-1 rounded-lg transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Cancel Request
              </button>
            )}
          </div>
        </div>

        {/* Cancellation note */}
        {req.status === "Cancelled" && req.cancelled_at && (
          <div className="mt-3 bg-slate-50 rounded-xl p-3 text-xs text-slate-500 border border-slate-100">
            <span className="font-semibold text-slate-600">Cancelled</span> on{" "}
            {new Date(req.cancelled_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
            {req.cancellation_reason && (
              <span> · <span className="italic">"{req.cancellation_reason}"</span></span>
            )}
          </div>
        )}

        {/* Donor Responses Expanded */}
        <AnimatePresence>
          {expanded && req.notifications.length > 0 && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-4 border-t border-slate-100 pt-4 space-y-2">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Bell className="w-3.5 h-3.5" /> Notification Log
                </h4>
                {req.notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className="flex items-center justify-between bg-slate-50 rounded-xl px-4 py-2.5 border border-slate-100"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        notif.response_status === "accepted" ? "bg-emerald-100" :
                        notif.response_status === "declined" ? "bg-red-100" : "bg-slate-100"
                      }`}>
                        {notif.response_status === "accepted" ? (
                          <UserCheck className="w-4 h-4 text-emerald-600" />
                        ) : notif.response_status === "declined" ? (
                          <XCircle className="w-4 h-4 text-red-500" />
                        ) : (
                          <Clock className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-700">
                          {notif.response_status === "accepted"
                            ? notif.donor_name || "Donor (Accepted)"
                            : notif.response_status === "declined"
                            ? "Donor (Declined)"
                            : "Awaiting Response"}
                        </div>
                        <div className="text-xs text-slate-400">
                          via {notif.channel} · {new Date(notif.sent_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </div>
                    </div>
                    <div>
                      {notif.response_status === "accepted" && (
                        <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">✓ Accepted</span>
                      )}
                      {notif.response_status === "declined" && (
                        <span className="text-xs font-bold text-red-500 bg-red-50 px-2 py-1 rounded-full">✗ Declined</span>
                      )}
                      {notif.response_status === "no_response" && (
                        <span className="text-xs font-medium text-slate-400 bg-slate-100 px-2 py-1 rounded-full">Pending</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

// ─────────────────────────────────────────────
// Main Dashboard Page
// ─────────────────────────────────────────────
export default function RequestsDashboard() {
  const { user, loading: authLoading, checkActiveRequests } = useUserAuth();
  const router = useRouter();

  const [requests, setRequests] = useState<RequestWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [filter, setFilter] = useState<string>("All");

  // ─────────────────────────────────────────────
  // Fetch all requests + their notification stats
  // ─────────────────────────────────────────────
  const fetchRequests = useCallback(async () => {
    if (!user) return;

    const { data: reqs, error } = await supabase
      .from("requests")
      .select("*")
      .eq("requester_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Failed to fetch requests:", error);
      setLoading(false);
      return;
    }

    if (!reqs || reqs.length === 0) {
      setRequests([]);
      setLoading(false);
      return;
    }

    // Fetch notifications for all requests
    const requestIds = reqs.map((r) => r.id);
    const { data: notifications } = await supabase
      .from("notifications")
      .select("*")
      .in("request_id", requestIds);

    // Fetch donor names for accepted notifications
    const acceptedDonorIds = (notifications || [])
      .filter((n) => n.response_status === "accepted")
      .map((n) => n.donor_id);

    let donorNames: Record<string, string> = {};
    if (acceptedDonorIds.length > 0) {
      const { data: donors } = await supabase
        .from("donors")
        .select("id, full_name")
        .in("id", acceptedDonorIds);
      donorNames = Object.fromEntries((donors || []).map((d) => [d.id, d.full_name]));
    }

    // Enrich notifications with donor names
    const enrichedNotifications: NotificationLog[] = (notifications || []).map((n) => ({
      ...n,
      donor_name: donorNames[n.donor_id],
    }));

    // Build RequestWithStats
    const enriched: RequestWithStats[] = reqs.map((req) => {
      const reqNotifs = enrichedNotifications.filter((n) => n.request_id === req.id);
      return {
        ...req,
        notifications: reqNotifs,
        totalSent: reqNotifs.length,
        accepted: reqNotifs.filter((n) => n.response_status === "accepted").length,
        declined: reqNotifs.filter((n) => n.response_status === "declined").length,
        pending: reqNotifs.filter((n) => n.response_status === "no_response").length,
      };
    });

    setRequests(enriched);
    setLastUpdated(new Date());
    setLoading(false);
  }, [user]);

  // Initial fetch
  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/");
      return;
    }
    if (user) {
      fetchRequests();
    }
  }, [user, authLoading, fetchRequests, router]);

  // ─────────────────────────────────────────────
  // Supabase Realtime subscription
  // ─────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel("requester-dashboard-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
        },
        (payload) => {
          console.log("Realtime notification update:", payload);
          fetchRequests(); // Re-fetch full data on any change
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "requests",
        },
        (payload) => {
          console.log("Realtime request update:", payload);
          fetchRequests();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, fetchRequests]);

  // ─────────────────────────────────────────────
  // Cancel handler
  // ─────────────────────────────────────────────
  const handleCancelConfirm = async (reason: string) => {
    console.log("[Cancel Frontend] handleCancelConfirm called");
    console.log("[Cancel Frontend] cancelTarget:", cancelTarget);
    console.log("[Cancel Frontend] reason:", reason);
    if (!cancelTarget || !user) return;
    setCancelling(true);

    const res = await fetch("/api/emergency/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId: cancelTarget, reason }),
    });

    console.log("[Cancel Frontend] Response status:", res.status);
    if (res.ok) {
      setCancelTarget(null);
      console.log("[Cancel Frontend] Cancelled successfully, fetching requests...");
      await fetchRequests();
      await checkActiveRequests(); // Refresh active request status
    } else {
      const data = await res.json();
      console.error("[Cancel Frontend] Error response:", data);
      alert(data.error || "Failed to cancel request.");
    }
    setCancelling(false);
  };

  // ─────────────────────────────────────────────
  // Derived stats
  // ─────────────────────────────────────────────
  const totalRequests = requests.length;
  const activeRequests = requests.filter((r) => !["Cancelled", "Expired", "Fulfilled"].includes(r.status)).length;
  const totalAccepted = requests.reduce((acc, r) => acc + r.accepted, 0);
  const totalNotified = requests.reduce((acc, r) => acc + r.totalSent, 0);

  const filteredRequests = filter === "All" ? requests : requests.filter((r) => r.status === filter);

  const statusFilters = ["All", "Pending", "Broadcasting", "Active", "Accepted", "Fulfilled", "Cancelled"];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-rose-50">
      <Navbar />

      {/* Cancel Confirmation Dialog */}
      <AnimatePresence>
        {cancelTarget && (
          <CancelDialog
            requestId={cancelTarget}
            patientName={requests.find((r) => r.id === cancelTarget)?.patient_name || ""}
            onConfirm={handleCancelConfirm}
            onCancel={() => setCancelTarget(null)}
            loading={cancelling}
          />
        )}
      </AnimatePresence>

      <div className="max-w-5xl mx-auto px-4 py-8 pt-28">
        {/* Page Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-black text-slate-900 flex items-center gap-3">
                <div className="w-10 h-10 bg-red-600 rounded-xl flex items-center justify-center">
                  <Droplets className="w-5 h-5 text-white" />
                </div>
                My Blood Requests
              </h1>
              <p className="text-slate-500 mt-1 ml-13">
                Track your emergency requests and donor responses in real-time
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                Live · Updated {lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
              </div>
              <button
                onClick={fetchRequests}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 hover:text-slate-700 transition-all"
                title="Refresh"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.div>

        {/* Summary Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8"
        >
          {[
            { label: "Total Requests", value: totalRequests, icon: AlertCircle, color: "text-slate-700", bg: "bg-slate-50" },
            { label: "Active",          value: activeRequests, icon: Activity,    color: "text-blue-700",  bg: "bg-blue-50" },
            { label: "Donors Notified", value: totalNotified,  icon: Bell,        color: "text-purple-700", bg: "bg-purple-50" },
            { label: "Donors Accepted", value: totalAccepted,  icon: HeartHandshake, color: "text-emerald-700", bg: "bg-emerald-50" },
          ].map((stat) => (
            <div key={stat.label} className={`${stat.bg} rounded-2xl p-4 border border-white shadow-sm`}>
              <stat.icon className={`w-5 h-5 ${stat.color} mb-2`} />
              <div className={`text-3xl font-black ${stat.color}`}>{stat.value}</div>
              <div className="text-xs text-slate-500 font-medium mt-0.5">{stat.label}</div>
            </div>
          ))}
        </motion.div>

        {/* Filter Tabs */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="flex flex-wrap gap-2 mb-6"
        >
          {statusFilters.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${
                filter === s
                  ? "bg-red-600 text-white border-red-600 shadow-md shadow-red-100"
                  : "bg-white text-slate-600 border-slate-200 hover:border-red-300 hover:text-red-600"
              }`}
            >
              {s}
              {s !== "All" && (
                <span className="ml-1 opacity-70">
                  ({requests.filter((r) => r.status === s).length})
                </span>
              )}
            </button>
          ))}
        </motion.div>

        {/* Content */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-400">
            <Loader2 className="w-10 h-10 animate-spin mb-4 text-red-400" />
            <p className="font-medium">Loading your requests...</p>
          </div>
        ) : filteredRequests.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-16 text-center border-2 border-dashed border-slate-100 shadow-sm"
          >
            <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-5">
              <BellOff className="w-10 h-10 text-slate-300" />
            </div>
            <h3 className="text-xl font-bold text-slate-700 mb-2">
              {filter === "All" ? "No Requests Yet" : `No ${filter} Requests`}
            </h3>
            <p className="text-slate-400 text-sm max-w-xs mx-auto">
              {filter === "All"
                ? "You haven't submitted any emergency blood requests yet."
                : `You don't have any requests with "${filter}" status.`}
            </p>
          </motion.div>
        ) : (
          <div className="space-y-4">
            {filteredRequests.map((req) => (
              <RequestCard
                key={req.id}
                req={req}
                onCancel={(id) => setCancelTarget(id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
