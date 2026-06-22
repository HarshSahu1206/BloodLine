"use client"

import { useState, useEffect } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import {
  CalendarIcon,
  Loader2,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  User,
  Stethoscope,
  MapPin,
  ShieldCheck,
  Heart,
  Droplet,
  Check,
  ChevronDown,
} from "lucide-react"
import { format } from "date-fns"
import { motion, AnimatePresence } from "framer-motion"

import { cn, isDonorEligibleByDate } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormDescription,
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
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { toast } from "@/components/ui/use-toast"
import { donorSchema, type DonorFormData } from "@/lib/schemas"
import { INDIAN_CITIES_LIST } from "@/lib/indian-cities"
import { useUserAuth } from "@/context/AuthContext"
import { showRoleChangeNotification } from "@/components/RoleChangeNotification"
import { supabase } from "@/lib/supabase"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const COUNTRY_CODES = [
  { code: "+91",  label: "🇮🇳 +91 India"       },
  { code: "+1",   label: "🇺🇸 +1 US/Canada"    },
  { code: "+44",  label: "🇬🇧 +44 UK"          },
  { code: "+61",  label: "🇦🇺 +61 Australia"   },
  { code: "+971", label: "🇦🇪 +971 UAE"        },
  { code: "+65",  label: "🇸🇬 +65 Singapore"  },
  { code: "+60",  label: "🇲🇾 +60 Malaysia"   },
  { code: "+966", label: "🇸🇦 +966 Saudi"      },
  { code: "+49",  label: "🇩🇪 +49 Germany"    },
  { code: "+33",  label: "🇫🇷 +33 France"     },
];

const steps = [
  { id: 1, name: "Personal Info", icon: User },
  { id: 2, name: "Physical Details", icon: Stethoscope },
  { id: 3, name: "Contact Info", icon: MapPin },
  { id: 4, name: "Confirmation", icon: ShieldCheck },
]

