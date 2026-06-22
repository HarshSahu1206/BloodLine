"use client";

import { useEffect, useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Heart,
  Droplet,
  AlertCircle,
  MapPin,
  Calendar,
  Phone,
  CheckCircle2,
  User,
  Users,
  Upload,
  X,
  FileText,
  Loader2,
  Activity,
  Scale,
  ShieldCheck,
  Map,
  Clock
} from "lucide-react";
import { useUserAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { EmergencyRequest } from "@/types";
import { calculateDistance } from "@/lib/utils";
import { motion } from "framer-motion";
import ActivityHistory from "./ActivityHistory";
const container = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};
const item = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};
import { toast } from "@/components/ui/use-toast";

export default function DonorDashboard() {
  const { userData, user, updateRole, refetchUserData, setUserData } = useUserAuth();
  const [isEligible, setIsEligible] = useState(true);
  const [nextEligibleDate, setNextEligibleDate] = useState<string | null>(null);
  const [matchingRequests, setMatchingRequests] = useState<EmergencyRequest[]>([]);
  const [allRequests, setAllRequests] = useState<EmergencyRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [activeRequestFilter, setActiveRequestFilter] = useState<'all' | 'matching'>('matching');
  
  // Upload states
  const [uploading, setUploading] = useState(false);
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Manual entry form data
  const [manualForm, setManualForm] = useState({
    hemoglobin_level: "",
    rbc_count: "",
    wbc_count: "",
    platelets_count: "",
    medical_conditions: ""
  });

  useEffect(() => {
    // Check eligibility based on last donation date
    if (userData?.last_donation_date) {
      const lastDonation = new Date(userData.last_donation_date);
      const nextDate = new Date(lastDonation);
      nextDate.setDate(nextDate.getDate() + 56); // 8 weeks
      const now = new Date();
      setIsEligible(now > nextDate);
      if (!isEligible) {
        setNextEligibleDate(nextDate.toLocaleDateString());
      }
    }

    const fetchRequests = async () => {
      if (!user) return;
      try {
        setLoadingRequests(true);
        const { data } = await supabase
          .from("requests")
          .select("*, latitude, longitude")
          .eq("status", "Pending")
          .order("created_at", { ascending: false });

        const requests = (data as unknown as (EmergencyRequest & { latitude?: number | null; longitude?: number | null })[]) || [];
        setAllRequests(requests);

        // Filter matching blood groups if eligible
        if (isEligible && userData?.bloodGroup) {
          const getCompatibleTypes = (type: string): string[] => {
            const map: Record<string, string[]> = {
              "A+": ["A+", "O+", "O-"],
              "A-": ["A-", "O-"],
              "B+": ["B+", "O+", "O-"],
              "B-": ["B-", "O-"],
              "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
              "AB-": ["AB-", "A-", "B-", "O-"],
              "O+": ["O+", "O-"],
              "O-": ["O-"],
            };
            return map[type] || [];
          };
          const compatibleTypes = getCompatibleTypes(userData.bloodGroup);
          setMatchingRequests(requests.filter((req) => compatibleTypes.includes(req.blood_group)));
        }
      } catch (error) {
        console.error("Error fetching requests:", error);
      } finally {
        setLoadingRequests(false);
      }
    };

    fetchRequests();
  }, [user, userData, isEligible]);

  const handleDonationComplete = async () => {
    try {
      // Update last donation date and increment count
      const { error } = await supabase
        .from("donors")
        .update({
          last_donation_date: new Date().toISOString(),
          total_donations: (userData?.totalDonations || 0) + 1,
        })
        .eq("id", user?.id);

      if (error) throw error;

      toast({ title: "Thank you!", description: "Your donation has been recorded successfully! 🎉" });
      await refetchUserData();
    } catch (error) {
      console.error("Error updating donation:", error);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setShowManualEntry(false);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile && !showManualEntry) return;
    if (!user) return;

    try {
      setUploading(true);
      const formData = new FormData();
      let reportPdfUrl: string | null = null;

      if (selectedFile) {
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
        reportPdfUrl = publicUrl;
        formData.append('file', selectedFile);
      }

      if (showManualEntry) {
        // Handle manual entry
        const manualData = {
          hemoglobin_level: manualForm.hemoglobin_level ? parseFloat(manualForm.hemoglobin_level) : null,
          rbc_count: manualForm.rbc_count ? parseFloat(manualForm.rbc_count) : null,
          wbc_count: manualForm.wbc_count ? parseFloat(manualForm.wbc_count) : null,
          platelets_count: manualForm.platelets_count ? parseFloat(manualForm.platelets_count) : null,
          medical_conditions: manualForm.medical_conditions.split(",").map(s => s.trim()).filter(s => s),
          ai_remarks: "Manually entered by donor"
        };
        console.log("Submitting manual data:", manualData);
        formData.append('manualData', JSON.stringify(manualData));
      }

      console.log("Calling /api/ai-verification...");
      const response = await fetch('/api/ai-verification', {
        method: 'POST',
        body: formData
      });

      console.log("Response status:", response.status);
      const result = await response.json();
      console.log("Full API Response:", result);
      console.log('AI Response - is_eligible:', result.is_eligible, ', finalStatus:', result.finalStatus);

      if (!response.ok) {
        throw new Error(result.error || 'Upload failed');
      }

      // 3. Update donor record with report URL
      if (reportPdfUrl || showManualEntry) {
        const { error: updateError } = await supabase
          .from("donors")
          .update({ report_pdf_url: reportPdfUrl })
          .eq("id", user.id);
        if (updateError) throw updateError;
      }

      toast({ 
        title: "Report uploaded successfully!", 
        description: `Your eligibility status is: ${result.finalStatus}` 
      });

      console.log('userData before update:', userData);

      // Immediately update userData with new statuses
      if (userData) {
        const newUserData = {
          ...userData,
          is_eligible: result.is_eligible,
          finalStatus: result.finalStatus,
        };
        setUserData(newUserData);
        console.log('userData after setUserData call:', newUserData);
      }

      console.log("About to call refetchUserData...");
      // Also refetch user data to ensure everything is in sync
      await refetchUserData();
      console.log("refetchUserData completed, userData after refetch:", userData);

      // Reset states
      setSelectedFile(null);
      setShowManualEntry(false);
      setManualForm({
        hemoglobin_level: "",
        rbc_count: "",
        wbc_count: "",
        platelets_count: "",
        medical_conditions: ""
      });

    } catch (error: any) {
      console.error("Upload error details:", error);
      toast({ 
        title: "Upload failed", 
        description: error.message || "We couldn't read this report clearly. Try using manual entry.",
        variant: "destructive"
      });
      // Show manual entry as fallback
      setShowManualEntry(true);
    } finally {
      setUploading(false);
    }
  };

  // Calculate if we should show the upload section
  const shouldShowUploadSection = () => {
    if (!userData?.report_uploaded_at) return true;
    const uploadedDate = new Date(userData.report_uploaded_at);
    const now = new Date();
    const thirtyDaysInMs = 30 * 24 * 60 * 60 * 1000;
    return now.getTime() - uploadedDate.getTime() > thirtyDaysInMs;
  };

  const getNextUploadDate = () => {
    if (!userData?.report_uploaded_at) return null;
    const uploadedDate = new Date(userData.report_uploaded_at);
    uploadedDate.setDate(uploadedDate.getDate() + 30);
    return uploadedDate.toLocaleDateString();
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Welcome Header */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          className="bg-gradient-to-r from-gray-900 to-gray-800 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow duration-200"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-red-600 flex items-center justify-center">
                <span className="text-white font-bold text-xl">{(userData?.displayName || "D")[0].toUpperCase()}</span>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white">
                  Welcome back, {userData?.displayName || "Donor"}!
                </h2>
                <div className="flex items-center gap-3 mt-2 flex-wrap">
                  <div className="flex items-center gap-2 px-3 py-1 bg-red-500/20 text-red-400 border border-red-500/30 rounded-full text-sm font-semibold">
                    <Droplet className="w-4 h-4" />
                    {userData?.bloodGroup || "Not set"}
                  </div>
                  <div className="text-gray-400 text-sm">
                    <Heart className="inline w-4 h-4 mr-1" />
                    {userData?.totalDonations || 0} Donations
                  </div>
                </div>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              {isEligible ? (
                <Button onClick={handleDonationComplete} className="bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-semibold rounded-xl px-6 py-3 transition-all duration-150 shadow-sm">
                  Record Donation
                </Button>
              ) : (
                <div className="flex items-center gap-2 px-4 py-2 bg-orange-500/20 text-orange-400 border border-orange-500/30 rounded-full">
                  <AlertCircle size={16} />
                  <div className="text-left">
                    <div className="text-xs font-semibold uppercase tracking-wide">Recently Donated</div>
                    <div className="text-xs">Eligible again on {nextEligibleDate}</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0 }}
            className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 hover:shadow-md transition-shadow duration-200"
          >
            <div className="w-10 h-10 rounded-xl bg-red-50 p-2.5">
              <Droplet className="w-5 h-5 text-red-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900 mt-3">{userData?.totalDonations || 0}</p>
            <p className="text-xs font-medium text-gray-400 uppercase tracking-widest">Total Donations</p>
            <div className="h-1 rounded-full bg-red-500 w-8 mt-4"></div>
          </motion.div>
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.1 }}
            className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 hover:shadow-md transition-shadow duration-200"
          >
            <div className="w-10 h-10 rounded-xl bg-red-50 p-2.5">
              <Users className="w-5 h-5 text-red-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900 mt-3">{matchingRequests.length}</p>
            <p className="text-xs font-medium text-gray-400 uppercase tracking-widest">Matching Requests</p>
            <div className="h-1 rounded-full bg-red-500 w-8 mt-4"></div>
          </motion.div>
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.2 }}
            className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 hover:shadow-md transition-shadow duration-200"
          >
            <div className="w-10 h-10 rounded-xl bg-red-50 p-2.5">
              <ShieldCheck className="w-5 h-5 text-red-600" />
            </div>
            <p className="text-3xl font-bold mt-3" style={{
              color: userData?.is_eligible === true ? '#15803d' : 
                     userData?.is_eligible === false ? '#dc2626' : 
                     '#6b7280'
            }}>
              {userData?.is_eligible === true ? 'Eligible' : 
               userData?.is_eligible === false ? 'Not Eligible' : 
               'Not Verified'}
            </p>
            <p className="text-xs font-medium text-gray-400 uppercase tracking-widest">Eligibility</p>
            <div className="h-1 rounded-full w-8 mt-4" style={{
              backgroundColor: userData?.is_eligible === true ? '#15803d' : 
                              userData?.is_eligible === false ? '#dc2626' : 
                              '#e5e7eb'
            }}></div>
          </motion.div>
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.3 }}
            className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 hover:shadow-md transition-shadow duration-200"
          >
            <div className="w-10 h-10 rounded-xl bg-red-50 p-2.5">
              <Activity className="w-5 h-5 text-red-600" />
            </div>
            <p className="text-3xl font-bold mt-3" style={{
              color: userData?.finalStatus === 'Eligible' ? '#15803d' : 
                     userData?.finalStatus === 'Temporarily Unfit' ? '#d97706' : 
                     '#6b7280'
            }}>
              {userData?.finalStatus || 'Upload Required'}
            </p>
            <p className="text-xs font-medium text-gray-400 uppercase tracking-widest">Report Status</p>
            <div className="h-1 rounded-full w-8 mt-4" style={{
              backgroundColor: userData?.finalStatus === 'Eligible' ? '#15803d' : 
                              userData?.finalStatus === 'Temporarily Unfit' ? '#d97706' : 
                              '#e5e7eb'
            }}></div>
          </motion.div>
        </div>

        {/* Upload Report Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ delay: 0.4 }}
        >
          {shouldShowUploadSection() ? (
            <Card className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-shadow duration-200">
              <CardHeader className="pb-4 border-b border-gray-100 bg-white p-6">
                <CardTitle className="flex items-center gap-2 text-base font-semibold text-gray-800">
                  <FileText className="w-5 h-5 text-red-600" />
                  Upload Blood Test Report
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {!showManualEntry ? (
                  <div className="space-y-4">
                    {selectedFile ? (
                      <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
                        <div className="flex items-center gap-3">
                          <FileText className="w-5 h-5 text-gray-400" />
                          <div>
                            <p className="font-medium text-gray-900 text-sm">{selectedFile.name}</p>
                            <p className="text-xs text-gray-500">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                          </div>
                        </div>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => setSelectedFile(null)}
                          className="text-gray-400 hover:text-red-600"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    ) : (
                      <div 
                        onClick={() => fileInputRef.current?.click()}
                        className="border-2 border-dashed border-gray-200 rounded-xl bg-gray-50 hover:bg-red-50 hover:border-red-300 transition-all duration-200 py-10 text-center cursor-pointer"
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={handleFileSelect}
                          className="hidden"
                        />
                        <Upload className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                        <h3 className="text-base font-bold text-gray-900 mb-1">Click to upload or drag and drop</h3>
                        <p className="text-gray-500 text-xs">PDF, JPG, or PNG (max 5MB)</p>
                      </div>
                    )}

                    <div className="flex flex-col md:flex-row gap-3">
                      <Button 
                        onClick={handleUpload} 
                        disabled={!selectedFile || uploading}
                        className="flex-1 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-semibold rounded-xl px-6 py-3 transition-all duration-150 shadow-sm"
                      >
                        {uploading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin mr-2" />
                            Processing...
                          </>
                        ) : (
                          "Upload & Verify"
                        )}
                      </Button>
                      <Button 
                        variant="outline" 
                        onClick={() => setShowManualEntry(true)}
                        className="border border-gray-200 text-gray-600 hover:bg-gray-50 font-medium rounded-xl px-6 py-3 transition-all duration-150"
                      >
                        Enter Manually
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <Label className="text-xs font-medium text-gray-400 uppercase tracking-wide">Hemoglobin Level (g/dL)</Label>
                        <Input 
                          type="number" 
                          step="0.1"
                          placeholder="e.g., 14.5"
                          value={manualForm.hemoglobin_level}
                          onChange={(e) => setManualForm({ ...manualForm, hemoglobin_level: e.target.value })}
                          className="h-12 rounded-xl border-gray-200 text-base"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-medium text-gray-400 uppercase tracking-wide">RBC Count (M/mm³)</Label>
                        <Input 
                          type="number" 
                          step="0.1"
                          placeholder="e.g., 5.0"
                          value={manualForm.rbc_count}
                          onChange={(e) => setManualForm({ ...manualForm, rbc_count: e.target.value })}
                          className="h-12 rounded-xl border-gray-200 text-base"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-medium text-gray-400 uppercase tracking-wide">WBC Count (K/mm³)</Label>
                        <Input 
                          type="number" 
                          step="0.1"
                          placeholder="e.g., 7.5"
                          value={manualForm.wbc_count}
                          onChange={(e) => setManualForm({ ...manualForm, wbc_count: e.target.value })}
                          className="h-12 rounded-xl border-gray-200 text-base"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-medium text-gray-400 uppercase tracking-wide">Platelets Count (K/mm³)</Label>
                        <Input 
                          type="number" 
                          step="1"
                          placeholder="e.g., 250"
                          value={manualForm.platelets_count}
                          onChange={(e) => setManualForm({ ...manualForm, platelets_count: e.target.value })}
                          className="h-12 rounded-xl border-gray-200 text-base"
                        />
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <Label className="text-xs font-medium text-gray-400 uppercase tracking-wide">Medical Conditions (comma separated)</Label>
                        <Input 
                          placeholder="e.g., none"
                          value={manualForm.medical_conditions}
                          onChange={(e) => setManualForm({ ...manualForm, medical_conditions: e.target.value })}
                          className="h-12 rounded-xl border-gray-200 text-base"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col md:flex-row gap-3">
                      <Button 
                        onClick={handleUpload} 
                        disabled={uploading}
                        className="flex-1 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-semibold rounded-xl px-6 py-3 transition-all duration-150 shadow-sm"
                      >
                        {uploading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin mr-2" />
                            Processing...
                          </>
                        ) : (
                          "Submit"
                        )}
                      </Button>
                      <Button 
                        variant="outline" 
                        onClick={() => { setShowManualEntry(false); setSelectedFile(null); }}
                        className="border border-gray-200 text-gray-600 hover:bg-gray-50 font-medium rounded-xl px-6 py-3 transition-all duration-150"
                      >
                        Back to Upload
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-shadow duration-200">
              <CardHeader className="pb-4 border-b border-gray-100 bg-white p-6">
                <CardTitle className="flex items-center gap-2 text-base font-semibold text-gray-800">
                  <Clock className="w-5 h-5 text-gray-600" />
                  Next Report Upload
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="text-center space-y-2">
                  <p className="text-gray-700">
                    Your next blood test report can be uploaded starting on <span className="font-semibold text-gray-900">{getNextUploadDate()}</span>
                  </p>
                  <p className="text-xs text-gray-500">
                    Reports are only required every 30 days
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Profile Card */}
          <motion.div variants={item} className="lg:col-span-2">
            <Card className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-shadow duration-200">
              <CardHeader className="pb-4 border-b border-gray-100 bg-white p-6">
                <CardTitle className="flex items-center gap-2 text-base font-semibold text-gray-800">
                  <User className="w-5 h-5 text-red-600" />
                  My Profile
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="bg-gray-50 rounded-xl border border-gray-100 p-4">
                    <div className="flex items-center gap-2 mb-1">
                      <Droplet className="w-4 h-4 text-gray-400" />
                      <p className="text-xs text-gray-400 uppercase tracking-wide">Blood Group</p>
                    </div>
                    <p className="text-lg font-bold text-red-600">{userData?.bloodGroup || "Not set"}</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl border border-gray-100 p-4">
                    <div className="flex items-center gap-2 mb-1">
                      <Activity className="w-4 h-4 text-gray-400" />
                      <p className="text-xs text-gray-400 uppercase tracking-wide">Age</p>
                    </div>
                    <p className="text-base font-semibold text-gray-900">{userData?.age || "Not provided"} yrs</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl border border-gray-100 p-4">
                    <div className="flex items-center gap-2 mb-1">
                      <Scale className="w-4 h-4 text-gray-400" />
                      <p className="text-xs text-gray-400 uppercase tracking-wide">Weight</p>
                    </div>
                    <p className="text-base font-semibold text-gray-900">{userData?.weight ? `${userData.weight} kg` : "Not provided"}</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl border border-gray-100 p-4">
                    <div className="flex items-center gap-2 mb-1">
                      <Phone className="w-4 h-4 text-gray-400" />
                      <p className="text-xs text-gray-400 uppercase tracking-wide">Contact</p>
                    </div>
                    <p className="text-base font-semibold text-gray-900">{userData?.phone || "Not provided"}</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl border border-gray-100 p-4">
                    <div className="flex items-center gap-2 mb-1">
                      <Map className="w-4 h-4 text-gray-400" />
                      <p className="text-xs text-gray-400 uppercase tracking-wide">Location</p>
                    </div>
                    <p className="text-base font-semibold text-gray-900">{userData?.city || "Not provided"}</p>
                  </div>
                  {userData?.hemoglobin_level && (
                    <div className="bg-gray-50 rounded-xl border border-gray-100 p-4">
                      <div className="flex items-center gap-2 mb-1">
                        <ShieldCheck className="w-4 h-4 text-gray-400" />
                        <p className="text-xs text-gray-400 uppercase tracking-wide">Hemoglobin</p>
                      </div>
                      <p className="text-base font-semibold text-gray-900">{userData.hemoglobin_level} g/dL</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Activity History */}
          <motion.div variants={item}>
            <ActivityHistory className="rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-shadow duration-200" />
          </motion.div>
        </div>

        {/* Matching Requests Section */}
        <motion.div variants={item}>
          <Card className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-shadow duration-200">
            <CardHeader className="pb-4 border-b border-gray-100 bg-white p-6">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base font-semibold text-gray-800">
                  <AlertCircle className="w-5 h-5 text-red-600" />
                  Emergency Requests
                </CardTitle>
                {/* Filter Tabs */}
                <div className="flex gap-2 bg-gray-100 p-1 rounded-xl">
                  <button
                    onClick={() => setActiveRequestFilter('matching')}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                      activeRequestFilter === 'matching'
                        ? 'bg-white text-red-600 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    Matching Only ({matchingRequests.length})
                  </button>
                  <button
                    onClick={() => setActiveRequestFilter('all')}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                      activeRequestFilter === 'all'
                        ? 'bg-white text-red-600 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    All Requests ({allRequests.length})
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {loadingRequests ? (
                <div className="flex justify-center py-10">
                  <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-red-600" />
                </div>
              ) : (activeRequestFilter === 'matching' ? matchingRequests : allRequests).length === 0 ? (
                <div className="text-center py-10">
                  <CheckCircle2 className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-600 text-base">
                    {activeRequestFilter === 'matching' 
                      ? "No emergency requests matching your blood group at the moment." 
                      : "No emergency requests at the moment."}
                  </p>
                  <p className="text-gray-500 text-sm mt-1">Check back later or share your profile to help more lives!</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(activeRequestFilter === 'matching' ? matchingRequests : allRequests).map((request, index) => {
                let distanceText = "N/A";
                if (
                  userData?.latitude !== null && userData?.latitude !== undefined &&
                  userData?.longitude !== null && userData?.longitude !== undefined &&
                  request.latitude !== null && request.latitude !== undefined &&
                  request.longitude !== null && request.longitude !== undefined
                ) {
                  const dist = calculateDistance(
                    userData.latitude,
                    userData.longitude,
                    request.latitude,
                    request.longitude
                  );
                  distanceText = `${dist.toFixed(1)} km`;
                }
                return (
                  <motion.div key={request.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.1 }}>
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                      {/* Top Row */}
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <Heart className="w-5 h-5 text-red-600" />
                          <span className="text-lg font-bold text-red-600">{request.blood_group}</span>
                        </div>
                        <div className="bg-red-50 text-red-500 border border-red-200 rounded-full px-3 py-1 text-xs font-semibold">
                          EMERGENCY
                        </div>
                      </div>

                      {/* Patient + Hospital */}
                      <div className="space-y-2 mb-3">
                        <div className="flex items-center gap-2 text-sm text-gray-700">
                          <Users className="w-4 h-4" />
                          <span>{request.patient_name}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                          <MapPin className="w-4 h-4" />
                          <span>{request.hospital_name}, {request.city}</span>
                        </div>
                      </div>

                      {/* Distance Box */}
                      <div className="bg-red-50 border border-red-100 rounded-xl p-3 mt-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-red-400 text-xs">Distance from you</p>
                            <p className="text-red-600 font-bold text-lg">{distanceText}</p>
                          </div>
                          <Map className="w-5 h-5 text-red-500" />
                        </div>
                      </div>

                      {/* Units + Date */}
                      <div className="space-y-2 mt-3">
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Droplet className="w-4 h-4" />
                          <span>{request.units_needed} units needed</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-gray-400">
                          <Calendar className="w-4 h-4" />
                          <span>{new Date(request.created_at).toLocaleString()}</span>
                        </div>
                      </div>

                      {/* Call Button */}
                      <a 
                        href={`tel:${request.contact_number}`}
                        className="bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl px-4 py-3 w-full flex items-center justify-center gap-2 mt-4 transition-all duration-150"
                      >
                        <Phone className="w-5 h-5 text-white" />
                        <div className="flex flex-col items-center">
                          <span className="font-bold">Call Now</span>
                          <span className="text-green-100 text-xs">{request.contact_number}</span>
                        </div>
                      </a>
                    </div>
                  </motion.div>
                );
              })}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
