"use client";

import { useEffect, useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Heart, Droplet, Activity, AlertCircle, MapPin, Calendar, Users, Search, Upload, CheckCircle, FileText, RefreshCw } from "lucide-react";
import { useUserAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { EmergencyRequest } from "@/types";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import ActivityHistory from "./ActivityHistory";
import { toast } from "@/components/ui/use-toast";

export default function MemberDashboard() {
  const { userData, user, isDonor, updateRole } = useUserAuth();
  const router = useRouter();
  const [stats, setStats] = useState({
    totalDonations: 0,
    livesImpacted: 0,
    activeDonors: 0,
    requestsFulfilled: 0,
  });
  const [loadingStats, setLoadingStats] = useState(true);
  const [emergencyRequests, setEmergencyRequests] = useState<EmergencyRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [isEligible, setIsEligible] = useState(true);
  const [nextEligibleDate, setNextEligibleDate] = useState<string | null>(null);
  
  // Upload states
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [hasUploadedReport, setHasUploadedReport] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Check if user already has a report uploaded
    if (userData?.reportPdfUrl) {
      setHasUploadedReport(true);
    }

    // Check eligibility based on last donation
    if (userData?.lastDonationDate) {
      const lastDonation = new Date(userData.lastDonationDate);
      const nextDate = new Date(lastDonation);
      nextDate.setDate(nextDate.getDate() + 56); // 8 weeks
      const now = new Date();
      const isEligible = now > nextDate;
      setIsEligible(isEligible);
      if (!isEligible) {
        setNextEligibleDate(nextDate.toLocaleDateString());
      }
    }

    const fetchStats = async () => {
      try {
        setLoadingStats(true);
        const [donorsCount, requestsCount] = await Promise.all([
          supabase.from("donors").select("*", { count: "exact", head: true }),
          supabase.from("requests").select("*", { count: "exact", head: true }).eq("status", "Fulfilled"),
        ]);
        setStats({
          totalDonations: (donorsCount.count || 0) * 3,
          livesImpacted: (donorsCount.count || 0) * 3,
          activeDonors: donorsCount.count || 0,
          requestsFulfilled: requestsCount.count || 0,
        });
      } catch (error) {
        console.error("Error fetching stats:", error);
      } finally {
        setLoadingStats(false);
      }
    };

    const fetchEmergencyRequests = async () => {
      try {
        setLoadingRequests(true);
        const { data } = await supabase
          .from("requests")
          .select("*")
          .eq("status", "Pending")
          .order("created_at", { ascending: false })
          .limit(10);
        setEmergencyRequests((data as unknown as EmergencyRequest[]) || []);
      } catch (error) {
        console.error("Error fetching emergency requests:", error);
      } finally {
        setLoadingRequests(false);
      }
    };

    fetchStats();
    fetchEmergencyRequests();
  }, [userData]);

  const handleDonateBlood = () => {
    router.push("/assessment");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !user) return;

    try {
      setIsUploading(true);

      // 1. Upload file to Supabase Storage
      const fileExt = selectedFile.name.split(".").pop();
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const { data: storageData, error: storageError } = await supabase.storage
        .from("blood-reports")
        .upload(fileName, selectedFile, {
          cacheControl: "3600",
          upsert: false,
        });

      if (storageError) throw storageError;

      // 2. Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from("blood-reports")
        .getPublicUrl(fileName);

      // 3. Call AI verification API
      const response = await fetch("/api/ai-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          pdfUrl: publicUrl,
        }),
      });

      if (!response.ok) throw new Error("AI verification failed");

      // 4. Update donor record
      if (isDonor) {
        const { error: updateError } = await supabase
          .from("donors")
          .update({ report_pdf_url: publicUrl })
          .eq("id", user.id);
        if (updateError) throw updateError;
      }

      toast({ title: "Success", description: "Your blood report has been submitted successfully!" });
      setHasUploadedReport(true);
      setSelectedFile(null);
    } catch (error: any) {
      toast({ title: "Error", variant: "destructive", description: error.message });
    } finally {
      setIsUploading(false);
    }
  };

  const statsCards = [
    {
      title: "Total Donations",
      value: loadingStats ? "-" : stats.totalDonations.toLocaleString(),
      icon: <Droplet className="text-red-500" />,
      color: "bg-red-50 border-red-100",
    },
    {
      title: "Lives Impacted",
      value: loadingStats ? "-" : stats.livesImpacted.toLocaleString(),
      icon: <Heart className="text-rose-500" />,
      color: "bg-rose-50 border-rose-100",
    },
    {
      title: "Active Donors",
      value: loadingStats ? "-" : stats.activeDonors.toLocaleString(),
      icon: <Users className="text-emerald-500" />,
      color: "bg-emerald-50 border-emerald-100",
    },
    {
      title: "Requests Fulfilled",
      value: loadingStats ? "-" : stats.requestsFulfilled.toLocaleString(),
      icon: <Activity className="text-blue-500" />,
      color: "bg-blue-50 border-blue-100",
    },
  ];

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const item = { hidden: { y: 20, opacity: 0 }, show: { y: 0, opacity: 1 } };

  return (
    <div className="space-y-8">
      <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statsCards.map((card, idx) => (
          <motion.div key={idx} variants={item}>
            <Card className={`border-none shadow-lg rounded-3xl overflow-hidden ${card.color}`}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-bold text-slate-600 uppercase tracking-widest">{card.title}</CardTitle>
                <div className="p-3 bg-white rounded-2xl shadow-sm">{card.icon}</div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-black text-slate-900">{card.value}</div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <motion.div variants={item} className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-3xl p-8 border border-amber-100 shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-48 h-48 bg-amber-200/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
            <div className="relative z-10">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="flex-1">
                  <h2 className="text-2xl font-bold text-slate-900 mb-3">
                    {isDonor ? "Ready to save lives?" : "Every drop counts!"}
                  </h2>
                  <p className="text-slate-600 mb-4 max-w-xl">
                    {isDonor ? (
                    <>
                      {isEligible ? (
                        "You&apos;re eligible to donate! Tap the button below to help someone in need!"
                      ) : (
                        <>You recently donated. You&apos;ll be eligible again on {nextEligibleDate}. In the meantime, you can still help by spreading the word!</>
                      )}
                    </>
                    ) : (
                      "Become a donor today and be a miracle for someone! Your single donation can save up to 3 lives!"
                    )}
                  </p>
                </div>
                <Button
                  onClick={handleDonateBlood}
                  className="bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white rounded-2xl h-14 px-8 font-bold shadow-xl text-lg"
                >
                  {isDonor ? "Donate Blood" : "Register as Donor"}
                </Button>
              </div>
            </div>
          </motion.div>

          {isDonor && !hasUploadedReport && (
            <motion.div variants={item} className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-3xl p-8 border border-purple-100 shadow-lg relative overflow-hidden">
              <div className="flex flex-col gap-4">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-white rounded-2xl shadow-sm">
                    <FileText className="text-purple-600 w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900 mb-1">
                    Upload Your Blood Report
                    </h3>
                    <p className="text-slate-600 text-sm">
                      Help us verify your eligibility quickly!
                    </p>
                  </div>
                </div>
                <div className="bg-white rounded-2xl border-2 border-dashed border-purple-200 p-6">
                  {!selectedFile ? (
                  <div
                    className="flex flex-col items-center gap-4 cursor-pointer"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <div className="p-4 bg-purple-100 rounded-full">
                      <Upload className="text-purple-600 w-8 h-8" />
                    </div>
                    <div className="text-center">
                      <p className="font-bold text-slate-800">Click to upload PDF</p>
                      <p className="text-sm text-slate-500">or drag and drop here</p>
                    </div>
                  </div>
                  ) : (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <FileText className="text-purple-600" />
                      <span className="text-slate-700 font-medium">{selectedFile.name}</span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedFile(null);
                      }}
                    >
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Change
                    </Button>
                  </div>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </div>
                {selectedFile && (
                  <Button
                    onClick={handleUpload}
                    disabled={isUploading}
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white rounded-xl"
                  >
                    {isUploading ? (
                    <>
                      <Activity className="w-4 h-4 mr-2 animate-spin" />
                      Uploading & Verifying...
                    </>
                    ) : (
                    <>
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Verify Report
                    </>
                    )}
                  </Button>
                )}
              </div>
            </motion.div>
          )}

          {isDonor && hasUploadedReport && (
            <motion.div variants={item} className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-3xl p-6 border border-green-200">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white rounded-2xl shadow-sm">
                  <CheckCircle className="text-green-600 w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Report Verified!</h3>
                  <p className="text-slate-600 text-sm">
                    Thank you for submitting your blood report.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          <motion.div variants={item} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <AlertCircle className="text-red-500 animate-pulse" />
                Emergency Requests
              </h2>
            </div>

            {loadingRequests ? (
            <div className="bg-white rounded-3xl p-8 text-center border-2 border-dashed border-slate-100">
              <Activity className="animate-spin mx-auto text-slate-300 mb-2" />
              <p className="text-xs text-slate-400">Loading requests...</p>
            </div>
            ) : emergencyRequests.length > 0 ? (
            <div className="grid grid-cols-1 gap-4">
              {emergencyRequests.map((req) => (
              <div key={req.id} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex gap-4 items-center">
                    <div className="w-12 h-12 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
                      <span className="text-red-600 font-black text-lg">{req.blood_group}</span>
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-lg">{req.patient_name}</h3>
                      <p className="text-slate-500 text-sm flex items-center gap-1">
                        <MapPin size={14} /> {req.hospital_name}, {req.city}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center gap-2 text-xs font-bold text-slate-600">
                      <Droplet size={12} />
                      {req.units_needed} Units
                    </div>
                    <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center gap-2 text-xs font-bold text-slate-600">
                      <Calendar size={12} />
                      {new Date(req.created_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              </div>
              ))}
            </div>
            ) : (
            <div className="bg-white rounded-3xl p-12 text-center border-2 border-dashed border-slate-100">
              <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <Search size={32} className="text-slate-300" />
              </div>
              <h3 className="font-bold text-slate-800 mb-1">All Clear!</h3>
              <p className="text-slate-500 text-sm">No active emergency requests right now!</p>
            </div>
            )}
          </motion.div>
        </div>

        <div className="lg:col-span-1">
          <ActivityHistory />
        </div>
      </div>
    </div>
  );
}