export function DonorRegistrationForm() {
  const { user, updateRole } = useUserAuth()
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [step, setStep] = useState(1)
  const [isSuccess, setIsSuccess] = useState(false)

  const form = useForm<DonorFormData>({
    resolver: zodResolver(donorSchema) as any,
    defaultValues: {
      fullName: "",
      age: 18,
      height: 170,
      weight: 65,
      gender: "Male",
      bloodGroup: "A+",
      countryCode: "+91",
      phone: "",
      city: "",
      isActiveDonor: false,
      lastDonationDate: "",
      isEligible: false,
      latitude: undefined,
      longitude: undefined,
    },
    mode: "onBlur",
  })

  const isActiveDonor = form.watch("isActiveDonor") ?? false;

  // Request location on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          form.setValue('latitude', position.coords.latitude)
          form.setValue('longitude', position.coords.longitude)
        },
        () => {}
      )
    }
  }, [form])

  // Sanitization functions
  const sanitizeName = (value: string) => {
    return value.replace(/[^a-zA-Z\s]/g, '')
  }

  const sanitizeDigits = (value: string, maxLength?: number) => {
    let filtered = value.replace(/\D/g, '')
    if (maxLength) {
      filtered = filtered.slice(0, maxLength)
    }
    return filtered
  }

  const sanitizeWeight = (value: string) => {
    const filtered = value.replace(/[^\d.]/g, '')
    const parts = filtered.split('.')
    if (parts.length > 2) {
      return parts[0] + '.' + parts.slice(1).join('')
    }
    return filtered
  }

  async function onSubmit(data: DonorFormData) {
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to register as a donor.",
        variant: "destructive",
      })
      return
    }
    
    const isEligibleByDate = isDonorEligibleByDate(data.lastDonationDate, data.gender)
    if (!isEligibleByDate && data.isEligible) {
      toast({
        title: "Eligibility Warning",
        description: `Based on your last donation date, you are not currently eligible. ${data.gender === 'Female' ? '4' : '3'} months must pass.`,
        variant: "destructive",
      })
    }

    const finalEligibility = data.isEligible && isEligibleByDate

    setIsSubmitting(true)
    try {
      // Sanitize inputs
      const sanitize = (str: string) => str.trim().replace(/[<> &"']/g, '')
      const sanitizedFullName = sanitize(data.fullName)
      const sanitizedCity = sanitize(data.city)
      // Store full international phone number
      const sanitizedPhone = (data.countryCode || "+91") + data.phone.replace(/\D/g, '')

      console.log("User:", user)
      
      // Update users table first
      const { error: userError } = await supabase
        .from('users')
        .upsert({ 
          id: user.id, 
          role: 'donor',
          email: user.email,
          display_name: user.user_metadata?.full_name || sanitizedFullName,
          photo_url: user.user_metadata?.avatar_url || null
        })

      if (userError) {
        console.error("User table error:", userError)
        throw new Error(`Failed to update profile: ${userError.message}`)
      }

      const donorData = {
        id: user.id,
        full_name: sanitizedFullName,
        age: Math.max(18, Math.min(65, data.age)),
        weight: Math.max(45, Math.min(300, data.weight)),
        gender: data.gender,
        blood_group: data.bloodGroup,
        phone: sanitizedPhone,
        city: sanitizedCity,
        last_donation_date: data.lastDonationDate && data.lastDonationDate !== "" ? data.lastDonationDate : null,
        is_eligible: finalEligibility,
        latitude: data.latitude !== undefined ? data.latitude : null,
        longitude: data.longitude !== undefined ? data.longitude : null,
        email: user.email,
        updated_at: new Date().toISOString(),
        final_status: 'Pending',
      }
      
      console.log("Donor data:", donorData)

      const { error: donorError } = await supabase
        .from('donors')
        .upsert(donorData)

      if (donorError) {
        console.error("Donor table error:", donorError)
        throw new Error(`Failed to save donor data: ${donorError.message}`)
      }

      // Log activity
      if (user) {
        await supabase
          .from("activity_log")
          .insert({
            user_id: user.id,
            activity_type: "donation",
            description: `Registered as a blood donor (${data.bloodGroup}) in ${data.city}`,
          })
      }

      await updateRole('donor')
      showRoleChangeNotification('donor')
      setIsSuccess(true)
      
    } catch (error: any) {
      toast({
        title: "Registration Failed",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleNextStep = async () => {
    let fieldsToCheck: (keyof DonorFormData)[] = []
    if (step === 1) {
      fieldsToCheck = ['fullName', 'age', 'gender', 'bloodGroup']
    } else if (step === 2) {
      fieldsToCheck = ['height', 'weight']
    } else if (step === 3) {
      fieldsToCheck = ['phone', 'city']
      // If active donor is checked, also validate lastDonationDate
      if (form.getValues('isActiveDonor')) {
        fieldsToCheck.push('lastDonationDate' as keyof DonorFormData)
      }
    }

    const isStepValid = await form.trigger(fieldsToCheck as any)
    if (isStepValid) {
      setStep(prev => prev + 1)
    }
  }

  if (isSuccess) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="max-w-2xl mx-auto"
      >
        <Card className="border-none shadow-2xl rounded-3xl overflow-hidden">
          <CardContent className="p-12 text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
              className="w-24 h-24 mx-auto mb-8 rounded-full bg-gradient-to-br from-green-100 to-emerald-100 flex items-center justify-center"
            >
              <CheckCircle2 className="w-12 h-12 text-green-600" />
            </motion.div>
            <motion.h2
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="text-3xl font-bold text-slate-900 mb-4"
            >
              Welcome, Donor!
            </motion.h2>
            <motion.p
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="text-lg text-slate-600 mb-8"
            >
              Thank you for registering as a blood donor. Your act of kindness can save lives!
            </motion.p>
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.5 }}
            >
              <Button
                onClick={() => router.push("/dashboard")}
                className="h-14 px-8 text-lg rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 shadow-xl shadow-red-200"
              >
                Go to Dashboard
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </motion.div>
          </CardContent>
        </Card>
      </motion.div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Step Indicator */}
      <div className="flex items-center justify-between">
        {steps.map((s, index) => (
          <div key={s.id} className="flex items-center">
            <div className="flex flex-col items-center">
              <motion.div
                animate={{
                  backgroundColor: s.id < step ? "rgb(16, 185, 129)" : s.id === step ? "rgb(220, 38, 38)" : "rgb(226, 232, 240)",
                  color: s.id <= step ? "white" : "rgb(148, 163, 184)",
                  scale: s.id === step ? 1.1 : 1,
                }}
                transition={{ duration: 0.3 }}
                className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg shadow-md"
              >
                {s.id < step ? <Check className="w-6 h-6" /> : s.id}
              </motion.div>
              <p className={cn(
                "mt-2 text-xs font-medium text-center hidden sm:block",
                s.id <= step ? "text-slate-900" : "text-slate-400"
              )}>
                {s.name}
              </p>
            </div>
            {index < steps.length - 1 && (
              <div className="flex-1 mx-4">
                <div className="h-1 bg-slate-200 rounded-full overflow-hidden">
                  <motion.div
                    animate={{ width: s.id < step ? "100%" : "0%" }}
                    transition={{ duration: 0.3 }}
                    className="h-full bg-gradient-to-r from-green-500 to-emerald-500"
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Progress Bar */}
      <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden shadow-inner">
        <motion.div
          animate={{ width: `${(step / steps.length) * 100}%` }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="h-full bg-gradient-to-r from-red-500 via-rose-500 to-pink-500"
        />
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <Card className="border-none shadow-xl rounded-3xl overflow-hidden">
            <CardHeader className="bg-gradient-to-br from-red-50 via-rose-50 to-pink-50 border-b border-red-100 pb-8 pt-10">
              <div className="flex items-center gap-4">
                <motion.div
                  key={step}
                  initial={{ scale: 0.8, rotate: -5 }}
                  animate={{ scale: 1, rotate: 0 }}
                  className="p-4 bg-white rounded-2xl shadow-lg"
                >
                  {(() => {
                    const Icon = steps[step - 1].icon
                    return <Icon className="h-8 w-8 text-red-600" />
                  })()}
                </motion.div>
                <div>
                  <CardTitle className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">
                    {steps[step - 1].name}
                  </CardTitle>
                  <p className="text-slate-600 mt-2">
                    {step === 1 && "Let's start with your basic personal details."}
                    {step === 2 && "Quick check of your physical measurements."}
                    {step === 3 && "How can we contact you in case of an emergency?"}
                    {step === 4 && "Almost there! Just a quick confirmation."}
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-8 pt-10">
              <AnimatePresence mode="wait">
                <motion.div
                  key={step}
                  initial={{ opacity: 0, x: 50 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -50 }}
                  transition={{ duration: 0.3 }}
                >
                  {step === 1 && (
                    <div className="space-y-6">
                      <FormField
                        control={form.control}
                        name="fullName"
                        render={({ field, fieldState }) => (
                          <FormItem>
                            <FormLabel className="text-sm font-semibold text-slate-700">Full Name</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                <Input
                                  placeholder="John Doe"
                                  className={cn(
                                    "pl-12 h-14 text-base rounded-2xl border-2 transition-all duration-300 focus:ring-4 focus:ring-red-100",
                                    fieldState.error ? "border-red-500" : "border-slate-200 hover:border-slate-300 focus:border-red-500"
                                  )}
                                  {...field}
                                  onChange={(e) => field.onChange(sanitizeName(e.target.value))}
                                  onBlur={(e) => field.onChange(e.target.value.trim())}
                                />
                              </div>
                            </FormControl>
                            {fieldState.error && (
                              <p className="text-red-500 text-sm font-medium mt-2 flex items-center gap-1">
                                <span className="w-1 h-1 bg-red-500 rounded-full" />
                                {fieldState.error.message}
                              </p>
                            )}
                          </FormItem>
                        )}
                      />
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormField
                          control={form.control}
                          name="age"
                          render={({ field, fieldState }) => (
                            <FormItem>
                              <FormLabel className="text-sm font-semibold text-slate-700">Age</FormLabel>
                              <FormControl>
                                <Input
                                  type="text"
                                  placeholder="25"
                                  className={cn(
                                    "h-14 text-base rounded-2xl border-2 transition-all duration-300 focus:ring-4 focus:ring-red-100",
                                    fieldState.error ? "border-red-500" : "border-slate-200 hover:border-slate-300 focus:border-red-500"
                                  )}
                                  value={field.value}
                                  onChange={(e) => field.onChange(sanitizeDigits(e.target.value, 2))}
                                />
                              </FormControl>
                              {fieldState.error && (
                                <p className="text-red-500 text-sm font-medium mt-2 flex items-center gap-1">
                                  <span className="w-1 h-1 bg-red-500 rounded-full" />
                                  {fieldState.error.message}
                                </p>
                              )}
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={form.control}
                          name="gender"
                          render={({ field, fieldState }) => (
                            <FormItem>
                              <FormLabel className="text-sm font-semibold text-slate-700">Gender</FormLabel>
                              <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                  <SelectTrigger className={cn(
                                    "h-14 text-base rounded-2xl border-2 transition-all duration-300 focus:ring-4 focus:ring-red-100",
                                    fieldState.error ? "border-red-500" : "border-slate-200 hover:border-slate-300 focus:border-red-500"
                                  )}>
                                    <SelectValue placeholder="Select gender" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent className="rounded-2xl p-2">
                                  <SelectItem value="Male" className="rounded-xl hover:bg-slate-100">Male</SelectItem>
                                  <SelectItem value="Female" className="rounded-xl hover:bg-slate-100">Female</SelectItem>
                                  <SelectItem value="Other" className="rounded-xl hover:bg-slate-100">Other</SelectItem>
                                </SelectContent>
                              </Select>
                              {fieldState.error && (
                                <p className="text-red-500 text-sm font-medium mt-2 flex items-center gap-1">
                                  <span className="w-1 h-1 bg-red-500 rounded-full" />
                                  {fieldState.error.message}
                                </p>
                              )}
                            </FormItem>
                          )}
                        />
                      </div>

                      <FormField
                        control={form.control}
                        name="bloodGroup"
                        render={({ field, fieldState }) => (
                          <FormItem>
                            <FormLabel className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                              <Droplet className="w-4 h-4 text-red-500" />
                              Blood Group
                            </FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger className={cn(
                                  "h-14 text-base rounded-2xl border-2 transition-all duration-300 focus:ring-4 focus:ring-red-100",
                                  fieldState.error ? "border-red-500" : "border-slate-200 hover:border-slate-300 focus:border-red-500"
                                )}>
                                  <SelectValue placeholder="Select blood group" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="rounded-2xl p-2">
                                {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                                  <SelectItem key={bg} value={bg} className="rounded-xl hover:bg-slate-100 font-medium">
                                    {bg}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {fieldState.error && (
                              <p className="text-red-500 text-sm font-medium mt-2 flex items-center gap-1">
                                <span className="w-1 h-1 bg-red-500 rounded-full" />
                                {fieldState.error.message}
                              </p>
                            )}
                          </FormItem>
                        )}
                      />
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormField
                          control={form.control}
                          name="height"
                          render={({ field, fieldState }) => (
                            <FormItem>
                              <FormLabel className="text-sm font-semibold text-slate-700">Height (cm)</FormLabel>
                              <FormControl>
                                <Input
                                  type="text"
                                  placeholder="170"
                                  className={cn(
                                    "h-14 text-base rounded-2xl border-2 transition-all duration-300 focus:ring-4 focus:ring-red-100",
                                    fieldState.error ? "border-red-500" : "border-slate-200 hover:border-slate-300 focus:border-red-500"
                                  )}
                                  value={field.value}
                                  onChange={(e) => field.onChange(sanitizeDigits(e.target.value, 3))}
                                />
                              </FormControl>
                              {fieldState.error && (
                                <p className="text-red-500 text-sm font-medium mt-2 flex items-center gap-1">
                                  <span className="w-1 h-1 bg-red-500 rounded-full" />
                                  {fieldState.error.message}
                                </p>
                              )}
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={form.control}
                          name="weight"
                          render={({ field, fieldState }) => (
                            <FormItem>
                              <FormLabel className="text-sm font-semibold text-slate-700">Weight (kg)</FormLabel>
                              <FormControl>
                                <Input
                                  type="text"
                                  placeholder="65"
                                  className={cn(
                                    "h-14 text-base rounded-2xl border-2 transition-all duration-300 focus:ring-4 focus:ring-red-100",
                                    fieldState.error ? "border-red-500" : "border-slate-200 hover:border-slate-300 focus:border-red-500"
                                  )}
                                  value={field.value}
                                  onChange={(e) => field.onChange(sanitizeWeight(e.target.value))}
                                />
                              </FormControl>
                              <FormDescription className="mt-2 text-slate-500">Minimum weight for donation is 45kg.</FormDescription>
                              {fieldState.error && (
                                <p className="text-red-500 text-sm font-medium mt-2 flex items-center gap-1">
                                  <span className="w-1 h-1 bg-red-500 rounded-full" />
                                  {fieldState.error.message}
                                </p>
                              )}
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="space-y-6">
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field, fieldState }) => (
                          <FormItem>
                            <FormLabel className="text-sm font-semibold text-slate-700">Phone Number</FormLabel>
                            <FormControl>
                              <div className="flex gap-2">
                                {/* Country code selector */}
                                <select
                                  {...form.register("countryCode")}
                                  className="h-14 px-2 rounded-2xl border-2 border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700 hover:border-slate-300 focus:border-red-500 focus:outline-none focus:ring-4 focus:ring-red-100 flex-shrink-0"
                                >
                                  {COUNTRY_CODES.map((c) => (
                                    <option key={c.code} value={c.code}>{c.label}</option>
                                  ))}
                                </select>
                                {/* Local number */}
                                <Input
                                  placeholder="Phone number"
                                  className={cn(
                                    "h-14 text-base rounded-2xl border-2 transition-all duration-300 focus:ring-4 focus:ring-red-100 flex-1",
                                    fieldState.error ? "border-red-500" : "border-slate-200 hover:border-slate-300 focus:border-red-500"
                                  )}
                                  {...field}
                                  onChange={(e) => field.onChange(sanitizeDigits(e.target.value, 15))}
                                />
                              </div>
                            </FormControl>
                            <p className="text-xs text-slate-400 mt-1">Digits only — country code selected above.</p>
                            {fieldState.error && (
                              <p className="text-red-500 text-sm font-medium mt-1 flex items-center gap-1">
                                <span className="w-1 h-1 bg-red-500 rounded-full" />
                                {fieldState.error.message}
                              </p>
                            )}
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="city"
                        render={({ field, fieldState }) => (
                          <FormItem>
                            <FormLabel className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                              <MapPin className="w-4 h-4 text-red-500" />
                              City
                            </FormLabel>
                            <Select onValueChange={field.onChange} value={field.value}>
                              <FormControl>
                                <SelectTrigger className={cn(
                                  "h-14 text-base rounded-2xl border-2 transition-all duration-300 focus:ring-4 focus:ring-red-100",
                                  fieldState.error ? "border-red-500" : "border-slate-200 hover:border-slate-300 focus:border-red-500"
                                )}>
                                  <SelectValue placeholder="Select city" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="rounded-2xl max-h-[300px] p-2">
                                {INDIAN_CITIES_LIST.map((city) => (
                                  <SelectItem key={city} value={city} className="rounded-xl hover:bg-slate-100">
                                    {city}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {fieldState.error && (
                              <p className="text-red-500 text-sm font-medium mt-2 flex items-center gap-1">
                                <span className="w-1 h-1 bg-red-500 rounded-full" />
                                {fieldState.error.message}
                              </p>
                            )}
                          </FormItem>
                        )}
                      />

                      {/* Active Donor Checkbox */}
                      <div
                        className={cn(
                          "flex items-center gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200",
                          isActiveDonor
                            ? "border-red-400 bg-red-50"
                            : "border-slate-200 bg-slate-50 hover:border-slate-300"
                        )}
                        onClick={() => form.setValue("isActiveDonor", !isActiveDonor)}
                      >
                        <Checkbox
                          checked={isActiveDonor}
                          onCheckedChange={(checked) => form.setValue("isActiveDonor", !!checked)}
                          id="isActiveDonor"
                          className="w-5 h-5"
                          onClick={(e) => e.stopPropagation()}
                        />
                        <label
                          htmlFor="isActiveDonor"
                          className="text-sm font-semibold text-slate-700 cursor-pointer select-none"
                          onClick={(e) => e.stopPropagation()}
                        >
                          I am an active donor / I have donated before
                        </label>
                      </div>

                      <FormField
                        control={form.control}
                        name="lastDonationDate"
                        render={({ field, fieldState }) => (
                          <FormItem className="flex flex-col">
                            <FormLabel className="text-sm font-semibold text-slate-700">
                              Last Donation Date{" "}
                              {isActiveDonor ? (
                                <span className="text-red-500">*</span>
                              ) : (
                                <span className="text-slate-400 font-normal text-xs">(Optional)</span>
                              )}
                            </FormLabel>
                            <FormControl>
                              <input
                                type="date"
                                {...field}
                                max={new Date().toISOString().split("T")[0]}
                                className="w-full h-14 px-4 text-base rounded-2xl border-2 transition-all duration-300 focus:ring-4 focus:ring-red-100 text-slate-700 focus:outline-none border-slate-200 hover:border-slate-300 focus:border-red-500"
                              />
                            </FormControl>
                            {!isActiveDonor && (
                              <FormDescription className="mt-2 text-slate-500">
                                Leave blank if you have never donated before.
                              </FormDescription>
                            )}
                            {fieldState.error && (
                              <p className="text-red-500 text-sm font-medium mt-2 flex items-center gap-1">
                                <span className="w-1 h-1 bg-red-500 rounded-full" />
                                {fieldState.error.message}
                              </p>
                            )}
                          </FormItem>
                        )}
                      />
                    </div>
                  )}

                  {step === 4 && (
                    <div className="space-y-8">
                      <div className="bg-gradient-to-br from-slate-50 to-blue-50 rounded-2xl p-6 border border-slate-200">
                        <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                          <CheckCircle2 className="w-5 h-5 text-blue-500" />
                          Review Your Information
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                          <div className="bg-white p-4 rounded-xl shadow-sm">
                            <p className="text-slate-500 mb-1">Full Name</p>
                            <p className="font-semibold text-slate-900">{form.watch("fullName")}</p>
                          </div>
                          <div className="bg-white p-4 rounded-xl shadow-sm">
                            <p className="text-slate-500 mb-1">Age / Gender</p>
                            <p className="font-semibold text-slate-900">{form.watch("age")} years • {form.watch("gender")}</p>
                          </div>
                          <div className="bg-white p-4 rounded-xl shadow-sm">
                            <p className="text-slate-500 mb-1">Blood Group</p>
                            <p className="font-semibold text-red-600">{form.watch("bloodGroup")}</p>
                          </div>
                          <div className="bg-white p-4 rounded-xl shadow-sm">
                            <p className="text-slate-500 mb-1">Phone</p>
                            <p className="font-semibold text-slate-900">{form.watch("countryCode")} {form.watch("phone")}</p>
                          </div>
                          <div className="bg-white p-4 rounded-xl shadow-sm">
                            <p className="text-slate-500 mb-1">City</p>
                            <p className="font-semibold text-slate-900">{form.watch("city")}</p>
                          </div>
                          <div className="bg-white p-4 rounded-xl shadow-sm">
                            <p className="text-slate-500 mb-1">Height / Weight</p>
                            <p className="font-semibold text-slate-900">{form.watch("height")} cm • {form.watch("weight")} kg</p>
                          </div>
                        </div>
                      </div>

                      <FormField
                        control={form.control}
                        name="isEligible"
                        render={({ field, fieldState }) => (
                          <FormItem className="flex flex-row items-start space-x-4 p-6 rounded-2xl border-2 transition-all duration-300 bg-slate-50 hover:bg-slate-100 border-slate-200">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                className="w-6 h-6 mt-1"
                              />
                            </FormControl>
                            <div className="space-y-2 flex-1">
                              <FormLabel className="text-base font-bold text-slate-900">
                                I confirm that I am eligible to donate blood.
                              </FormLabel>
                              <FormDescription className="text-sm text-slate-600">
                                I do not have any infectious diseases and meet all health requirements.
                              </FormDescription>
                              {fieldState.error && (
                                <p className="text-red-500 text-sm font-medium flex items-center gap-1">
                                  <span className="w-1 h-1 bg-red-500 rounded-full" />
                                  {fieldState.error.message}
                                </p>
                              )}
                            </div>
                          </FormItem>
                        )}
                      />
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between gap-4">
            {step > 1 ? (
              <Button
                type="button"
                onClick={() => setStep(prev => prev - 1)}
                variant="outline"
                className="h-14 px-8 text-base rounded-2xl border-2 hover:bg-slate-100"
              >
                <ArrowLeft className="mr-2 h-5 w-5" />
                Back
              </Button>
            ) : (
              <div className="flex-1 md:flex-none" />
            )}
            {step < steps.length ? (
              <Button
                type="button"
                onClick={handleNextStep}
                className="h-14 px-8 text-base rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 shadow-xl shadow-red-200"
              >
                Next Step
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            ) : (
              <Button
                type="submit"
                className="h-14 px-8 text-base rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 shadow-xl shadow-red-200"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Registering...
                  </>
                ) : (
                  <>
                    <Heart className="mr-2 h-5 w-5" />
                    Complete Registration
                  </>
                )}
              </Button>
            )}
          </div>
        </form>
      </Form>
    </div>
  )
}
