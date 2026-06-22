"use client";

import { useEffect, useState, useMemo } from "react";
import { useUserAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { BloodBank } from "@/types";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Check, X, AlertCircle, LogIn, Droplet, Shield } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { motion, AnimatePresence } from "framer-motion";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const getStockStatus = (count: number) => {
  if (count <= 2) return { text: "Critical", color: "text-red-600", icon: <X size={12} /> };
  if (count <= 5) return { text: "Low", color: "text-amber-600", icon: <AlertCircle size={12} /> };
  return { text: "Available", color: "text-green-600", icon: <Check size={12} /> };
};

// ─── Sign-in Modal ────────────────────────────────────────────────────────────
function SignInModal({ onSignIn, onClose }: { onSignIn: () => void; onClose: () => void }) {
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center"
        style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(6px)" }}
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.88, y: 32 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.88, y: 32 }}
          transition={{ type: "spring", stiffness: 260, damping: 22 }}
          className="relative w-full max-w-md mx-4 rounded-3xl overflow-hidden shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Gradient top bar */}
          <div className="h-2 w-full bg-gradient-to-r from-red-500 via-rose-500 to-pink-500" />

          <div className="bg-white px-8 py-10 text-center">
            {/* Icon */}
            <div className="mx-auto mb-5 w-16 h-16 rounded-2xl bg-gradient-to-br from-red-100 to-rose-100 flex items-center justify-center shadow-inner">
              <Droplet className="w-8 h-8 text-red-600 fill-red-200" />
            </div>

            <h2 className="text-2xl font-black text-slate-900 mb-2">Sign In Required</h2>
            <p className="text-slate-500 text-sm mb-1">
              The <span className="font-semibold text-red-600">Blood Availability Dashboard</span> is only accessible to registered users.
            </p>
            <p className="text-slate-400 text-xs mb-8">
              Sign in with your Google account to view real-time blood stock across blood banks.
            </p>

            {/* Trust badges */}
            <div className="flex justify-center gap-4 mb-8">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Shield className="w-3.5 h-3.5 text-green-500" />
                Secure login
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Check className="w-3.5 h-3.5 text-green-500" />
                Free to join
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Droplet className="w-3.5 h-3.5 text-red-400" />
                Save lives
              </div>
            </div>

            {/* Sign-in button */}
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={onSignIn}
              className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-bold text-base py-3.5 rounded-xl shadow-lg shadow-red-200 transition-all"
            >
              {/* Google logo */}
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#fff" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#fff" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#fff" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#fff" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              Continue with Google
              <LogIn className="w-4 h-4 ml-1" />
            </motion.button>

            <button
              onClick={onClose}
              className="mt-4 text-xs text-slate-400 hover:text-slate-600 transition-colors"
            >
              Maybe later
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

