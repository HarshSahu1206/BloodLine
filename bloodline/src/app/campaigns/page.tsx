"use client"

import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { Campaign } from "@/types";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CalendarIcon, MapPinIcon, ClockIcon } from "lucide-react";
import { format } from "date-fns";
import Link from "next/link";
import { Navbar } from "@/components/navbar";

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCampaigns() {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('campaigns')
          .select('*')
          .eq('status', 'approved')
          .order('date', { ascending: true });
        
        if (error) throw error;
        setCampaigns(data as Campaign[]);
      } catch (err) {
        console.error("Error fetching campaigns:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchCampaigns();
  }, []);

  const mockCampaigns: Campaign[] = useMemo(() => [
    {
      id: "camp-mock-1",
      name: "MITS Blood Drive 2026",
      description: "Join our community effort to replenish local blood banks. Refreshments provided for all donors.",
      organizer: " Students MITS, Gwalior",
      date: new Date(Date.now() + 86400000 * 5).toISOString(),
      location: "Admission Ground MITS, Gwalior",
      city: "Gwalior",
      createdAt: new Date().toISOString(),
      time: "9:00 AM - 3:00 PM",
      status: 'approved'
    },
    {
      id: "camp-mock-2",
      name: "Gwalior Monthly Blood Drive 2026",
      description: "Students and faculty are invited to donate. Help save lives.!",
      organizer: "Gwalior Municiapl Coorperation",
      date: new Date(Date.now() + 86400000 * 12).toISOString(),
      location: "Mela Ground, Race Course Road, Gwalior",
      city: "Gwalior",
      createdAt: new Date().toISOString(),
      time: "10:00 AM - 5:00 PM",
      status: 'approved'
    },
    {
      id: "camp-mock-3",
      name: "Indian Red Cross Society (IRCS) ",
      description: "Partnering with local businesses to support emergency services.",
      organizer: "IRCS",
      date: new Date(Date.now() + 86400000 * 20).toISOString(),
      location: "Main Hall, GRMC College, Gwalior",
      city: "Gwalior",
      createdAt: new Date().toISOString(),
      time: "8:00 AM - 2:00 PM",
      status: 'approved'
    }
  ], []);

  const displayCampaigns = campaigns.length > 0 ? campaigns : mockCampaigns;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />
      <div className="flex-1 container mx-auto px-4 py-8 pt-24">
        <div className="flex flex-col md:flex-row justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Blood Donation Campaigns</h1>
            <p className="text-gray-600 mt-2">Find and participate in upcoming donation drives near you.</p>
          </div>
          <Link href="/campaigns/register">
            <Button className="mt-4 md:mt-0 bg-red-600 hover:bg-red-700">Register New Campaign</Button>
          </Link>
        </div>

        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayCampaigns.map((campaign) => (
              <Card key={campaign.id} className="flex flex-col h-full border border-gray-100 bg-white shadow-sm hover:shadow-md transition-all rounded-2xl">
                <CardHeader className="bg-slate-50/30 border-b border-gray-50 pb-4">
                  <CardTitle className="text-xl text-red-700">{campaign.name}</CardTitle>
                  <CardDescription className="line-clamp-2">{campaign.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 space-y-4 pt-6">
                  <div className="flex items-center text-sm text-gray-600 gap-2">
                    <CalendarIcon className="w-4 h-4 text-red-500" />
                    <span>{campaign.date ? format(new Date(campaign.date), "PPP") : 'TBA'}</span>
                  </div>
                  <div className="flex items-center text-sm text-gray-600 gap-2">
                    <ClockIcon className="w-4 h-4 text-red-500" />
                    <span>{campaign.time || "9:00 AM - 5:00 PM"}</span>
                  </div>
                  <div className="flex items-start text-sm text-gray-600 gap-2">
                    <MapPinIcon className="w-4 h-4 text-red-500 mt-0.5" />
                    <span>{campaign.location}, {campaign.city}</span>
                  </div>
                </CardContent>
                <CardFooter className="pt-0">
                  <Button variant="outline" className="w-full border-red-200 text-red-600 hover:bg-red-50">View Details</Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
