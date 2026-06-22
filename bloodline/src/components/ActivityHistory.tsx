"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity, Calendar, Clock, Heart, Droplet, MapPin } from "lucide-react";
import { ActivityLog } from "@/types";
import { supabase } from "@/lib/supabase";
import { useUserAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";

interface ActivityHistoryProps {
  className?: string;
}

export default function ActivityHistory({ className }: ActivityHistoryProps) {
  const { user } = useUserAuth();
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [limit, setLimit] = useState(20);
  const [hasMore, setHasMore] = useState(false);

  const fetchActivities = useCallback(async (currentLimit: number) => {
    if (!user) return;

    try {
      setLoading(true);
      const { data, error, count } = await supabase
        .from("activity_log")
        .select("*", { count: "exact" })
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(currentLimit);

      if (error) throw error;

      setActivities(data || []);
      setHasMore((count || 0) > currentLimit);
    } catch (error) {
      console.error("Error fetching activity history:", error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchActivities(limit);
  }, [fetchActivities, limit]);

  const getActivityStyles = (type: string) => {
    switch (type) {
      case "donation":
        return {
          bg: "bg-emerald-50",
          border: "border-emerald-500",
          text: "text-emerald-800",
          icon: <Heart size={18} />,
        };
      case "request":
        return {
          bg: "bg-rose-50",
          border: "border-rose-400",
          text: "text-rose-700",
          icon: <Droplet size={18} />,
        };
      case "camp":
        return {
          bg: "bg-yellow-50",
          border: "border-yellow-400",
          text: "text-yellow-800",
          icon: <MapPin size={18} />,
        };
      default:
        return {
          bg: "bg-slate-50",
          border: "border-slate-400",
          text: "text-slate-700",
          icon: <Activity size={18} />,
        };
    }
  };

  const getActivityTitle = (type: string) => {
    switch (type) {
      case "donation":
        return "🩸 Blood Donated";
      case "request":
        return "🏥 Blood Request Made";
      case "camp":
        return "🏕️ Camp Registration";
      default:
        return "Activity";
    }
  };

  return (
    <Card className={`bg-white ${className}`}>
      <CardHeader className="pb-4 border-b border-gray-100 bg-white p-6">
        <CardTitle className="flex items-center gap-2 text-base font-semibold text-gray-800">
          <Activity className="w-5 h-5 text-red-600" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        {loading ? (
          <div className="p-4 text-center">
            <Activity className="animate-spin mx-auto text-gray-300 mb-2" />
            <p className="text-xs text-gray-500">Loading history...</p>
          </div>
        ) : activities.length > 0 ? (
          <div className="relative pl-6">
            {/* Vertical timeline line */}
            <div className="absolute left-1 top-0 bottom-0 w-0.5 bg-gray-100"></div>
            
            {activities.map((item) => {
              const styles = getActivityStyles(item.activity_type);
              return (
                <div key={item.id} className="mb-6 last:mb-0">
                  {/* Red dot */}
                  <div className="absolute left-0 w-2 h-2 rounded-full bg-red-500 mt-2 transform -translate-x-0.5"></div>
                  
                  {/* Content card */}
                  <div className="bg-gray-50 rounded-xl p-4">
                    <p className="text-sm font-semibold text-gray-800">
                      {getActivityTitle(item.activity_type)}
                    </p>
                    <p className="text-xs text-gray-500 mb-2">{item.description}</p>
                    <p className="text-xs text-gray-400">
                      <Calendar size={12} className="inline mr-1" />
                      {new Date(item.created_at).toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                      {' • '}
                      <Clock size={12} className="inline mr-1" />
                      {new Date(item.created_at).toLocaleTimeString(undefined, {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-6 text-center">
            <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3">
              <Activity size={24} className="text-gray-300" />
            </div>
            <h3 className="font-semibold text-gray-800 mb-1">No activity yet</h3>
            <p className="text-gray-500 text-sm">Your journey starts here 🌱</p>
          </div>
        )}
        {hasMore && (
          <div className="pt-4 mt-4 border-t border-gray-100">
            <Button
              variant="outline"
              className="w-full border-gray-200 text-gray-600 hover:bg-gray-50 font-medium rounded-xl"
              onClick={() => setLimit((prev) => prev + 20)}
            >
              Load More
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