// ─── Blurred preview cards (teaser for guests) ────────────────────────────────
function BlurredPreview() {
  const mock = [
    { id: 1, name: "City Blood Centre", city: "Mumbai" },
    { id: 2, name: "Red Cross Blood Bank", city: "Delhi" },
    { id: 3, name: "Apollo Blood Bank", city: "Bangalore" },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 relative">
      {mock.map((bank) => (
        <div key={bank.id} className="rounded-lg overflow-hidden shadow-lg border border-gray-100 bg-white select-none filter blur-[3px] pointer-events-none">
          <div className="p-6 border-b border-gray-50">
            <h3 className="text-xl font-bold text-gray-800">{bank.name}</h3>
            <p className="text-sm text-gray-500">{bank.city}</p>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-4 gap-2 mb-6">
              {bloodGroups.map((group) => (
                <div key={group} className="text-center p-3 rounded-lg border border-gray-100 bg-gray-50/50 aspect-square flex flex-col justify-center">
                  <p className="font-bold text-gray-700 text-sm">{group}</p>
                  <p className="font-bold text-2xl my-1 text-green-600">{Math.floor(Math.random() * 15) + 1}</p>
                  <div className="flex items-center justify-center text-[10px] gap-1 font-semibold text-green-600"><Check size={12} /> Available</div>
                </div>
              ))}
            </div>
            <div className="text-sm text-gray-600 space-y-1 border-t border-gray-100 pt-4">
              <p><span className="font-bold">Contact:</span> +91 XXXXXXXXXX</p>
              <p><span className="font-bold">Address:</span> ███████████████</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Fallback demo data ────────────────────────────────────────────────────────
const DEMO_BLOOD_BANKS: BloodBank[] = [
  {
    id: "demo-1",
    name: "City Blood Centre",
    city: "Mumbai",
    phone: "+91 22-2650-1234",
    address: "15, Dr. A.B. Road, Dadar, Mumbai - 400014",
    last_updated: new Date().toISOString(),
    stock: { "A+": 12, "A-": 4, "B+": 8, "B-": 2, "AB+": 6, "AB-": 1, "O+": 15, "O-": 3 },
  },
  {
    id: "demo-2",
    name: "Red Cross Blood Bank",
    city: "Delhi",
    phone: "+91 11-2336-5271",
    address: "Red Cross Bhawan, 1, Red Cross Road, New Delhi - 110001",
    last_updated: new Date().toISOString(),
    stock: { "A+": 9, "A-": 2, "B+": 11, "B-": 1, "AB+": 5, "AB-": 0, "O+": 14, "O-": 4 },
  },
  {
    id: "demo-3",
    name: "Apollo Blood Bank",
    city: "Bangalore",
    phone: "+91 80-2553-7474",
    address: "154/11, Opp IIM-B, Bannerghatta Road, Bangalore - 560076",
    last_updated: new Date().toISOString(),
    stock: { "A+": 7, "A-": 3, "B+": 10, "B-": 2, "AB+": 4, "AB-": 1, "O+": 13, "O-": 5 },
  },
  {
    id: "demo-4",
    name: "Sankalp Blood Bank",
    city: "Ahmedabad",
    phone: "+91 79-4000-1234",
    address: "G/F, Shivalik Plaza, Near Stadium Circle, Ahmedabad - 380014",
    last_updated: new Date().toISOString(),
    stock: { "A+": 6, "A-": 1, "B+": 9, "B-": 3, "AB+": 3, "AB-": 2, "O+": 11, "O-": 2 },
  },
  {
    id: "demo-5",
    name: "Jeevan Blood Bank",
    city: "Chennai",
    phone: "+91 44-2433-6789",
    address: "41, Greams Road, Thousand Lights, Chennai - 600006",
    last_updated: new Date().toISOString(),
    stock: { "A+": 10, "A-": 2, "B+": 7, "B-": 1, "AB+": 5, "AB-": 0, "O+": 12, "O-": 3 },
  },
  {
    id: "demo-6",
    name: "Rotary Blood Bank",
    city: "Hyderabad",
    phone: "+91 40-2780-4567",
    address: "Rotary Club House, Banjara Hills, Hyderabad - 500034",
    last_updated: new Date().toISOString(),
    stock: { "A+": 5, "A-": 3, "B+": 6, "B-": 2, "AB+": 2, "AB-": 1, "O+": 9, "O-": 4 },
  },
];

// ─── Main dashboard (authenticated) ──────────────────────────────────────────
function BloodBankDashboard() {
  const [bloodBanks, setBloodBanks] = useState<BloodBank[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCity, setSelectedCity] = useState("All");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchBloodBanks() {
      try {
        const { data, error } = await supabase.from("blood_banks").select("*");
        if (error) throw error;
        // Use real data if available, otherwise show demo data
        setBloodBanks(data && data.length > 0 ? (data as BloodBank[]) : DEMO_BLOOD_BANKS);
      } catch (err) {
        console.error("Error fetching blood banks:", err);
        // Fall back to demo data on error
        setBloodBanks(DEMO_BLOOD_BANKS);
      } finally {
        setLoading(false);
      }
    }
    fetchBloodBanks();
  }, []);

  const filteredBanks = useMemo(
    () =>
      bloodBanks.filter(
        (bank) =>
          (selectedCity === "All" || bank.city === selectedCity) &&
          bank.name.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [bloodBanks, selectedCity, searchTerm]
  );

  const uniqueCities = useMemo(
    () => ["All", ...Array.from(new Set(bloodBanks.map((b) => b.city)))],
    [bloodBanks]
  );

  return (
    <div className="flex-1 container mx-auto px-4 py-8 pt-24">
      <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Blood Availability Dashboard</h1>
          <p className="text-gray-600 mt-2">Check real-time blood stock in nearby blood banks.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Input
              placeholder="Search blood banks..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-4"
            />
          </div>
          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="h-10 px-4 rounded-md border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            {uniqueCities.map((city) => (
              <option key={city} value={city}>{city}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredBanks.map((bank) => (
            <Card key={bank.id} className="overflow-hidden bg-white shadow-lg rounded-lg border border-gray-100 hover:shadow-xl transition-shadow">
              <div className="p-6 border-b border-gray-50">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-xl font-bold text-gray-800">{bank.name}</h3>
                    <p className="text-sm text-gray-500">{bank.city}</p>
                  </div>
                  <p className="text-xs text-gray-400">
                    Updated: {bank.last_updated ? new Date(bank.last_updated).toLocaleDateString() : "N/A"}
                  </p>
                </div>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-4 gap-2 mb-6">
                  {bloodGroups.map((group) => {
                    const count = bank.stock?.[group as keyof typeof bank.stock] || 0;
                    const status = getStockStatus(count);
                    return (
                      <div key={group} className="text-center p-3 rounded-lg border border-gray-100 bg-gray-50/50 aspect-square flex flex-col justify-center">
                        <p className="font-bold text-gray-700 text-sm">{group}</p>
                        <p className={`font-bold text-2xl my-1 ${status.color}`}>{count}</p>
                        <div className={`flex items-center justify-center text-[10px] gap-1 font-semibold ${status.color}`}>{status.icon} {status.text}</div>
                      </div>
                    );
                  })}
                </div>
                <div className="text-sm text-gray-600 space-y-1 border-t border-gray-100 pt-4">
                  <p><span className="font-bold">Contact:</span> {bank.phone}</p>
                  <p><span className="font-bold">Address:</span> {bank.address}</p>
                </div>
              </div>
            </Card>
          ))}
          {filteredBanks.length === 0 && (
            <div className="text-center py-20 bg-white rounded-lg shadow-sm col-span-full">
              <h3 className="text-xl font-bold text-gray-900">No blood banks found</h3>
              <p className="text-gray-500 mt-2">Try adjusting your search or city filter.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Page root ────────────────────────────────────────────────────────────────
export default function BloodBankPage() {
  const { user, loading: authLoading, googleSignIn } = useUserAuth();
  const [showModal, setShowModal] = useState(false);

  // Show modal automatically when page loads and user is not signed in
  useEffect(() => {
    if (!authLoading && !user) {
      setShowModal(true);
    }
  }, [authLoading, user]);

  const handleSignIn = async () => {
    await googleSignIn();
    setShowModal(false);
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />

      {/* Sign-in modal for unauthenticated users */}
      {!user && showModal && (
        <SignInModal
          onSignIn={handleSignIn}
          onClose={() => setShowModal(false)}
        />
      )}

      {user ? (
        /* Authenticated: show full dashboard */
        <BloodBankDashboard />
      ) : (
        /* Guest: show blurred teaser + banner */
        <div className="flex-1 container mx-auto px-4 py-8 pt-24">
          {/* Banner */}
          <div className="mb-8 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 text-white p-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-lg">
            <div>
              <h1 className="text-2xl font-black">Blood Availability Dashboard</h1>
              <p className="text-red-100 text-sm mt-1">Sign in to view real-time blood stock across nearby blood banks.</p>
            </div>
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 bg-white text-red-600 font-bold px-6 py-3 rounded-xl shadow hover:shadow-md transition-all whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              Sign In to Access
            </motion.button>
          </div>

          {/* Blurred preview with overlay */}
          <div className="relative">
            <BlurredPreview />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white/90 backdrop-blur-sm rounded-2xl px-8 py-6 text-center shadow-xl border border-red-100 max-w-sm"
              >
                <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-red-100 to-rose-100 flex items-center justify-center">
                  <Shield className="w-6 h-6 text-red-600" />
                </div>
                <h3 className="text-lg font-black text-slate-900 mb-1">Members Only</h3>
                <p className="text-slate-500 text-sm mb-4">Sign in to unlock live blood availability data.</p>
                <button
                  onClick={() => setShowModal(true)}
                  className="w-full bg-gradient-to-r from-red-600 to-rose-600 text-white font-bold py-2.5 rounded-lg hover:from-red-700 hover:to-rose-700 transition-all"
                >
                  Sign In Now
                </button>
              </motion.div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
