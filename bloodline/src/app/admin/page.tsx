"use client"

import { useEffect, useState } from "react";
import { useUserAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/navbar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/use-toast";
import { supabase } from "@/lib/supabase";
import { BloodBank, Campaign, Donor } from "@/types";
import { Loader2, Plus, RefreshCw, Trash2, Phone, FileText, Search, Filter, Download, Printer, CheckCircle, XCircle, AlertTriangle, Info, BarChart3, MapPin, Users, Droplet, Clock } from "lucide-react";
import { generateDonorReport } from "@/lib/pdf-generator";
import { format } from "date-fns";
import { motion } from "framer-motion";
import * as XLSX from 'xlsx';

export default function AdminDashboard() {
  const { user, userData } = useUserAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  // Data states
  const [donors, setDonors] = useState<Donor[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [pendingCampaigns, setPendingCampaigns] = useState<any[]>([]);
  const [bloodBanks, setBloodBanks] = useState<BloodBank[]>([]);
  const [emergencyRequests, setEmergencyRequests] = useState<any[]>([]);
  const [normalRequests, setNormalRequests] = useState<any[]>([]);
  
  // Hospital form states
  const [newHospitalName, setNewHospitalName] = useState("");
  const [newHospitalCity, setNewHospitalCity] = useState("");

  // Report/Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedDonor, setSelectedDonor] = useState<Donor | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    const reader = new FileReader();
    
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);

        if (data.length === 0) {
          toast({ title: "Empty File", description: "No data found in the Excel sheet.", variant: "destructive" });
          return;
        }

        toast({ title: "Importing...", description: `Processing ${data.length} donor records.` });

        let successCount = 0;
        let failCount = 0;
        let lastError = "";

        // Process and insert data
        for (const row of data as any[]) {
          const donorId = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`; // Generate a unique ID for imported donors
          
          try {
            // 1. Create a dummy user entry first to satisfy foreign key
            const { error: userError } = await supabase.from('users').upsert({
              id: donorId,
              email: row.Email || row.email || `${donorId.substring(0,8)}@imported.com`,
              display_name: row.FullName || row.fullName || row.Name || "Imported Donor",
              role: 'donor'
            });

            if (userError) {
              console.error("Error creating user:", userError);
              failCount++;
              lastError = userError.message;
              continue; 
            }

            // 2. Create donor entry
            const { error: donorError } = await supabase.from('donors').upsert({
              id: donorId,
              full_name: row.FullName || row.fullName || row.Name || "Imported Donor",
              email: row.Email || row.email || null,
              age: parseInt(row.Age || row.age) || 25,
              weight: parseInt(row.Weight || row.weight) || 60,
              gender: row.Gender || row.gender || "Male",
              blood_group: row.BloodGroup || row.bloodGroup || "O+",
              phone: row.Phone || row.phone || "0000000000",
              city: row.City || row.city || "Gwalior",
              is_eligible: true,
              final_status: 'Eligible'
            });

            if (donorError) {
              console.error("Error importing donor:", donorError);
              failCount++;
              lastError = donorError.message;
            } else {
              successCount++;
            }
          } catch (e: any) {
            failCount++;
            lastError = e.message;
          }
        }

        if (failCount > 0) {
          toast({ 
            title: "Import Partial Success", 
            description: `Added ${successCount} donors. ${failCount} failed. Last error: ${lastError}`,
            variant: "destructive"
          });
        } else {
          toast({ title: "Import Complete", description: `Successfully added ${successCount} donors to BloodLine.` });
        }
        
        fetchAdminData();
      } catch (err: any) {
        console.error("Excel processing error:", err);
        toast({ title: "Import Failed", description: err.message, variant: "destructive" });
      } finally {
        setIsImporting(false);
        // Reset input
        e.target.value = "";
      }
    };

    reader.readAsBinaryString(file);
  };

  
  // Form states
  const [newBankName, setNewBankName] = useState("");
  const [newBankCity, setNewBankCity] = useState("");

  // Campaign Form states
  const [isAddingCampaign, setIsAddingCampaign] = useState(false);
  const [newCampName, setNewCampName] = useState("");
  const [newCampOrganizer, setNewCampOrganizer] = useState("");
  const [newCampCity, setNewCampCity] = useState("");
  const [newCampDate, setNewCampDate] = useState("");
  const [newCampTime, setNewCampTime] = useState("");
  const [newCampLocation, setNewCampLocation] = useState("");
  const [newCampDescription, setNewCampDescription] = useState("");

  useEffect(() => {
    if (userData?.role === 'admin') {
      setIsAdmin(true);
      fetchAdminData();
    } else {
      setIsAdmin(false);
      setLoading(false);
    }
  }, [userData]);

  const fetchAdminData = async () => {
    // Add a safety timeout to prevent stuck loading
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error("Request timed out. Please refresh or check your connection.")), 10000)
    );

    try {
      setLoading(true);
      const [donorsRes, campaignsRes, pendingCampaignsRes, banksRes, requestsRes] = await Promise.race([
        Promise.all([
          supabase.from('donors').select('*'),
          supabase.from('campaigns').select('*').eq('status', 'approved').order('date', { ascending: true }),
          supabase.from('campaigns').select('*').eq('status', 'pending').order('created_at', { ascending: false }),
          supabase.from('blood_banks').select('*'),
          supabase.from('requests').select('*').order('created_at', { ascending: false })
        ]),
        timeoutPromise as Promise<any[]>
      ]);

      if (donorsRes.error) throw donorsRes.error;
      if (campaignsRes.error) throw campaignsRes.error;
      if (pendingCampaignsRes.error) throw pendingCampaignsRes.error;
      if (banksRes.error) throw banksRes.error;
      if (requestsRes.error) throw requestsRes.error;

      setDonors(donorsRes.data || []);
      setCampaigns(campaignsRes.data || []);
      setPendingCampaigns(pendingCampaignsRes.data || []);
      setBloodBanks(banksRes.data || []);
      
      const requests = (requestsRes.data as any[]) || [];
      setEmergencyRequests(requests.filter((r: any) => r.priority === 'Emergency'));
      setNormalRequests(requests.filter((r: any) => r.priority === 'Normal'));
    } catch (error: any) {
      console.error("Admin fetch error:", error);
      toast({ 
        title: "Connection Issue", 
        variant: "destructive", 
        description: error.message || "Failed to fetch admin data. Please try again." 
      });
    } finally {
      setLoading(false);
    }
  };
  
  // Hospital management functions
  const handleCreateHospital = async () => {
    if (!newHospitalName || !newHospitalCity) {
      toast({ title: "Validation Error", variant: "destructive", description: "Please fill both hospital name and city." });
      return;
    }

    try {
      const { error } = await supabase
        .from('hospitals')
        .insert({
          name: newHospitalName,
          city: newHospitalCity.toLowerCase()
        });

      if (error) throw error;
      
      toast({ title: "Hospital Added", description: "New hospital added to the database." });
      setNewHospitalName("");
      setNewHospitalCity("");
      fetchAdminData(); // Refresh
    } catch (error) {
      console.error(error);
      toast({ title: "Error", variant: "destructive", description: "Failed to add hospital." });
    }
  };

  const handleDeleteHospital = async (id: string) => {
    if (!confirm("Are you sure you want to remove this hospital?")) return;
    try {
      const { error } = await supabase.from('hospitals').delete().eq('id', id);
      if (error) throw error;
      
      toast({ title: "Hospital Removed", description: "The hospital has been deleted." });
      fetchAdminData();
    } catch (error) {
      console.error(error);
      toast({ title: "Error", variant: "destructive", description: "Failed to delete hospital." });
    }
  };

  const handleDeleteDonor = async (id: string) => {
    if (!confirm("Are you sure you want to remove this donor? This will also remove their user profile.")) return;
    try {
      // First delete from donors (handled by foreign key cascade usually, but being explicit)
      const { error: donorError } = await supabase.from('donors').delete().eq('id', id);
      if (donorError) throw donorError;

      // Then delete from users
      const { error: userError } = await supabase.from('users').delete().eq('id', id);
      if (userError) throw userError;

      toast({ title: "Donor Removed", description: "The donor profile has been deleted." });
      fetchAdminData();
    } catch (error) {
      console.error(error);
      toast({ title: "Error", variant: "destructive", description: "Failed to remove donor." });
    }
  };

  const handleUpdateDonorStatus = async (donorId: string, status: string, remarks: string) => {
    try {
      const { error } = await supabase
        .from('donors')
        .update({ 
          final_status: status
        })
        .eq('id', donorId);

      if (error) throw error;
      
      toast({ 
        title: "Status Updated", 
        description: `Donor is now marked as ${status}` 
      });
      setIsReportModalOpen(false);
      fetchAdminData();
    } catch (error: any) {
      console.error(error);
      toast({ title: "Update Failed", variant: "destructive", description: error.message });
    }
  };

  const filteredDonors = donors.filter(donor => {
    const matchesSearch = (donor.full_name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (donor.blood_group || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (donor.city || "").toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === "All" || donor.final_status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const donorStats = {
    total: donors.length,
    eligible: donors.filter(d => d.final_status === 'Eligible').length,
    rejected: donors.filter(d => d.final_status === 'Permanently Unfit').length,
    pending: donors.filter(d => !d.final_status || d.final_status === 'Pending').length
  };


  const handleDeleteRequest = async (id: string) => {
    if (!confirm("Are you sure you want to remove this request?")) return;
    try {
      const { error } = await supabase.from('requests').delete().eq('id', id);
      if (error) throw error;
      toast({ title: "Request Removed", description: "The blood request has been deleted." });
      fetchAdminData();
    } catch (error) {
      console.error(error);
      toast({ title: "Error", variant: "destructive", description: "Failed to remove request." });
    }
  };

  const handleCreateCampaign = async () => {
    if (!newCampName || !newCampOrganizer || !newCampCity || !newCampDate || !newCampTime || !newCampLocation) {
      toast({ title: "Validation Error", variant: "destructive", description: "Please fill all required fields." });
      return;
    }

    try {
      const { error } = await supabase
        .from('campaigns')
        .insert({
          name: newCampName,
          organizer: newCampOrganizer,
          city: newCampCity,
          date: new Date(newCampDate).toISOString(),
          time: newCampTime,
          location: newCampLocation,
          description: newCampDescription || "A blood donation campaign.",
          status: 'approved',
          organizer_id: user?.id
        });

      if (error) throw error;
      
      toast({ title: "Campaign Created", description: "Live campaign added successfully." });
      setIsAddingCampaign(false);
      // Reset form
      setNewCampName("");
      setNewCampOrganizer("");
      setNewCampCity("");
      setNewCampDate("");
      setNewCampTime("");
      setNewCampLocation("");
      setNewCampDescription("");
      
      fetchAdminData();
    } catch (error) {
      console.error(error);
      toast({ title: "Error", variant: "destructive", description: "Failed to create campaign." });
    }
  };

  const handleApproveCampaign = async (id: string) => {
    try {
      const { error } = await supabase
        .from('campaigns')
        .update({ status: 'approved' })
        .eq('id', id);
      
      if (error) throw error;
      toast({ title: "Campaign Approved", description: "The campaign is now live." });
      fetchAdminData();
    } catch (error) {
      console.error("Approval error:", error);
      toast({ title: "Error", variant: "destructive", description: "Failed to approve campaign." });
    }
  };

  const handleRejectCampaign = async (id: string) => {
    try {
      const { error } = await supabase
        .from('campaigns')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      toast({ title: "Campaign Rejected", description: "The request has been removed." });
      fetchAdminData();
    } catch (error) {
      console.error("Rejection error:", error);
      toast({ title: "Error", variant: "destructive", description: "Failed to reject campaign." });
    }
  };

  const handleCreateBank = async () => {
    if (!newBankName || !newBankCity) return;
    try {
      const { error } = await supabase
        .from('blood_banks')
        .insert({
          name: newBankName,
          city: newBankCity,
          phone: "555-0123",
          address: "123 Medical Way",
          stock: { 'A+': 0, 'A-': 0, 'B+': 0, 'B-': 0, 'AB+': 0, 'AB-': 0, 'O+': 0, 'O-': 0 },
        });

      if (error) throw error;
      
      setNewBankName("");
      setNewBankCity("");
      fetchAdminData(); // Refresh
      toast({ title: "Blood Bank Created", description: "New bank added successfully." });
    } catch (error) {
      console.error(error);
      toast({ title: "Error", variant: "destructive", description: "Failed to create blood bank." });
    }
  };

  const updateStock = async (bankId: string, bloodGroup: string, change: number) => {
    const bank = bloodBanks.find(b => b.id === bankId);
    if (!bank || !bank.stock) return;

    const currentStock = (bank.stock as any)[bloodGroup] || 0;
    const newStock = Math.max(0, currentStock + change);
    const updatedStock = { ...bank.stock, [bloodGroup]: newStock };

    try {
      const { error } = await supabase
        .from('blood_banks')
        .update({
          stock: updatedStock,
          last_updated: new Date().toISOString()
        })
        .eq('id', bankId);

      if (error) throw error;
      fetchAdminData(); // Refresh local state
    } catch (error) {
      console.error(error);
      toast({ title: "Error", variant: "destructive", description: "Failed to update stock." });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-10 h-10 animate-spin text-red-600" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Card className="max-w-md w-full p-8 text-center shadow-lg">
          <h2 className="text-2xl font-bold text-red-700 mb-4">Access Denied</h2>
          <p className="text-gray-600 mb-6">You do not have administrative privileges to view this page.</p>
          <Button onClick={() => window.location.href = '/'} className="bg-red-600">Return Home</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <div className="container mx-auto px-4 py-12 pt-24">
        <div className="flex justify-between items-center mb-10">
          <div>
            <h1 className="text-4xl font-bold text-slate-900">Admin Control Panel</h1>
            <p className="text-slate-500 mt-1">Manage donors, campaigns, and blood inventory.</p>
          </div>
          <div className="flex gap-3">
            <div className="relative">
              <input
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={handleExcelImport}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                disabled={isImporting}
              />
              <Button variant="outline" className="gap-2 bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100">
                {isImporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                Import Donors
              </Button>
            </div>
            <Button variant="outline" onClick={fetchAdminData} className="gap-2">
              <RefreshCw className="w-4 h-4" /> Refresh Data
            </Button>
          </div>
        </div>

        <Tabs defaultValue="donors" className="space-y-6">
          <TabsList className="grid w-full grid-cols-8 mb-8 bg-white p-1 rounded-xl shadow-sm border h-14 overflow-x-auto">
            <TabsTrigger value="donors" className="rounded-lg data-[state=active]:bg-red-50 data-[state=active]:text-red-700">Donors ({donors.length})</TabsTrigger>
            <TabsTrigger value="reports" className="rounded-lg data-[state=active]:bg-red-50 data-[state=active]:text-red-700">Verification Reports</TabsTrigger>
            <TabsTrigger value="analytics" className="rounded-lg data-[state=active]:bg-red-50 data-[state=active]:text-red-700">Analytics</TabsTrigger>
            <TabsTrigger value="emergency" className="rounded-lg data-[state=active]:bg-red-50 data-[state=active]:text-red-700">Emergency</TabsTrigger>
            <TabsTrigger value="normal" className="rounded-lg data-[state=active]:bg-red-50 data-[state=active]:text-red-700">Normal</TabsTrigger>
            <TabsTrigger value="requests" className="rounded-lg data-[state=active]:bg-red-50 data-[state=active]:text-red-700">Campaign Req</TabsTrigger>
            <TabsTrigger value="campaigns" className="rounded-lg data-[state=active]:bg-red-50 data-[state=active]:text-red-700">Campaigns</TabsTrigger>
            <TabsTrigger value="banks" className="rounded-lg data-[state=active]:bg-red-50 data-[state=active]:text-red-700">Blood Banks</TabsTrigger>
          </TabsList>

          <TabsContent value="donors">
             <Card className="border-none shadow-md overflow-hidden">
                <div className="p-4 border-b bg-white flex flex-col md:flex-row gap-4 justify-between items-center">
                  <div className="relative w-full md:w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input 
                      placeholder="Search name, blood group..." 
                      className="pl-10" 
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <div className="flex items-center gap-2 w-full md:w-auto">
                    <Filter className="w-4 h-4 text-slate-400" />
                    <select 
                      className="bg-slate-50 border rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-red-500"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      <option value="All">All Status</option>
                      <option value="Eligible">Eligible</option>
                      <option value="Temporarily Unfit">Temporarily Unfit</option>
                      <option value="Permanently Unfit">Permanently Unfit</option>
                      <option value="Pending">Pending Verification</option>
                    </select>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b text-sm font-semibold text-slate-700 uppercase">
                      <tr>
                        <th className="px-6 py-4">Donor Profile</th>
                        <th className="px-6 py-4">Location</th>
                        <th className="px-6 py-4">Verification Status</th>
                        <th className="px-6 py-4">Hemoglobin</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y text-slate-600">
                      {filteredDonors.map((donor) => (
                        <tr key={donor.id} className="hover:bg-slate-50/50 group">
                          <td className="px-6 py-4">
                            <div className="flex flex-col">
                              <span className="font-bold text-slate-900">{donor.full_name}</span>
                              <span className="text-xs text-slate-400">{donor.email || donor.phone}</span>
                              <div className="mt-1">
                                <span className="px-2 py-0.5 bg-red-50 text-red-600 rounded text-[10px] font-black uppercase tracking-wider">{donor.blood_group}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-1 text-sm text-slate-500">
                              <MapPin size={14} /> {donor.city}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            {(() => {
                              const status = donor.final_status || 'Pending';
                              const colors = {
                                'Eligible': 'bg-emerald-50 text-emerald-600 border-emerald-100',
                                'Temporarily Unfit': 'bg-amber-50 text-amber-600 border-amber-100',
                                'Permanently Unfit': 'bg-rose-50 text-rose-600 border-rose-100',
                                'Pending': 'bg-slate-50 text-slate-500 border-slate-100'
                              };
                              return (
                                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${colors[status as keyof typeof colors]}`}>
                                  {status}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="px-6 py-4">
                            <span className="font-bold text-slate-700">
                              {donor.hemoglobin_level ? `${donor.hemoglobin_level} g/dL` : 'N/A'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => handleDeleteDonor(donor.id)}
                                className="h-8 w-8 text-slate-300 hover:text-red-600 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
             </Card>
          </TabsContent>

          <TabsContent value="reports">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
               {filteredDonors.map(donor => (
                 <Card key={donor.id} className="border-none shadow-md hover:shadow-lg transition-all overflow-hidden bg-white group">
                    <div className={`h-2 w-full ${
                      donor.final_status === 'Eligible' ? 'bg-emerald-500' :
                      donor.final_status === 'Temporarily Unfit' ? 'bg-amber-500' :
                      donor.final_status === 'Permanently Unfit' ? 'bg-rose-500' : 'bg-slate-300'
                    }`} />
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-lg font-bold text-slate-900">{donor.full_name}</CardTitle>
                          <CardDescription>{donor.email}</CardDescription>
                        </div>
                        <span className="text-2xl font-black text-red-600/20">{donor.blood_group}</span>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                       <div className="flex items-center justify-between text-sm">
                          <span className="text-slate-500 font-medium">AI Confidence</span>
                          <span className="font-black text-slate-700">{donor.ai_confidence_score ? `${(donor.ai_confidence_score * 100).toFixed(0)}%` : 'Pending'}</span>
                       </div>
                       <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-600 italic">
                          &quot;{donor.ai_remarks || 'No report analyzed yet. Waiting for donor to upload blood test results.'}&quot;
                       </div>
                    </CardContent>
                    <CardFooter className="pt-0 flex gap-2">
                       <Button 
                        className="flex-1 bg-slate-900 hover:bg-slate-800 h-9 text-xs"
                        onClick={() => { setSelectedDonor(donor); setIsReportModalOpen(true); }}
                       >
                          Open Verification
                       </Button>
                       <Button 
                        variant="outline" 
                        className="h-9 w-9 p-0 hover:text-red-600"
                        onClick={() => generateDonorReport(donor)}
                       >
                          <Download size={14} />
                       </Button>
                    </CardFooter>
                 </Card>
               ))}
            </div>
          </TabsContent>

          <TabsContent value="analytics">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
               {[
                 { label: "Total Registered", value: donorStats.total, icon: Users, color: "bg-blue-500" },
                 { label: "Eligible Heroes", value: donorStats.eligible, icon: CheckCircle, color: "bg-emerald-500" },
                 { label: "Rejected/Unfit", value: donorStats.rejected, icon: XCircle, color: "bg-rose-500" },
                 { label: "Pending Verification", value: donorStats.pending, icon: Clock, color: "bg-amber-500" }
               ].map((stat, i) => (
                 <Card key={i} className="border-none shadow-md overflow-hidden relative">
                    <div className={`absolute top-0 left-0 w-1.5 h-full ${stat.color}`} />
                    <CardContent className="p-6">
                       <div className="flex justify-between items-center mb-4">
                          <div className={`p-2.5 rounded-xl ${stat.color} text-white`}>
                             <stat.icon size={20} />
                          </div>
                          <BarChart3 size={20} className="text-slate-100" />
                       </div>
                       <div className="text-3xl font-black text-slate-900 mb-1">{stat.value}</div>
                       <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">{stat.label}</div>
                    </CardContent>
                 </Card>
               ))}
            </div>
            
            <Card className="mt-8 border-none shadow-md">
              <CardHeader>
                <CardTitle>Blood Group Distribution</CardTitle>
                <CardDescription>Verified eligible donors by blood group</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-4">
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(bg => {
                    const count = donors.filter(d => d.blood_group === bg && d.final_status === 'Eligible').length;
                    return (
                      <div key={bg} className="text-center p-4 rounded-2xl bg-slate-50 border border-slate-100 group hover:border-red-200 transition-all">
                        <div className="text-xs font-black text-slate-400 mb-2 group-hover:text-red-500 transition-colors">{bg}</div>
                        <div className="text-2xl font-black text-slate-900">{count}</div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>


          <TabsContent value="emergency">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {emergencyRequests.length === 0 ? (
                <div className="col-span-full py-12 text-center text-slate-400 bg-white rounded-2xl border-2 border-dashed">
                  No emergency requests.
                </div>
              ) : (
                emergencyRequests.map(req => (
                  <Card key={req.id} className="border-none shadow-md overflow-hidden flex flex-col border-l-4 border-l-red-500">
                    <CardHeader className="bg-red-50/50 pb-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-lg text-red-700">{req.patient_name}</CardTitle>
                          <CardDescription>{req.hospital_name} • {req.city}</CardDescription>
                        </div>
                        <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-[10px] font-black uppercase tracking-wider">Emergency</span>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-4 flex-1">
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div className="p-2 bg-slate-50 rounded-lg text-center">
                          <p className="text-[10px] text-slate-400 uppercase font-bold">Blood Group</p>
                          <p className="text-lg font-black text-red-600">{req.blood_group}</p>
                        </div>
                        <div className="p-2 bg-slate-50 rounded-lg text-center">
                          <p className="text-[10px] text-slate-400 uppercase font-bold">Units Needed</p>
                          <p className="text-lg font-black text-slate-800">{req.units_needed}</p>
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 mb-1 flex items-center gap-2 font-medium">
                        <Phone className="w-3 h-3" /> {req.contact_number}
                      </p>
                      <p className="text-[10px] text-slate-400">Requested: {new Date(req.created_at).toLocaleString()}</p>
                    </CardContent>
                    <CardFooter className="bg-slate-50/50 pt-4">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => handleDeleteRequest(req.id)}
                        className="w-full text-red-600 hover:bg-red-50 gap-2"
                      >
                        <Trash2 className="w-4 h-4" /> Delete Request
                      </Button>
                    </CardFooter>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="normal">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {normalRequests.length === 0 ? (
                <div className="col-span-full py-12 text-center text-slate-400 bg-white rounded-2xl border-2 border-dashed">
                  No normal requests.
                </div>
              ) : (
                normalRequests.map(req => (
                  <Card key={req.id} className="border-none shadow-md overflow-hidden flex flex-col border-l-4 border-l-slate-400">
                    <CardHeader className="bg-slate-50/50 pb-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-lg text-slate-800">{req.patient_name}</CardTitle>
                          <CardDescription>{req.hospital_name} • {req.city}</CardDescription>
                        </div>
                        <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-[10px] font-black uppercase tracking-wider">Normal</span>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-4 flex-1">
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div className="p-2 bg-slate-50 rounded-lg text-center">
                          <p className="text-[10px] text-slate-400 uppercase font-bold">Blood Group</p>
                          <p className="text-lg font-black text-red-600">{req.blood_group}</p>
                        </div>
                        <div className="p-2 bg-slate-50 rounded-lg text-center">
                          <p className="text-[10px] text-slate-400 uppercase font-bold">Units Needed</p>
                          <p className="text-lg font-black text-slate-800">{req.units_needed}</p>
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 mb-1 flex items-center gap-2 font-medium">
                        <Phone className="w-3 h-3" /> {req.contact_number}
                      </p>
                      <p className="text-[10px] text-slate-400">Requested: {new Date(req.created_at).toLocaleString()}</p>
                    </CardContent>
                    <CardFooter className="bg-slate-50/50 pt-4">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => handleDeleteRequest(req.id)}
                        className="w-full text-red-600 hover:bg-red-50 gap-2"
                      >
                        <Trash2 className="w-4 h-4" /> Delete Request
                      </Button>
                    </CardFooter>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="requests">
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {pendingCampaigns.length === 0 ? (
                  <div className="col-span-full py-12 text-center text-slate-400 bg-white rounded-2xl border-2 border-dashed">
                    No pending campaign requests.
                  </div>
                ) : (
                  pendingCampaigns.map(camp => (
                    <Card key={camp.id} className="border-none shadow-md overflow-hidden flex flex-col">
                      <CardHeader className="bg-amber-50/50 pb-4">
                        <CardTitle className="text-lg text-amber-700">{camp.name}</CardTitle>
                        <CardDescription>{camp.city} • {camp.location}</CardDescription>
                      </CardHeader>
                      <CardContent className="pt-4 flex-1">
                        <p className="text-sm text-slate-600 mb-2 font-medium">Organizer: {camp.organizer}</p>
                        <p className="text-xs text-slate-500 line-clamp-3 mb-4">{camp.description}</p>
                        <p className="text-xs text-slate-400">Proposed Date: {new Date(camp.date).toLocaleDateString()}</p>
                      </CardContent>
                      <CardFooter className="bg-slate-50/50 gap-2 pt-4">
                        <Button onClick={() => handleApproveCampaign(camp.id)} className="flex-1 bg-emerald-600 hover:bg-emerald-700">Approve</Button>
                        <Button onClick={() => handleRejectCampaign(camp.id)} variant="outline" className="flex-1 text-red-600 border-red-200 hover:bg-red-50">Reject</Button>
                      </CardFooter>
                    </Card>
                  ))
                )}
             </div>
          </TabsContent>

          <TabsContent value="campaigns">
             <div className="space-y-6">
                <Card className="border-dashed border-2 border-slate-200 shadow-none bg-slate-50/50">
                  <CardHeader className="pb-4 flex flex-row items-center justify-between">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Plus className="w-5 h-5 text-red-600" /> Create New Live Campaign
                    </CardTitle>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setIsAddingCampaign(!isAddingCampaign)}
                      className="text-slate-500"
                    >
                      {isAddingCampaign ? "Cancel" : "Add Campaign"}
                    </Button>
                  </CardHeader>
                  {isAddingCampaign && (
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Campaign Name</Label>
                          <Input placeholder="MITS Blood Drive" value={newCampName} onChange={e => setNewCampName(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label>Organizer</Label>
                          <Input placeholder="Indian Red Cross" value={newCampOrganizer} onChange={e => setNewCampOrganizer(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label>City</Label>
                          <Input placeholder="Gwalior" value={newCampCity} onChange={e => setNewCampCity(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label>Location / Address</Label>
                          <Input placeholder="GRMC College, Gwalior" value={newCampLocation} onChange={e => setNewCampLocation(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label>Date</Label>
                          <Input type="date" value={newCampDate} onChange={e => setNewCampDate(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label>Time</Label>
                          <Input placeholder="9:00 AM - 5:00 PM" value={newCampTime} onChange={e => setNewCampTime(e.target.value)} />
                        </div>
                        <div className="col-span-full space-y-2">
                          <Label>Description</Label>
                          <Input placeholder="Brief description of the event..." value={newCampDescription} onChange={e => setNewCampDescription(e.target.value)} />
                        </div>
                      </div>
                      <Button onClick={handleCreateCampaign} className="w-full bg-red-600 hover:bg-red-700 mt-4">Publish Live Campaign</Button>
                    </CardContent>
                  )}
                </Card>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {campaigns.map(camp => (
                    <Card key={camp.id} className="border-none shadow-md overflow-hidden">
                      <CardHeader className="bg-red-50/50 pb-4">
                        <CardTitle className="text-lg text-red-700">{camp.name}</CardTitle>
                        <CardDescription>{camp.city}</CardDescription>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <p className="text-sm text-slate-600 mb-2 font-medium">Organizer: {camp.organizer}</p>
                        <p className="text-xs text-slate-500 mb-2">{camp.location}</p>
                        <p className="text-xs text-slate-400">Date: {new Date(camp.date).toLocaleDateString()} • {camp.time}</p>
                      </CardContent>
                      <CardFooter className="bg-slate-50/50 pt-4">
                         <Button onClick={() => handleRejectCampaign(camp.id)} variant="ghost" size="sm" className="w-full text-red-600 hover:bg-red-50 gap-2">
                           <Trash2 size={14} /> Remove Campaign
                         </Button>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
             </div>
          </TabsContent>



          <TabsContent value="banks">
            <div className="space-y-6">
              <Card className="border-dashed border-2 border-slate-200 shadow-none bg-slate-50/50">
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Plus className="w-5 h-5 text-red-600" /> Add New Blood Bank
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col sm:flex-row gap-4 items-end">
                    <div className="flex-1 space-y-2">
                      <Label>Bank Name</Label>
                      <Input placeholder="City General Hospital" value={newBankName} onChange={e => setNewBankName(e.target.value)} />
                    </div>
                    <div className="flex-1 space-y-2">
                      <Label>City</Label>
                      <Input placeholder="Gwalior" value={newBankCity} onChange={e => setNewBankCity(e.target.value)} />
                    </div>
                    <Button onClick={handleCreateBank} className="bg-red-600">Create Bank</Button>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 gap-6">
                {bloodBanks.map(bank => (
                  <Card key={bank.id} className="border-none shadow-md">
                    <CardHeader className="flex flex-row items-center justify-between bg-slate-50/50 border-b pb-4">
                      <div>
                        <CardTitle className="text-xl text-slate-900">{bank.name}</CardTitle>
                        <CardDescription>{bank.city} • {bank.address}</CardDescription>
                      </div>
                      <div className="text-xs text-slate-400 italic">Last updated: {new Date(bank.last_updated).toLocaleString()}</div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
                        {Object.keys(bank.stock || {}).map(group => (
                          <div key={group} className="flex flex-col items-center p-3 rounded-xl border bg-white shadow-sm hover:border-red-200 transition-all group">
                            <span className="text-sm font-bold text-slate-500 group-hover:text-red-600">{group}</span>
                            <span className="text-2xl font-black text-slate-800 my-1">{(bank.stock as any)[group]}</span>
                            <div className="flex gap-1">
                              <button onClick={() => updateStock(bank.id, group, -1)} className="w-6 h-6 rounded-full bg-slate-100 hover:bg-red-100 hover:text-red-600 flex items-center justify-center font-bold transition-colors">-</button>
                              <button onClick={() => updateStock(bank.id, group, 1)} className="w-6 h-6 rounded-full bg-slate-100 hover:bg-red-100 hover:text-red-600 flex items-center justify-center font-bold transition-colors">+</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Report Verification Modal */}
      {isReportModalOpen && selectedDonor && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
          >
            {/* Modal Header */}
            <div className="p-6 border-b bg-slate-50 flex justify-between items-center">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-red-600 flex items-center justify-center text-white shadow-lg shadow-red-200">
                  <FileText size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">Final Verification Report</h2>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Donor ID: {selectedDonor.id.substring(0, 8)}</p>
                </div>
              </div>
              <div className="flex gap-2">
                {selectedDonor.report_pdf_url && (
                  <a 
                    href={selectedDonor.report_pdf_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 transition-colors"
                  >
                    <Download size={16} />
                    <span className="text-xs font-bold">Download Report</span>
                  </a>
                )}
                <Button variant="outline" size="sm" onClick={() => generateDonorReport(selectedDonor)} className="gap-2 h-10 px-4 rounded-xl border-slate-200">
                  <Download size={16} /> PDF
                </Button>
                <Button variant="ghost" size="icon" onClick={() => setIsReportModalOpen(false)} className="h-10 w-10 rounded-xl hover:bg-slate-200 transition-colors">
                  <XCircle size={20} />
                </Button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-8 space-y-8">
              {/* Status Banner */}
              <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                selectedDonor.final_status === 'Eligible' ? 'bg-emerald-50 border-emerald-100 text-emerald-700' :
                selectedDonor.final_status === 'Temporarily Unfit' ? 'bg-amber-50 border-amber-100 text-amber-700' :
                selectedDonor.final_status === 'Permanently Unfit' ? 'bg-rose-50 border-rose-100 text-rose-700' :
                'bg-slate-50 border-slate-100 text-slate-700'
              }`}>
                <div className="flex items-center gap-3">
                  <Info size={20} />
                  <span className="font-bold uppercase tracking-wide">Current Eligibility: {selectedDonor.final_status || 'Pending Verification'}</span>
                </div>
                {selectedDonor.verification_timestamp && (
                  <span className="text-xs opacity-70 font-medium">Last Reviewed: {format(new Date(selectedDonor.verification_timestamp), 'PPP p')}</span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* A. Personal Information */}
                <section className="space-y-4">
                  <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <Users size={14} className="text-red-500" /> A. Personal Information
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Full Name</p>
                      <p className="text-sm font-bold text-slate-900">{selectedDonor.full_name}</p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Blood Group</p>
                      <p className="text-sm font-black text-red-600">{selectedDonor.blood_group}</p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Age / Weight</p>
                      <p className="text-sm font-bold text-slate-900">{selectedDonor.age} yrs / {selectedDonor.weight || 65} kg</p>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Contact</p>
                      <p className="text-sm font-bold text-slate-900">{selectedDonor.phone}</p>
                    </div>
                  </div>
                </section>

                {/* B. Medical Verification */}
                <section className="space-y-4">
                  <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <Droplet size={14} className="text-red-500" /> B. Medical Details
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-xs font-bold text-slate-500">Hemoglobin Level</span>
                      <span className="text-sm font-black text-slate-900">{selectedDonor.hemoglobin_level ? `${selectedDonor.hemoglobin_level} g/dL` : 'Not Available'}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-xs font-bold text-slate-500">RBC Count</span>
                      <span className="text-sm font-black text-slate-900">{selectedDonor.rbc_count ? `${selectedDonor.rbc_count} M/mm³` : 'Not Available'}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-xs font-bold text-slate-500">WBC Count</span>
                      <span className="text-sm font-black text-slate-900">{selectedDonor.wbc_count ? `${selectedDonor.wbc_count} K/mm³` : 'Not Available'}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-xs font-bold text-slate-500">Platelets Count</span>
                      <span className="text-sm font-black text-slate-900">{selectedDonor.platelets_count ? `${selectedDonor.platelets_count} K/mm³` : 'Not Available'}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-xs font-bold text-slate-500">Last Donation</span>
                      <span className="text-sm font-black text-slate-900">{selectedDonor.last_donation_date ? format(new Date(selectedDonor.last_donation_date), 'PPP') : 'Never'}</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Medical Conditions</p>
                      <p className="text-xs font-medium text-slate-700">{selectedDonor.medical_conditions?.length ? selectedDonor.medical_conditions.join(', ') : 'None reported'}</p>
                    </div>
                  </div>
                </section>
              </div>

              {/* C & D. AI Analysis */}
              <section className="bg-slate-900 text-white rounded-3xl p-8 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-red-600/10 rounded-full blur-3xl" />
                <div className="relative z-10 grid md:grid-cols-2 gap-8">
                  <div>
                    <h3 className="text-xs font-black text-red-400 uppercase tracking-[0.2em] mb-4">C. AI Analysis Results</h3>
                    <div className="space-y-4">
                      {selectedDonor.report_uploaded_at ? (
                        <>
                          <div className="flex items-end gap-2">
                            <span className="text-5xl font-black">{((selectedDonor.ai_confidence_score ?? 0) * 100).toFixed(0)}%</span>
                            <span className="text-xs font-bold text-slate-400 mb-2">Confidence Score</span>
                          </div>
                          {selectedDonor.risk_flags?.length ? (
                            <div className="flex flex-wrap gap-2">
                              {selectedDonor.risk_flags.map((flag, i) => (
                                <span key={i} className="px-3 py-1 bg-white/10 rounded-full text-[10px] font-bold border border-white/10 uppercase tracking-wider">{flag}</span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-sm text-slate-400 italic">No risk flags detected</p>
                          )}
                        </>
                      ) : (
                        <div className="p-6 bg-white/5 rounded-2xl border border-white/10 text-center">
                          <FileText size={32} className="text-slate-500 mx-auto mb-3" />
                          <p className="text-sm text-slate-400">
                            {selectedDonor.report_pdf_url ? "Report uploaded, awaiting AI analysis" : "No report analyzed yet"}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            {selectedDonor.report_pdf_url ? "AI processing in progress" : "Waiting for donor to upload blood test results"}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-red-400 uppercase tracking-[0.2em] mb-4">D. Decision Reasons</h3>
                    {selectedDonor.decision_reasons?.length ? (
                      <ul className="space-y-2">
                        {selectedDonor.decision_reasons.map((reason, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs text-slate-300">
                            <CheckCircle size={14} className="text-emerald-500 mt-0.5 shrink-0" /> {reason}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-400 italic">No decision reasons available yet</p>
                    )}
                  </div>
                </div>
              </section>

              {/* E. Admin Action Area */}
              <section className="space-y-4 pt-4 border-t">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Final Admin Decision</h3>
                <div className="space-y-4">
                  <div>
                    <Label className="text-[10px] font-black text-slate-400 uppercase mb-2 block">Internal Admin Remarks</Label>
                    <textarea 
                      id="adminRemarks"
                      className="w-full h-24 bg-slate-50 border rounded-2xl p-4 text-sm focus:ring-2 focus:ring-red-500 outline-none"
                      placeholder="Add any internal notes about this verification..."
                      defaultValue={selectedDonor.admin_remarks || ''}
                    ></textarea>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button 
                      className="bg-emerald-600 hover:bg-emerald-700 rounded-xl gap-2 h-12 px-6"
                      onClick={() => {
                        const remarks = (document.getElementById('adminRemarks') as HTMLTextAreaElement).value;
                        handleUpdateDonorStatus(selectedDonor.id, 'Eligible', remarks);
                      }}
                    >
                      <CheckCircle size={18} /> Approve as Eligible
                    </Button>
                    <Button 
                      className="bg-amber-600 hover:bg-amber-700 rounded-xl gap-2 h-12 px-6"
                      onClick={() => {
                        const remarks = (document.getElementById('adminRemarks') as HTMLTextAreaElement).value;
                        handleUpdateDonorStatus(selectedDonor.id, 'Temporarily Unfit', remarks);
                      }}
                    >
                      <AlertTriangle size={18} /> Mark Temporarily Unfit
                    </Button>
                    <Button 
                      className="bg-rose-600 hover:bg-rose-700 rounded-xl gap-2 h-12 px-6"
                      onClick={() => {
                        const remarks = (document.getElementById('adminRemarks') as HTMLTextAreaElement).value;
                        handleUpdateDonorStatus(selectedDonor.id, 'Permanently Unfit', remarks);
                      }}
                    >
                      <XCircle size={18} /> Mark Permanently Unfit
                    </Button>
                  </div>
                </div>
              </section>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

