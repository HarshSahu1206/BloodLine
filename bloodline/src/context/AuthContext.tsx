"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { User } from "@supabase/supabase-js";

export type UserRole = "member" | "donor" | "seeker" | "admin";

interface UserContextType {
  user: User | null;
  userData: any | null;
  role: UserRole;
  loading: boolean;
  isDonor: boolean;
  hasActiveRequest: boolean;
  checkingActiveRequest: boolean;
  googleSignIn: () => void;
  logOut: () => void;
  updateRole: (newRole: UserRole) => Promise<void>;
  refetchUserData: () => Promise<void>;
  checkActiveRequests: () => Promise<void>;
  setUserData: React.Dispatch<React.SetStateAction<any | null>>;
}

const AuthContext = createContext<UserContextType>({
  user: null,
  userData: null,
  role: "member",
  loading: true,
  isDonor: false,
  hasActiveRequest: false,
  checkingActiveRequest: true,
  googleSignIn: () => {},
  logOut: () => {},
  updateRole: async () => {},
  refetchUserData: async () => {},
  checkActiveRequests: async () => {},
  setUserData: () => {},
});

export const AuthContextProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userData, setUserData] = useState<any | null>(null);
  const [role, setRole] = useState<UserRole>("member");
  const [isDonor, setIsDonor] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasActiveRequest, setHasActiveRequest] = useState(false);
  const [checkingActiveRequest, setCheckingActiveRequest] = useState(true);

  const googleSignIn = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) console.error("Error signing in with Google:", error.message);
  };

  const updateRole = async (newRole: UserRole) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from("users")
        .update({ role: newRole })
        .eq("id", user.id);

      if (error) throw error;

      setRole(newRole);
      setUserData((prev: any) => prev ? { ...prev, role: newRole } : null);
    } catch (error) {
      console.error("Error updating role:", error);
    }
  };

  const logOut = async () => {
    // No need to reset role here - we'll reset it on next login
    const { error } = await supabase.auth.signOut();
    if (error) console.error("Error signing out:", error.message);
  };

  const fetchUserData = async (userId: string, currentUser: User) => {
    // Define admin email from environment variable
    const ADMIN_EMAIL = process.env.NEXT_PUBLIC_ADMIN_EMAIL || "sahuharsh031@gmail.com";

    const { data: userRecord, error: userError } = await supabase
      .from("users")
      .select("*")
      .eq("id", userId)
      .single();

    let finalUserData = userRecord;

    if (userError && userError.code === "PGRST116") {
      // Create new user
      const { data: newData, error: insertError } = await supabase
        .from("users")
        .insert({
          id: userId,
          email: currentUser.email,
          display_name: currentUser.user_metadata?.full_name || currentUser.email?.split("@")[0],
          photo_url: currentUser.user_metadata?.avatar_url,
          role: currentUser.email === ADMIN_EMAIL ? "admin" : "member",
        })
        .select()
        .single();

      if (insertError) {
        console.error("Error creating user record:", insertError.message);
        return null;
      }
      finalUserData = newData;
    } else if (userError) {
      console.error("Error fetching user data:", userError.message);
      return null;
    } else {
      // Check if email matches admin and update role if needed
      if (currentUser.email === ADMIN_EMAIL && finalUserData.role !== "admin") {
        const { data: updatedData } = await supabase
          .from("users")
          .update({ role: "admin" })
          .eq("id", userId)
          .select()
          .single();
        if (updatedData) finalUserData = updatedData;
      }
      // No need to reset to member for others - keep their existing role
    }

    const { data: donorData } = await supabase
      .from("donors")
      .select("*")
      .eq("id", userId)
      .single();

    console.log("fetchUserData - donorData from Supabase:", donorData);

    // Set isDonor status!
    setIsDonor(!!donorData);

    const userData = {
      ...finalUserData,
      ...donorData,
      displayName: donorData?.full_name || finalUserData.display_name,
      photoURL: finalUserData.photo_url,
      bloodGroup: donorData?.blood_group,
      fcmToken: donorData?.fcm_token,
      finalStatus: donorData?.final_status || null,
      is_eligible: donorData?.is_eligible,
      lastDonationDate: donorData?.last_donation_date,
      totalDonations: donorData?.total_donations || 0,
      reportPdfUrl: donorData?.report_pdf_url,
      report_uploaded_at: donorData?.report_uploaded_at,
      hemoglobin_level: donorData?.hemoglobin_level,
      rbc_count: donorData?.rbc_count,
      wbc_count: donorData?.wbc_count,
      platelets_count: donorData?.platelets_count,
      medical_conditions: donorData?.medical_conditions,
      ai_confidence_score: donorData?.ai_confidence_score,
      decision_reasons: donorData?.decision_reasons,
      risk_flags: donorData?.risk_flags,
      verification_timestamp: donorData?.verification_timestamp,
      ai_remarks: donorData?.ai_remarks,
      admin_remarks: donorData?.admin_remarks
    };

    console.log("fetchUserData - returning userData:", userData);
    return userData;
  };

  const checkActiveRequests = async () => {
    console.log("=============================================");
    console.log("Auth loading:", loading);
    console.log("User ID:", user?.id);
    if (!user?.id) {
      console.log("User not fully loaded yet, skipping check");
      console.log("Selected Dashboard: None");
      console.log("=============================================");
      setHasActiveRequest(false);
      setCheckingActiveRequest(false);
      return;
    }
    try {
      setCheckingActiveRequest(true);
      console.log("Fetching requests for user:", user.id);
      const { data: activeRequests, error } = await supabase
        .from("requests")
        .select("id, status")
        .eq("requester_id", user.id);
      
      console.log("Active requests:", activeRequests);
      console.log("Fetched requests error:", error);
      
      let isActive = false;
      if (activeRequests && activeRequests.length > 0) {
        console.log("Active Requests Found:", activeRequests.length);
        for (const req of activeRequests) {
          console.log("Request Status:", req.status);
          // Check status exactly against Supabase values (pending, active, searching, etc.)
          const validActiveStatuses = ["Pending", "Active", "Searching", "Matched", "In Progress"];
          if (validActiveStatuses.includes(req.status)) {
            isActive = true;
            console.log("Found active request, status:", req.status);
            break;
          }
        }
      } else {
        console.log("Active Requests Found: 0");
      }

      console.log("Selected dashboard:", isActive ? 'Seeker' : 'Donor');
      console.log("=============================================");
      setHasActiveRequest(isActive);
    } catch (error) {
      console.error("Error checking active requests:", error);
      setHasActiveRequest(false);
    } finally {
      setCheckingActiveRequest(false);
    }
  };

  const refetchUserData = async () => {
    console.log("refetchUserData called!");
    if (!user) return;
    try {
      setLoading(true);
      const data = await fetchUserData(user.id, user);
      console.log("refetchUserData - data from fetchUserData:", data);
      if (data) {
        setUserData(data);
        console.log("refetchUserData - userData updated to:", data);
        setRole((data as any).role || "member");
      }
    } catch (err) {
      console.error("Failed to refetch user data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);

      if (currentUser && currentUser.id) {
        setLoading(true);
        const attemptFetch = async (retries = 2) => {
          try {
            const timeoutPromise = new Promise((_, reject) =>
              setTimeout(() => reject(new Error("Timeout")), 8000)
            );

            const data = await Promise.race([
              fetchUserData(currentUser.id, currentUser),
              timeoutPromise
            ]);

            if (data) {
              setUserData(data as any);
              setRole((data as any).role || "member");
              setLoading(false);
            } else {
              throw new Error("No data");
            }
          } catch (err) {
            if (retries > 0) {
              setTimeout(() => attemptFetch(retries - 1), 2000);
            } else {
              setUserData({
                id: currentUser.id,
                email: currentUser.email,
                displayName: currentUser.user_metadata?.full_name,
                photoURL: currentUser.user_metadata?.avatar_url,
                role: "member",
              });
              setRole("member");
              setLoading(false);
            }
          }
        };
        await attemptFetch(); // Wait for user data to be set
        // Also check for active requests
        await checkActiveRequests();
      } else {
        setUserData(null);
        setRole("member");
        setLoading(false);
        setHasActiveRequest(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, userData, role, loading, isDonor, hasActiveRequest, checkingActiveRequest, googleSignIn, logOut, updateRole, refetchUserData, checkActiveRequests, setUserData }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useUserAuth = () => {
  return useContext(AuthContext);
};
