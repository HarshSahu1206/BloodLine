
"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { Loader2, User, Building2, Droplets, Hash, MapPin, Phone, AlertTriangle, Info, PenLine } from "lucide-react"
import { useEffect, useMemo } from "react"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { toast } from "@/components/ui/use-toast"
import { emergencyRequestSchema, type EmergencyRequestFormData } from "@/lib/schemas"
import { useUserAuth } from "@/context/AuthContext"
import { showRoleChangeNotification } from "@/components/RoleChangeNotification"
import { supabase } from "@/lib/supabase"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { cn } from "@/lib/utils"
import { INDIAN_CITIES_LIST } from "@/lib/indian-cities"
import { getHospitalsForCity } from "@/lib/hospitals"

const COUNTRY_CODES = [
  { code: "+91",  flag: "🇮🇳", label: "🇮🇳 +91"  },
  { code: "+1",   flag: "🇺🇸", label: "🇺🇸 +1"   },
  { code: "+44",  flag: "🇬🇧", label: "🇬🇧 +44"  },
  { code: "+61",  flag: "🇦🇺", label: "🇦🇺 +61"  },
  { code: "+971", flag: "🇦🇪", label: "🇦🇪 +971" },
  { code: "+65",  flag: "🇸🇬", label: "🇸🇬 +65"  },
  { code: "+60",  flag: "🇲🇾", label: "🇲🇾 +60"  },
  { code: "+966", flag: "🇸🇦", label: "🇸🇦 +966" },
  { code: "+49",  flag: "🇩🇪", label: "🇩🇪 +49"  },
  { code: "+33",  flag: "🇫🇷", label: "🇫🇷 +33"  },
];

