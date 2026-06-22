"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Heart, Droplet, AlertCircle, MapPin, Calendar, Phone, Search, ExternalLink, ClipboardList } from "lucide-react";
import { useUserAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { Donor, EmergencyRequest } from "@/types";
import { calculateDistance } from "@/lib/utils";
import { motion } from "framer-motion";
import ActivityHistory from "./ActivityHistory";
import Link from "next/link";

export default function SeekerDashboard() {
  const { user, userData } = useUserAuth();
  const [activeRequest, setActiveRequest] = useState<EmergencyRequest | null>(null);
  const [nearbyDonors, setNearbyDonors] = useState<(Donor & { distance?: number })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      console.log('SeekerDashboard - user?.id:', user?.id);
      if (!user?.id) return;
      try {
        setLoading(true);

        // Fetch user's most recent non-terminal request
        const { data: requests, error } = await supabase
          .from("requests")
          .select("*")
          .eq("requester_id", user.id)
          .in("status", ["Pending", "Active", "Searching", "Matched", "In Progress"])
          .order("created_at", { ascending: false })
          .limit(1);

        console.log('SeekerDashboard - query error:', error);

        console.log('SeekerDashboard - active requests data:', requests);
        const request = requests?.[0] as unknown as EmergencyRequest;
        setActiveRequest(request || null);

        if (request) {
          // Fetch eligible donors
          const { data: donors } = await supabase
            .from("donors")
            .select("*")
            .neq("id", user.id);

          const getCompatibleTypes = (requestedType: string): string[] => {
            switch (requestedType) {
              case "A+": return ["A+", "A-", "O+", "O-"];
              case "O+": return ["O+", "O-"];
              case "B+": return ["B+", "B-", "O+", "O-"];
              case "AB+": return ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
              case "A-": return ["A-", "O-"];
              case "O-": return ["O-"];
              case "B-": return ["B-", "O-"];
              case "AB-": return ["AB-", "A-", "B-", "O-"];
              default: return [];
            }
          };
          const compatible = getCompatibleTypes(request.blood_group);

          const donorsWithDistance: (Donor & { distance?: number })[] = (
            donors as unknown as Donor[]
          )
            .filter((donor) => {
              // Check eligibility (last donation > 56 days)
              if (donor.last_donation_date) {
                const lastDonation = new Date(donor.last_donation_date);
                const nextEligible = new Date(lastDonation);
                nextEligible.setDate(nextEligible.getDate() + 56);
                if (new Date() < nextEligible) return false;
              }

              // Check blood group compatibility
              return compatible.includes(donor.blood_group);
            })
            .map((donor) => {
              let distance: number | undefined;
              if (
                request.latitude &&
                request.longitude &&
                donor.latitude &&
                donor.longitude
              ) {
                distance = calculateDistance(
                  request.latitude,
                  request.longitude,
                  donor.latitude,
                  donor.longitude
                );
              }
              return { ...donor, distance };
            })
            .filter((donor) => !donor.distance || donor.distance <= 50) // Within 50 km
            .sort((a, b) => (a.distance || 100) - (b.distance || 100));

          setNearbyDonors(donorsWithDistance);
        }
      } catch (error) {
        console.error("Error fetching seeker data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user?.id]);

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const item = { hidden: { y: 20, opacity: 0 }, show: { y: 0, opacity: 1 } };

  return (
    <div className="space-y-8">
      {/* Active Request Card */}
      {loading ? (
        <div className="bg-white rounded-3xl p-8 text-center border-2 border-dashed border-slate-100">
          <Search className="animate-pulse mx-auto text-slate-300 mb-2" size={32} />
          <p className="text-xs text-slate-400">Loading request...</p>
        </div>
      ) : activeRequest ? (
        <motion.div
          variants={item}
          className="bg-gradient-to-br from-rose-50 to-red-50 rounded-3xl p-8 border border-rose-200 shadow-xl relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-48 h-48 bg-rose-300/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
          <div className="relative z-10">
            <div className="flex items-start justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2 mb-2">
                  <AlertCircle className="text-rose-500 animate-pulse" />
                  Active Blood Request
                </h2>
                <p className="text-slate-600">For {activeRequest.patient_name}</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="px-4 py-2 bg-amber-100 border border-amber-200 rounded-2xl">
                  <span className="font-black text-amber-700 text-sm uppercase tracking-wider">
                    {activeRequest.priority}
                  </span>
                </div>
                <Link
                  href="/dashboard/requests"
                  className="px-3 py-2 bg-white border border-slate-200 rounded-2xl text-xs font-semibold text-slate-600 hover:border-red-300 hover:text-red-600 transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  Track All Requests
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="bg-white/70 backdrop-blur-sm border-none shadow-sm rounded-2xl">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Blood Group
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-black text-rose-600">
                    {activeRequest.blood_group}
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-white/70 backdrop-blur-sm border-none shadow-sm rounded-2xl">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Units Needed
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-black text-slate-800">
                    {activeRequest.units_needed}
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-white/70 backdrop-blur-sm border-none shadow-sm rounded-2xl">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Status
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-lg font-bold text-emerald-600">
                    Searching
                  </div>
                </CardContent>
              </Card>
            </div>
            <div className="mt-6 flex items-center gap-4 text-slate-600">
              <div className="flex items-center gap-2">
                <MapPin size={16} className="text-rose-500" />
                <span className="font-medium">
                  {activeRequest.hospital_name}, {activeRequest.city}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar size={16} className="text-rose-500" />
                <span className="font-medium">
                  {new Date(activeRequest.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      ) : (
        <motion.div
          variants={item}
          className="bg-white rounded-3xl p-12 text-center border-2 border-dashed border-slate-100"
        >
          <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Heart size={32} className="text-slate-300" />
          </div>
          <h3 className="font-bold text-slate-800 mb-1">No Active Request</h3>
          <p className="text-slate-500 text-sm mb-6">
            You do not have any active blood requests right now!
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button className="bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 rounded-2xl">
              Submit Emergency Request
            </Button>
            <Link
              href="/dashboard/requests"
              className="flex items-center gap-2 px-5 py-2.5 rounded-2xl border-2 border-slate-200 text-slate-600 font-semibold hover:border-red-300 hover:text-red-600 transition-all text-sm"
            >
              <ClipboardList className="w-4 h-4" />
              View Past Requests
            </Link>
          </div>
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <MapPin className="text-emerald-500" />
            Nearby Eligible Donors
          </h2>

          {loading ? (
            <div className="bg-white rounded-3xl p-8 text-center border-2 border-dashed border-slate-100">
              <Search className="animate-spin mx-auto text-slate-300 mb-2" size={32} />
              <p className="text-xs text-slate-400">Searching for donors...</p>
            </div>
          ) : nearbyDonors.length > 0 ? (
            <div className="grid grid-cols-1 gap-4">
              {nearbyDonors.map((donor) => (
                <div
                  key={donor.id}
                  className="bg-white border-l-4 border-l-emerald-500 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all group relative overflow-hidden"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                    <div className="flex gap-4 items-center">
                      <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                        <span className="text-emerald-600 font-black text-lg">
                          {donor.blood_group}
                        </span>
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-lg">
                          {donor.full_name}
                        </h3>
                        <p className="text-slate-500 text-sm flex items-center gap-1">
                          <Heart size={14} className="text-emerald-500" />
                          Eligible Donor
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {donor.distance !== undefined ? (
                        <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center gap-2 text-xs font-bold text-slate-600">
                          <MapPin size={12} className="text-emerald-500" />
                          {donor.distance.toFixed(1)} km away
                        </div>
                      ) : null}
                      <a
                        href={`tel:${donor.phone}`}
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors flex items-center gap-2"
                      >
                        <Phone size={12} /> {donor.phone}
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-12 text-center border-2 border-dashed border-slate-100">
              <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <Search size={32} className="text-amber-400" />
              </div>
              <h3 className="font-bold text-slate-800 mb-1">
                We are expanding the search 💛
              </h3>
              <p className="text-slate-500 text-sm">
                Our team has been notified to help you manually!
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-1">
          <ActivityHistory />
        </div>
      </div>
    </div>
  );
}
