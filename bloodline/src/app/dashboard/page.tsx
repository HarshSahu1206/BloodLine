"use client";

import { useUserAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/navbar";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import MemberDashboard from "@/components/MemberDashboard";
import DonorDashboard from "@/components/DonorDashboard";
import SeekerDashboard from "@/components/SeekerDashboard";
import { Activity } from "lucide-react";

export default function UserDashboard() {
  const { user, role, loading: authLoading, hasActiveRequest, checkingActiveRequest, isDonor, checkActiveRequests } = useUserAuth();
  const router = useRouter();
  const [hasChecked, setHasChecked] = useState(false);
  const [checkComplete, setCheckComplete] = useState(false);

  useEffect(() => {
    console.log('Dashboard useEffect - authLoading:', authLoading, 'user?.id:', user?.id, 'checkingActiveRequest:', checkingActiveRequest, 'hasChecked:', hasChecked);
    
    if (authLoading || !user?.id) {
      return;
    }

    if (!user) {
      router.push("/");
      return;
    }

    if (hasChecked) {
      if (!checkingActiveRequest) {
        setCheckComplete(true);
      }
      return;
    }

    // Only run check if not checked yet, auth is loaded, and user exists
    console.log("[Dashboard Page] Mounted, calling checkActiveRequests...");
    const runCheck = async () => {
      await checkActiveRequests();
      setCheckComplete(true);
      setHasChecked(true);
    };
    runCheck();
  }, [user?.id, authLoading]);

  if (authLoading || !checkComplete) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Activity className="animate-spin text-red-500" size={48} />
          <p className="text-slate-500">Loading...</p>
        </div>
      </div>
    );
  }

  const renderDashboard = () => {
    // Priority: if has active request, show Seeker (Emergency Request) Dashboard first
    console.log("[Dashboard] hasActiveRequest:", hasActiveRequest, "role:", role, "isDonor:", isDonor);
    if (hasActiveRequest) {
      return <SeekerDashboard />;
    }
    // If no active request, check if they are a donor
    if (isDonor) {
      return <DonorDashboard />;
    }
    // Otherwise show member dashboard
    return <MemberDashboard />;
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />
      <div className="flex-1 container mx-auto px-4 py-8 pt-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          {renderDashboard()}
        </motion.div>
      </div>
    </div>
  );
}
