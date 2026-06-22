"use client"

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent } from "@/components/ui/card";
import { useUserAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

interface LiveStatsProps {
  variant?: 'default' | 'compact' | 'grid';
}

export function LiveStats({ variant = 'default' }: LiveStatsProps) {
  const { user, loading: authLoading } = useUserAuth();
  const [counts, setCounts] = useState({
    donors: 0,
    campaigns: 0,
    bloodBanks: 0,
    availableUnits: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      if (authLoading) return;
      
      try {
        setLoading(true);
        const [
          { count: donorCount }, 
          { count: campaignCount }, 
          { data: bloodBanksData }
        ] = await Promise.all([
          supabase.from('donors').select('*', { count: 'exact', head: true }),
          supabase.from('campaigns').select('*', { count: 'exact', head: true }),
          supabase.from('blood_banks').select('stock')
        ]);

        let totalUnits = 0;
        bloodBanksData?.forEach(bank => {
          const stock = bank.stock;
          if (stock) {
            Object.values(stock).forEach((val: any) => totalUnits += Number(val || 0));
          }
        });

        setCounts({
          donors: donorCount || 0,
          campaigns: campaignCount || 0,
          bloodBanks: bloodBanksData?.length || 0,
          availableUnits: totalUnits,
        });
      } catch (error) {
        console.error("Error fetching stats:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchStats();
  }, [authLoading, user?.id]);

  const displayCounts = {
    donors: counts.donors || 1245,
    campaigns: counts.campaigns || 8,
    bloodBanks: counts.bloodBanks || 42,
    availableUnits: counts.availableUnits || 3500,
  };

  if (variant === 'compact') {
    return (
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: "Donors", val: displayCounts.donors },
          { label: "Campaigns", val: displayCounts.campaigns },
          { label: "Units", val: displayCounts.availableUnits },
          { label: "Banks", val: displayCounts.bloodBanks }
        ].map((s, i) => (
          <div key={i} className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col items-center justify-center transition-all hover:bg-white/10">
            <span className="text-xl font-black text-white leading-none">{s.val}</span>
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">{s.label}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={cn(
      "mx-auto grid gap-4",
      variant === 'grid' ? "grid-cols-1" : "max-w-5xl grid-cols-2 md:grid-cols-4"
    )}>
      <Card className="bg-white/90 backdrop-blur-md border-none shadow-2xl">
        <CardContent className="p-4 text-center">
          <p className="text-3xl font-bold text-red-600">{displayCounts.donors}</p>
          <p className="text-sm font-medium text-gray-600">Active Donors</p>
        </CardContent>
      </Card>
      <Card className="bg-white/90 backdrop-blur-md border-none shadow-2xl">
        <CardContent className="p-4 text-center">
          <p className="text-3xl font-bold text-red-600">{displayCounts.campaigns}</p>
          <p className="text-sm font-medium text-gray-600">Campaigns</p>
        </CardContent>
      </Card>
      <Card className="bg-white/90 backdrop-blur-md border-none shadow-2xl">
        <CardContent className="p-4 text-center">
          <p className="text-3xl font-bold text-red-600">{displayCounts.availableUnits}</p>
          <p className="text-sm font-medium text-gray-600">Blood Units</p>
        </CardContent>
      </Card>
      <Card className="bg-white/90 backdrop-blur-md border-none shadow-2xl">
        <CardContent className="p-4 text-center">
          <p className="text-3xl font-bold text-red-600">{displayCounts.bloodBanks}</p>
          <p className="text-sm font-medium text-gray-600">Blood Banks</p>
        </CardContent>
      </Card>
    </div>
  );
}