export function EmergencyRequestForm() {
  const { user, updateRole, checkActiveRequests } = useUserAuth()
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isOtherHospital, setIsOtherHospital] = useState(false)
  const form = useForm<EmergencyRequestFormData>({
    resolver: zodResolver(emergencyRequestSchema) as any,
    defaultValues: {
      patientName: "",
      hospitalName: "",
      bloodGroup: "A+",
      unitsNeeded: 1,
      countryCode: "+91",
      contactNumber: "",
      city: "",
      priority: "Emergency",
      latitude: undefined,
      longitude: undefined,
    },
  })

  const cityValue = form.watch("city");

  // Derive hospital list instantly from built-in data
  const cityHospitals = useMemo(() => getHospitalsForCity(cityValue || ""), [cityValue]);

  // Request location on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          form.setValue('latitude', position.coords.latitude);
          form.setValue('longitude', position.coords.longitude);
        },
        () => {}
      );
    }
  }, [form]);

  // Debug function to test button click
  const handleDebugClick = () => {
    console.log('🎯 Button clicked!');
    console.log('📋 Form errors:', form.formState.errors);
    console.log('📝 Form values:', form.getValues());
  };

  async function onSubmit(data: EmergencyRequestFormData) {
    console.log('🚀 onSubmit called with:', data);
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to submit a request.",
        variant: "destructive",
      })
      return
    }

    const lastRequestTime = localStorage.getItem(`last_emergency_request_${user.id}`);
    if (lastRequestTime) {
      const timeDiff = Date.now() - parseInt(lastRequestTime, 10);
      const hoursDiff = timeDiff / (1000 * 60 * 60);
      if (hoursDiff < 2) {
        toast({
          title: "Request Limit Reached",
          description: "You can only submit one emergency request every 2 hours.",
          variant: "destructive",
        });
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/emergency', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          // Backend will combine the fields or we send them as is and let the backend combine them
          // Wait, the API endpoint needs to know to combine them, or we combine it here!
          contactNumber: (data.countryCode || "+91") + data.contactNumber,
          latitude: data.latitude || 22.7196,
          longitude: data.longitude || 75.8577,
        }),
      });

      // const result = await response.json();
      // if (!response.ok) throw new Error(result.error || "Failed to submit request");
           const result = await response.json();

             console.log("Status:", response.status);
             console.log("Response:", result);

              if (!response.ok) {
  console.error("Emergency API Error:", result);
  throw new Error(
    JSON.stringify(result, null, 2)
  );
}

      // Log activity
      await supabase
        .from("activity_log")
        .insert({
          user_id: user.id,
          activity_type: "request",
          description: `Submitted emergency blood request for ${data.patientName} (${data.bloodGroup}, ${data.unitsNeeded} units) at ${data.hospitalName} in ${data.city}`,
        });

      await updateRole('seeker');
      showRoleChangeNotification('seeker');

      toast({
        title: "Request Submitted",
        description: "Your emergency request is now live.",
        variant: "default",
      });

      localStorage.setItem(`last_emergency_request_${user.id}`, Date.now().toString());
      console.log("[Emergency Form] Request submitted, calling checkActiveRequests...");
      await checkActiveRequests(); // Refresh active request status
      console.log("[Emergency Form] checkActiveRequests done, pushing to /dashboard");
      router.push("/dashboard");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Could not submit request. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={(e) => {
        console.log('📝 Form submit event triggered!');
        console.log('e.preventDefault() will be called by form.handleSubmit');
        return form.handleSubmit(onSubmit)(e);
      }} className="space-y-8">
        
        {/* Patient & Hospital Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="patientName"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-slate-700 font-bold flex items-center gap-2">
                  <User size={16} className="text-red-500" /> Patient Name
                </FormLabel>
                <FormControl>
                  <Input placeholder="Full name of patient" {...field} className="h-12 bg-slate-50 border-slate-200 focus:bg-white focus:ring-red-500 rounded-xl" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="hospitalName"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-slate-700 font-bold flex items-center gap-2">
                  <Building2 size={16} className="text-red-500" /> Hospital / Clinic Name
                </FormLabel>
                <FormControl>
                  <div className="space-y-2">
                    {cityHospitals.length > 0 ? (
                      <>
                        <Select
                          onValueChange={(val) => {
                            if (val === "__other__") {
                              setIsOtherHospital(true);
                              field.onChange("");
                            } else {
                              setIsOtherHospital(false);
                              field.onChange(val);
                            }
                          }}
                          value={isOtherHospital ? "__other__" : field.value}
                        >
                          <SelectTrigger className="h-12 bg-slate-50 border-slate-200 focus:ring-red-500 rounded-xl">
                            <SelectValue placeholder="Select hospital in your city" />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl max-h-[300px]">
                            {cityHospitals.map((hospital) => (
                              <SelectItem key={hospital} value={hospital} className="font-medium">
                                {hospital}
                              </SelectItem>
                            ))}
                            <SelectItem value="__other__" className="font-medium text-blue-600">
                              <span className="flex items-center gap-2"><PenLine size={14} /> Other (type manually)</span>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        {isOtherHospital && (
                          <Input
                            placeholder="Enter hospital / clinic / medical centre name"
                            value={field.value}
                            onChange={(e) => field.onChange(e.target.value)}
                            className="h-12 bg-white border-blue-200 focus:ring-blue-400 rounded-xl"
                          />
                        )}
                      </>
                    ) : (
                      <Input
                        placeholder={cityValue ? "Hospital / clinic name" : "Select a city first, then pick hospital"}
                        {...field}
                        className="h-12 bg-slate-50 border-slate-200 focus:bg-white focus:ring-red-500 rounded-xl"
                      />
                    )}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Blood Group & Units Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="bloodGroup"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-slate-700 font-bold flex items-center gap-2">
                  <Droplets size={16} className="text-red-500" /> Blood Group Needed
                </FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger className="h-12 bg-slate-50 border-slate-200 focus:ring-red-500 rounded-xl">
                      <SelectValue placeholder="Select blood group" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent className="rounded-xl">
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((group) => (
                      <SelectItem key={group} value={group} className="font-medium">{group}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="unitsNeeded"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-slate-700 font-bold flex items-center gap-2">
                  <Hash size={16} className="text-red-500" /> Units Needed
                </FormLabel>
                <Select onValueChange={(val) => field.onChange(parseInt(val, 10))} defaultValue={field.value?.toString()}>
                  <FormControl>
                    <SelectTrigger className="h-12 bg-slate-50 border-slate-200 focus:ring-red-500 rounded-xl">
                      <SelectValue placeholder="Select units" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent className="rounded-xl">
                    {["1", "2", "3", "4", "5"].map((unit) => (
                      <SelectItem key={unit} value={unit} className="font-medium">{unit} {unit === "1" ? "Unit" : "Units"}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* City & Contact Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="city"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-slate-700 font-bold flex items-center gap-2">
                  <MapPin size={16} className="text-red-500" /> City
                </FormLabel>
                <FormControl>
                  <Select 
                    onValueChange={(val) => {
                      field.onChange(val);
                      form.setValue("hospitalName", "");
                      setIsOtherHospital(false);
                    }} 
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger className="h-12 bg-slate-50 border-slate-200 focus:ring-red-500 rounded-xl">
                        <SelectValue placeholder="Select city" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="rounded-xl max-h-[300px]">
                      {INDIAN_CITIES_LIST.map((city) => (
                        <SelectItem key={city} value={city} className="font-medium">
                          {city}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="contactNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-slate-700 font-bold flex items-center gap-2">
                  <Phone size={16} className="text-red-500" /> Contact Number
                </FormLabel>
                <FormControl>
                  <div className="flex gap-2">
                    {/* Country code selector */}
                    <select
                      {...form.register("countryCode")}
                      className="h-12 px-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700 focus:border-red-400 focus:outline-none flex-shrink-0"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>{c.label}</option>
                      ))}
                    </select>
                    {/* Local number */}
                    <Input
                      placeholder="Phone number (digits only)"
                      {...field}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "");
                        if (val.length <= 15) field.onChange(val);
                      }}
                      className="h-12 bg-slate-50 border-slate-200 focus:bg-white focus:ring-red-500 rounded-xl flex-1"
                    />
                  </div>
                </FormControl>
                <p className="text-xs text-slate-400 mt-1">Enter digits only — country code is selected above.</p>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Priority Section */}
        <FormField
          control={form.control}
          name="priority"
          render={({ field }) => (
            <FormItem className="space-y-3">
              <FormLabel className="text-slate-700 font-bold flex items-center gap-2">
                <AlertTriangle size={16} className="text-red-500" /> Priority Level
              </FormLabel>
              <FormControl>
                <RadioGroup
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                >
                  <FormItem className="flex items-center space-x-3 space-y-0">
                    <FormControl>
                      <RadioGroupItem value="Emergency" className="sr-only" />
                    </FormControl>
                    <FormLabel className={cn(
                      "flex-1 flex items-center justify-between p-4 rounded-2xl border-2 cursor-pointer transition-all",
                      field.value === "Emergency" 
                        ? "bg-red-50 border-red-500 text-red-700 shadow-lg shadow-red-100" 
                        : "bg-white border-slate-100 text-slate-500 hover:border-red-200"
                    )}>
                      <div className="flex flex-col">
                        <span className="font-black text-sm uppercase tracking-wider">Emergency</span>
                        <span className="text-[10px] opacity-70">Immediate assistance needed</span>
                      </div>
                      <div className={cn(
                        "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all",
                        field.value === "Emergency" ? "bg-red-500 border-red-500" : "border-slate-300"
                      )}>
                        {field.value === "Emergency" && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                      </div>
                    </FormLabel>
                  </FormItem>
                  <FormItem className="flex items-center space-x-3 space-y-0">
                    <FormControl>
                      <RadioGroupItem value="Normal" className="sr-only" />
                    </FormControl>
                    <FormLabel className={cn(
                      "flex-1 flex items-center justify-between p-4 rounded-2xl border-2 cursor-pointer transition-all",
                      field.value === "Normal" 
                        ? "bg-slate-900 border-slate-900 text-white shadow-lg shadow-slate-200" 
                        : "bg-white border-slate-100 text-slate-500 hover:border-slate-200"
                    )}>
                      <div className="flex flex-col">
                        <span className="font-black text-sm uppercase tracking-wider">Normal</span>
                        <span className="text-[10px] opacity-70">Planned surgery/treatment</span>
                      </div>
                      <div className={cn(
                        "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all",
                        field.value === "Normal" ? "bg-white border-white" : "border-slate-300"
                      )}>
                        {field.value === "Normal" && <div className="w-1.5 h-1.5 bg-slate-900 rounded-full" />}
                      </div>
                    </FormLabel>
                  </FormItem>
                </RadioGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="pt-4">
          <Button 
            type="submit" 
            disabled={isSubmitting} 
            onClick={(e) => {
              console.log('🎯 Button onClick triggered!');
              handleDebugClick();
            }}
            className="w-full h-16 text-lg font-black uppercase tracking-widest rounded-2xl bg-gradient-to-r from-red-600 to-rose-500 hover:from-red-700 hover:to-rose-600 shadow-xl shadow-red-200 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Broadcasting...
              </>
            ) : (
              "Broadcast Request Now"
            )}
          </Button>
          <p className="text-center text-slate-400 text-[10px] mt-4 flex items-center justify-center gap-1 uppercase tracking-tighter">
            <Info size={10} /> By clicking, you agree to broadcast your details to our donor network.
          </p>
        </div>
      </form>
    </Form>
  )
}
