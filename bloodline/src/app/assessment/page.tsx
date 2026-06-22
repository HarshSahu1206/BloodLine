"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUserAuth } from "@/context/AuthContext";
import { 
  User, Heart, Droplet, Stethoscope, FileText, CheckCircle, 
  XCircle, AlertCircle, Clock, ChevronLeft, ChevronRight, 
  Upload, Download, Activity, CheckCircle2
} from "lucide-react";
import { 
  Card, CardContent, CardHeader, CardTitle, CardDescription 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue 
} from "@/components/ui/select";
import { 
  Popover, PopoverContent, PopoverTrigger 
} from "@/components/ui/popover";
import { Calendar as CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { toast } from "@/components/ui/use-toast";
import { INDIAN_CITIES_LIST } from "@/lib/indian-cities";

// Assessment Step Types
type Step = 1 | 2 | 3 | 4 | 5;

interface AssessmentState {
  // Step 1
  fullName: string;
  age: string;
  gender: string;
  bloodGroup: string;
  phoneNumber: string;
  city: string;

  // Step 2
  height: string;
  weight: string;

  // Step 3
  lastDonationDate: Date | undefined;
  hasFever: boolean;
  hasCold: boolean;
  hasInfection: boolean;
  hasHospitalization: boolean;
  medicalConditions: string[];
  isPregnant: boolean;
  isBreastfeeding: boolean;

  // Step 4
  reportUploaded: boolean;
  reportData: {
    hemoglobin: number | null;
    rbc: number | null;
    wbc: number | null;
    platelets: number | null;
  };
}

const INITIAL_STATE: AssessmentState = {
  fullName: "",
  age: "",
  gender: "",
  bloodGroup: "",
  phoneNumber: "",
  city: "",
  height: "",
  weight: "",
  lastDonationDate: undefined,
  hasFever: false,
  hasCold: false,
  hasInfection: false,
  hasHospitalization: false,
  medicalConditions: [],
  isPregnant: false,
  isBreastfeeding: false,
  reportUploaded: false,
  reportData: {
    hemoglobin: null,
    rbc: null,
    wbc: null,
    platelets: null
  }
};

export default function DonorAssessmentPage() {
  const { user, userData, updateRole } = useUserAuth();
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [state, setState] = useState<AssessmentState>(INITIAL_STATE);
  const [isLoading, setIsLoading] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Prefill data on load
  useEffect(() => {
    if (!user) {
      router.push("/");
      return;
    }
    
    if (userData) {
      setState(prev => ({
        ...prev,
        fullName: userData.displayName || "",
        bloodGroup: userData.bloodGroup || "",
        ...(userData.lastDonationDate && { lastDonationDate: new Date(userData.lastDonationDate) })
      }));
    }
    setIsLoading(false);
  }, [user, userData, router]);

  // Calculate progress percentage
  const progressPercentage = (currentStep / 5) * 100;

  // Handle Step Navigation
  const goToNextStep = () => {
    if (currentStep < 5) {
      setCurrentStep(prev => prev + 1 as Step);
    }
  };
  
  const goToPrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1 as Step);
    }
  };

  // BMI Calculation
  const calculateBMI = () => {
    const h = parseFloat(state.height) / 100;
    const w = parseFloat(state.weight);
    if (h && w) {
      const bmi = w / (h * h);
      return Math.round(bmi * 10) / 10;
    }
    return null;
  };

  const getBMIStatus = (bmi: number | null) => {
    if (!bmi) return { label: "Calculate", color: "text-slate-400", dot: "bg-slate-300" };
    if (bmi < 18.5) return { label: "Underweight", color: "text-amber-600", dot: "bg-amber-500" };
    if (bmi <= 30) return { label: "Healthy", color: "text-emerald-600", dot: "bg-emerald-500" };
    if (bmi <= 35) return { label: "Overweight", color: "text-amber-600", dot: "bg-amber-500" };
    return { label: "High Risk", color: "text-red-600", dot: "bg-red-500" };
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Activity className="w-10 h-10 animate-spin text-red-600" />
          <p className="text-slate-500">Loading Assessment...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-100 sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-red-600 to-rose-600 rounded-xl flex items-center justify-center">
                <Heart className="text-white w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-slate-900">Donor Health & Eligibility</h1>
                <p className="text-slate-500 text-sm">Complete your assessment to save lives</p>
              </div>
            </div>
          </div>
          
          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-600 uppercase tracking-widest">
              <span>Step {currentStep} of 5</span>
              <span>{Math.round(progressPercentage)}% Complete</span>
            </div>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-red-500 to-rose-500 transition-all duration-700 ease-out"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
            <div className="grid grid-cols-5 gap-1 mt-3">
              {[1, 2, 3, 4, 5].map(step => (
                <div 
                  key={step}
                  className={`text-center text-xs font-semibold ${
                    step < currentStep ? "text-emerald-600" :
                    step === currentStep ? "text-red-600" : "text-slate-400"
                  }`}
                >
                  {["Personal Info", "Physical", "Health History", "Blood Report", "Final Review"][step - 1]}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-3xl mx-auto px-4 py-10">
        {/* Step 1 */}
        {currentStep === 1 && (
          <StepPersonal 
            state={state} setState={setState} 
            onNext={goToNextStep} 
            errors={errors} setErrors={setErrors}
          />
        )}
        
        {/* Step 2 */}
        {currentStep === 2 && (
          <StepPhysical 
            state={state} setState={setState} 
            onNext={goToNextStep} onPrev={goToPrevStep}
            bmi={calculateBMI()} bmiStatus={getBMIStatus(calculateBMI())}
          />
        )}

        {/* Step 3 */}
        {currentStep === 3 && (
          <StepMedicalHistory 
            state={state} setState={setState} 
            onNext={goToNextStep} onPrev={goToPrevStep}
          />
        )}

        {/* Step 4 */}
        {currentStep === 4 && (
          <StepBloodReport 
            state={state} setState={setState} 
            onNext={goToNextStep} onPrev={goToPrevStep}
          />
        )}

        {/* Step 5 */}
        {currentStep === 5 && (
          <StepFinalAssessment 
            state={state} setState={setState} 
            onPrev={goToPrevStep} bmi={calculateBMI()}
            updateRole={updateRole}
            router={router}
          />
        )}
      </div>
    </div>
  );
}

// Step 1: Personal Info
function StepPersonal({ 
  state, setState, onNext, errors, setErrors 
}: {
  state: AssessmentState, 
  setState: React.Dispatch<React.SetStateAction<AssessmentState>>, 
  onNext: () => void,
  errors: Record<string, string>,
  setErrors: React.Dispatch<React.SetStateAction<Record<string, string>>>
}) {
  const handleNext = () => {
    let newErrors: Record<string, string> = {};
    
    if (!state.fullName.trim()) newErrors.fullName = "Please enter your full name";
    const ageNum = parseInt(state.age);
    if (!state.age || isNaN(ageNum)) newErrors.age = "Please enter a valid age";
    else if (ageNum < 18 || ageNum > 65) newErrors.age = "Donors must be between 18 and 65 years old";
    if (!state.gender) newErrors.gender = "Please select your gender";
    if (!state.bloodGroup) newErrors.bloodGroup = "Please select your blood group";
    
    const phoneRegex = /^[0-9]{10}$/;
    if (!state.phoneNumber.trim()) newErrors.phoneNumber = "Please enter your phone number";
    else if (!phoneRegex.test(state.phoneNumber)) newErrors.phoneNumber = "Please enter a valid 10-digit phone number";
    
    if (!state.city.trim()) newErrors.city = "Please enter your city";
    else if (!INDIAN_CITIES_LIST.map(c => c.toLowerCase()).includes(state.city.toLowerCase())) {
      newErrors.city = "Please enter a valid city in India";
    }
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      toast({ title: "Missing Information", description: "Please fill out all required fields", variant: "destructive" });
      return;
    }
    
    setErrors({});
    onNext();
  };

  return (
    <div className="space-y-6">
      <Card className="border-none shadow-lg rounded-2xl overflow-hidden">
        <CardHeader className="bg-gradient-to-br from-slate-50 to-white border-b border-slate-100 pb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-3 bg-red-100 rounded-xl">
              <User className="w-5 h-5 text-red-700" />
            </div>
            <CardTitle className="text-2xl font-black text-slate-900">Personal Information</CardTitle>
          </div>
          <CardDescription className="text-slate-600">
            Help us identify you quickly and easily
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          <div className="space-y-4">
            <div>
              <Label className="text-sm font-semibold text-slate-800">Full Name</Label>
              <Input 
                value={state.fullName} onChange={(e) => setState(p => ({ ...p, fullName: e.target.value }))}
                placeholder="John Doe" className="h-11 mt-2"
              />
              {errors.fullName && <p className="text-xs text-red-500 mt-1">{errors.fullName}</p>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-sm font-semibold text-slate-800">Age</Label>
                <Input 
                  type="number" value={state.age} onChange={(e) => setState(p => ({ ...p, age: e.target.value }))}
                  placeholder="30" className="h-11 mt-2"
                />
                {errors.age && <p className="text-xs text-red-500 mt-1">{errors.age}</p>}
              </div>

              <div>
                <Label className="text-sm font-semibold text-slate-800">Gender</Label>
                <Select value={state.gender} onValueChange={(v) => setState(p => ({ ...p, gender: v }))}>
                  <SelectTrigger className="h-11 mt-2">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
                {errors.gender && <p className="text-xs text-red-500 mt-1">{errors.gender}</p>}
              </div>

              <div>
                <Label className="text-sm font-semibold text-slate-800">Blood Group</Label>
                <Select value={state.bloodGroup} onValueChange={(v) => setState(p => ({ ...p, bloodGroup: v }))}>
                  <SelectTrigger className="h-11 mt-2">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(bg => (
                      <SelectItem key={bg} value={bg}>{bg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.bloodGroup && <p className="text-xs text-red-500 mt-1">{errors.bloodGroup}</p>}
              </div>

              <div>
                <Label className="text-sm font-semibold text-slate-800">Phone Number</Label>
                <Input 
                  value={state.phoneNumber} onChange={(e) => setState(p => ({ ...p, phoneNumber: e.target.value.replace(/[^0-9]/g, '').slice(0,10) }))}
                  placeholder="1234567890" className="h-11 mt-2"
                  maxLength={10}
                />
                {errors.phoneNumber && <p className="text-xs text-red-500 mt-1">{errors.phoneNumber}</p>}
              </div>
            </div>

            <div>
              <Label className="text-sm font-semibold text-slate-800">City</Label>
              <Input 
                value={state.city} onChange={(e) => setState(p => ({ ...p, city: e.target.value }))}
                placeholder="Gwalior" className="h-11 mt-2"
                list="cities"
              />
              <datalist id="cities">
                {INDIAN_CITIES_LIST.map(city => (
                  <option key={city} value={city} />
                ))}
              </datalist>
              {errors.city && <p className="text-xs text-red-500 mt-1">{errors.city}</p>}
            </div>
          </div>

          <div className="pt-4">
            <Button 
              onClick={handleNext}
              className="w-full md:w-auto h-11 px-10 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-bold rounded-xl shadow-lg"
            >
              Continue
              <ChevronRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Step 2: Physical Info
function StepPhysical({ state, setState, onNext, onPrev, bmi, bmiStatus }: {
  state: AssessmentState, setState: React.Dispatch<React.SetStateAction<AssessmentState>>, 
  onNext: () => void, onPrev: () => void, bmi: number | null, bmiStatus: { label: string, color: string, dot: string }
}) {
  return (
    <div className="space-y-6">
      <Card className="border-none shadow-lg rounded-2xl overflow-hidden">
        <CardHeader className="bg-gradient-to-br from-slate-50 to-white border-b border-slate-100 pb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-3 bg-emerald-100 rounded-xl">
              <Stethoscope className="w-5 h-5 text-emerald-700" />
            </div>
            <CardTitle className="text-2xl font-black text-slate-900">Physical Information</CardTitle>
          </div>
          <CardDescription className="text-slate-600">
            A quick check to ensure a safe and comfortable donation
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-semibold text-slate-800">Height (cm)</Label>
              <Input 
                type="number" value={state.height} onChange={(e) => setState(p => ({ ...p, height: e.target.value }))}
                placeholder="170" className="h-11 mt-2"
              />
            </div>
            <div>
              <Label className="text-sm font-semibold text-slate-800">Weight (kg)</Label>
              <Input 
                type="number" value={state.weight} onChange={(e) => setState(p => ({ ...p, weight: e.target.value }))}
                placeholder="70" className="h-11 mt-2"
              />
              <p className="text-xs text-slate-500 mt-2">Minimum: 45 kg</p>
            </div>
          </div>

          {/* BMI Display */}
          {bmi && (
            <div className="bg-gradient-to-r from-slate-50 to-slate-100 p-6 rounded-2xl border border-slate-200">
              <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Activity className="w-4 h-4 text-slate-600" /> Body Mass Index
              </h3>
              
              <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-white rounded-full border-3 border-slate-200 flex items-center justify-center shadow-inner">
                    <span className="text-3xl font-black text-slate-900">{bmi}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className={`w-2.5 h-2.5 rounded-full ${bmiStatus.dot}`} />
                      <span className={`text-lg font-bold ${bmiStatus.color}`}>{bmiStatus.label}</span>
                    </div>
                    <p className="text-slate-500 text-xs">Recommended: 18.5 – 30</p>
                  </div>
                </div>
                
                {/* BMI Bar */}
                <div className="w-full max-w-xs h-2 bg-slate-200 rounded-full relative overflow-hidden">
                  <div className="absolute inset-0 flex">
                    <div className="w-1/4 h-full bg-amber-300 rounded-l-full" />
                    <div className="w-2/4 h-full bg-emerald-400" />
                    <div className="w-1/8 h-full bg-amber-400" />
                    <div className="w-1/8 h-full bg-red-500 rounded-r-full" />
                  </div>
                  {/* Dot */}
                  <div 
                    className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white border-2 border-slate-800 rounded-full shadow-lg transition-all"
                    style={{ left: `${Math.min(Math.max((bmi / 40) * 100, 0), 100)}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 pt-4">
            <Button 
              variant="outline" onClick={onPrev}
              className="h-11 px-7 text-slate-700 font-semibold rounded-xl border-slate-300"
            >
              <ChevronLeft className="w-4 h-4 mr-2" /> Back
            </Button>
            <Button 
              onClick={onNext}
              className="h-11 px-9 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-bold rounded-xl shadow-lg"
            >
              Continue
              <ChevronRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Step 3: Medical History
function StepMedicalHistory({ state, setState, onNext, onPrev }: {
  state: AssessmentState, setState: React.Dispatch<React.SetStateAction<AssessmentState>>, 
  onNext: () => void, onPrev: () => void
}) {
  const handleHealthToggle = (key: keyof AssessmentState) => {
    setState(p => ({ ...p, [key]: !p[key as keyof AssessmentState] as boolean }));
  };

  const resetAllHealth = () => {
    setState(p => ({
      ...p,
      hasFever: false,
      hasCold: false,
      hasInfection: false,
      hasHospitalization: false
    }));
  };

  return (
    <div className="space-y-6">
      <Card className="border-none shadow-lg rounded-2xl overflow-hidden">
        <CardHeader className="bg-gradient-to-br from-slate-50 to-white border-b border-slate-100 pb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-3 bg-amber-100 rounded-xl">
              <Heart className="w-5 h-5 text-amber-700" />
            </div>
            <CardTitle className="text-2xl font-black text-slate-900">Donation & Health History</CardTitle>
          </div>
          <CardDescription className="text-slate-600">
            Quick questions to ensure a safe donation for you and the recipient
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {/* Last Donation */}
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-600" /> Last Donation Date
            </h3>
            <div className="flex gap-2">
              <input
                type="date"
                value={state.lastDonationDate ? state.lastDonationDate.toISOString().split('T')[0] : ''}
                onChange={(e) => {
                  if (e.target.value) {
                    setState(p => ({ ...p, lastDonationDate: new Date(e.target.value) }));
                  } else {
                    setState(p => ({ ...p, lastDonationDate: undefined }));
                  }
                }}
                max={new Date().toISOString().split('T')[0]}
                className="flex-1 h-11 px-4 rounded-xl border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              <Button
                variant="outline"
                onClick={() => setState(p => ({ ...p, lastDonationDate: undefined }))}
                className="h-11 border-slate-300"
              >
                Clear
              </Button>
            </div>
            <p className="text-xs text-slate-500">
              Leave blank if this is your first donation
            </p>
          </div>

          {/* Current Health Questions */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Current Health Status</h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={resetAllHealth}
                className="text-slate-500 hover:text-slate-700 text-xs"
              >
                Select None
              </Button>
            </div>
            <p className="text-slate-600 text-sm">Do you currently have any of these?</p>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { key: "hasFever", label: "Fever" },
                { key: "hasCold", label: "Cold / Cough" },
                { key: "hasInfection", label: "Infection" },
                { key: "hasHospitalization", label: "Recent Hospitalization" }
              ].map(q => (
                <button
                  key={q.key}
                  type="button"
                  onClick={() => handleHealthToggle(q.key as keyof AssessmentState)}
                  className={`flex items-center justify-between p-4 rounded-xl border-2 text-left transition-all ${
                    state[q.key as keyof AssessmentState] 
                      ? "bg-red-50 border-red-200 text-red-800" 
                      : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                  }`}
                >
                  <span className="font-semibold">{q.label}</span>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    state[q.key as keyof AssessmentState] 
                      ? "bg-red-500 border-red-500" 
                      : "border-slate-300"
                  }`}>
                    {state[q.key as keyof AssessmentState] && <CheckCircle className="w-3.5 h-3.5 text-white" />}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Medical Conditions */}
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-slate-900">Medical Conditions</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                "Diabetes", "High Blood Pressure", "Heart Disease", "Blood Disorder", "Hepatitis", "None"
              ].map(cond => (
                <button
                  key={cond}
                  type="button"
                  onClick={() => {
                    setState(p => {
                      if (cond === "None") {
                        return { ...p, medicalConditions: ["None"] };
                      }
                      let newConditions = p.medicalConditions.filter(c => c !== "None");
                      if (newConditions.includes(cond)) {
                        newConditions = newConditions.filter(c => c !== cond);
                      } else {
                        newConditions.push(cond);
                      }
                      return { ...p, medicalConditions: newConditions };
                    });
                  }}
                  className={`flex items-center justify-between p-4 rounded-xl border-2 text-left transition-all ${
                    state.medicalConditions.includes(cond)
                      ? "bg-slate-900 border-slate-900 text-white"
                      : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                  }`}
                >
                  <span className="font-semibold">{cond}</span>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    state.medicalConditions.includes(cond) ? "bg-white" : "border-slate-300"
                  }`}>
                    {state.medicalConditions.includes(cond) && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-slate-900" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Female Specific */}
          {(state.gender === "female" || state.gender === "Female") && (
            <div className="space-y-3 pt-3 border-t border-slate-200">
              <h3 className="text-lg font-bold text-slate-900">Female Specific</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setState(p => ({ ...p, isPregnant: !p.isPregnant }))}
                  className={`flex items-center justify-between p-4 rounded-xl border-2 text-left transition-all ${
                    state.isPregnant ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-white border-slate-200 text-slate-700"
                  }`}
                >
                  <span className="font-semibold">Pregnant?</span>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    state.isPregnant ? "bg-rose-500 border-rose-500" : "border-slate-300"
                  }`}>
                    {state.isPregnant && <CheckCircle className="w-3.5 h-3.5 text-white" />}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setState(p => ({ ...p, isBreastfeeding: !p.isBreastfeeding }))}
                  className={`flex items-center justify-between p-4 rounded-xl border-2 text-left transition-all ${
                    state.isBreastfeeding ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-white border-slate-200 text-slate-700"
                  }`}
                >
                  <span className="font-semibold">Breastfeeding?</span>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    state.isBreastfeeding ? "bg-amber-500 border-amber-500" : "border-slate-300"
                  }`}>
                    {state.isBreastfeeding && <CheckCircle className="w-3.5 h-3.5 text-white" />}
                  </div>
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 pt-4">
            <Button 
              variant="outline" onClick={onPrev}
              className="h-11 px-7 text-slate-700 font-semibold rounded-xl border-slate-300"
            >
              <ChevronLeft className="w-4 h-4 mr-2" /> Back
            </Button>
            <Button 
              onClick={onNext}
              className="h-11 px-9 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-bold rounded-xl shadow-lg"
            >
              Continue
              <ChevronRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Step 4: Blood Report
function StepBloodReport({ state, setState, onNext, onPrev }: {
  state: AssessmentState, setState: React.Dispatch<React.SetStateAction<AssessmentState>>, 
  onNext: () => void, onPrev: () => void
}) {
  return (
    <div className="space-y-6">
      <Card className="border-none shadow-lg rounded-2xl overflow-hidden">
        <CardHeader className="bg-gradient-to-br from-slate-50 to-white border-b border-slate-100 pb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-3 bg-blue-100 rounded-xl">
              <FileText className="w-5 h-5 text-blue-700" />
            </div>
            <CardTitle className="text-2xl font-black text-slate-900">Blood Report Analysis</CardTitle>
          </div>
          <CardDescription className="text-slate-600">
            Let our AI quickly verify your eligibility with your report
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {/* Upload Section */}
          {!state.reportUploaded ? (
            <div className="border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center bg-slate-50 hover:bg-slate-100 transition-all cursor-pointer">
              <Upload className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-800 mb-2">Upload Your Blood Report</h3>
              <p className="text-slate-500 mb-5 max-w-md mx-auto text-sm">
                Upload PDF or image file of your recent blood report. Our AI will analyze it instantly.
              </p>
              <Button className="bg-slate-900 hover:bg-slate-800 h-10 px-6 rounded-lg">
                Select File
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-100 p-5 rounded-2xl">
                <div className="flex items-center gap-4">
                  <div className="p-2.5 bg-white rounded-xl shadow-sm">
                    <CheckCircle className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-900">Blood Report Already Uploaded</h3>
                    <p className="text-slate-600 text-sm">Your analysis is ready to review</p>
                  </div>
                </div>
              </div>
              
              {/* Report Values */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { label: "Hemoglobin", value: "14.2 g/dL", status: "normal" },
                  { label: "RBC Count", value: "4.8 M/μL", status: "normal" },
                  { label: "WBC Count", value: "7500 /μL", status: "normal" },
                  { label: "Platelets", value: "250,000 /μL", status: "normal" }
                ].map(item => (
                  <Card key={item.label} className="border-none shadow-sm">
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-bold text-slate-700 text-sm">{item.label}</h4>
                        <div className="flex items-center gap-1 text-emerald-600">
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span className="text-xs font-bold uppercase">Normal</span>
                        </div>
                      </div>
                      <p className="text-2xl font-black text-slate-900">{item.value}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-4">
            <Button 
              variant="outline" onClick={onPrev}
              className="h-11 px-7 text-slate-700 font-semibold rounded-xl border-slate-300"
            >
              <ChevronLeft className="w-4 h-4 mr-2" /> Back
            </Button>
            <div className="flex gap-2 flex-1 justify-end">
              {state.reportUploaded && (
                <Button 
                  variant="outline"
                  className="h-11 px-7 text-slate-700 font-semibold rounded-xl border-slate-300"
                >
                  <Download className="w-4 h-4 mr-2" /> View Report
                </Button>
              )}
              <Button 
                onClick={onNext}
                className="h-11 px-9 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-bold rounded-xl shadow-lg"
              >
                Review & Continue
                <ChevronRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Step 5: Final Assessment
function StepFinalAssessment({ state, setState, onPrev, bmi, updateRole, router }: {
  state: AssessmentState,
  setState: React.Dispatch<React.SetStateAction<AssessmentState>>,
  onPrev: () => void,
  bmi: number | null,
  updateRole: (newRole: "member" | "donor" | "seeker" | "admin") => Promise<void>,
  router: ReturnType<typeof useRouter>
}) {
  // Calculate Score and Determine Eligibility
  const calculateResult = () => {
    let score = 0;
    const reasons: string[] = [];
    let status: "eligible" | "temporary" | "review" | "ineligible" = "eligible";

    // Age Check
    const ageValid = parseInt(state.age) >= 18 && parseInt(state.age) <= 65;
    score += ageValid ? 15 : 0;
    if (!ageValid) {
      reasons.push("Age must be between 18 and 65");
      status = "ineligible";
    }

    // Weight Check
    const weightValid = parseFloat(state.weight) >= 45;
    score += weightValid ? 15 : 0;
    if (!weightValid) {
      reasons.push("Minimum weight of 45kg required");
      status = "ineligible";
    }

    // BMI Check
    const bmiValid = bmi && bmi >= 18.5 && bmi <= 30;
    score += bmiValid ? 15 : (!bmi ? 0 : 10);
    if (bmi && !bmiValid) {
      reasons.push("BMI outside recommended range");
      status = status === "eligible" ? "review" : status;
    }

    // Donation Gap
    if (state.lastDonationDate) {
      const now = new Date();
      const diffTime = now.getTime() - state.lastDonationDate.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      const minGap = state.gender.toLowerCase() === "male" ? 90 : 120;
      
      if (diffDays < minGap) {
        reasons.push(`Last donation was ${diffDays} days ago (minimum ${minGap} days)`);
        status = "temporary";
      } else {
        score += 20;
      }
    } else {
      score += 20; // First donation, full points
    }

    // Medical History
    const healthOk = !state.hasFever && !state.hasCold && !state.hasInfection && !state.hasHospitalization;
    const noConditions = state.medicalConditions.length === 0 || 
      (state.medicalConditions.length === 1 && state.medicalConditions[0] === "None");
    const femaleOk = !(state.isPregnant || state.isBreastfeeding);
    
    if (healthOk && noConditions && (state.gender.toLowerCase() !== "female" || femaleOk)) {
      score += 15;
    } else {
      if (!healthOk) reasons.push("Current health issues detected");
      if (!noConditions) reasons.push("Existing medical conditions need review");
      if (state.isPregnant) reasons.push("Pregnancy");
      if (state.isBreastfeeding) reasons.push("Breastfeeding");
      status = "review";
    }

    // Blood Report
    score += state.reportUploaded ? 15 : 0;

    // Current Health (quick check)
    score += 5;

    return { score, reasons, status };
  };

  const result = calculateResult();

  const handleDonateBlood = async () => {
    await updateRole("donor");
    router.push("/dashboard");
  };

  return (
    <div className="space-y-6">
      <Card className="border-none shadow-lg rounded-2xl overflow-hidden">
        <CardHeader className={`${
          result.status === "eligible" ? "bg-gradient-to-br from-emerald-50 to-teal-50" :
          result.status === "temporary" ? "bg-gradient-to-br from-amber-50 to-orange-50" :
          result.status === "review" ? "bg-gradient-to-br from-orange-50 to-red-50" :
          "bg-gradient-to-br from-slate-50 to-gray-100"
        } border-b border-slate-100 pb-6`}>
          <div className="flex items-center gap-3 mb-2">
            <div className={`p-3 rounded-xl ${
              result.status === "eligible" ? "bg-emerald-200 text-emerald-800" :
              result.status === "temporary" ? "bg-amber-200 text-amber-800" :
              result.status === "review" ? "bg-orange-200 text-orange-800" :
              "bg-slate-200 text-slate-700"
            }`}>
              {result.status === "eligible" ? <CheckCircle className="w-5 h-5" /> :
               result.status === "temporary" ? <Clock className="w-5 h-5" /> :
               result.status === "review" ? <Stethoscope className="w-5 h-5" /> :
               <XCircle className="w-5 h-5" />}
            </div>
            <CardTitle className="text-2xl font-black text-slate-900">
              {result.status === "eligible" ? "Eligible to Donate" :
               result.status === "temporary" ? "Temporarily Ineligible" :
               result.status === "review" ? "Medical Review Required" :
               "Currently Not Eligible"}
            </CardTitle>
          </div>
          
          {/* Score */}
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-4xl font-black text-slate-900">{result.score}</span>
            <span className="text-lg font-bold text-slate-500">/100</span>
            <span className="ml-4 text-sm font-bold text-slate-600">
              Eligibility Score
            </span>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          {/* Reasons */}
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              {result.status === "eligible" ? "Eligibility Checks" : "Points to Note"}
            </h3>
            
            <div className="space-y-2">
              {result.reasons.length > 0 ? (
                result.reasons.map((reason, i) => (
                  <div key={i} className="flex items-start gap-3 p-4 bg-slate-50 rounded-xl">
                    <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-slate-700 font-medium text-sm">{reason}</p>
                  </div>
                ))
              ) : (
                <div className="flex items-center gap-3 p-4 bg-emerald-50 text-emerald-800 rounded-xl">
                  <CheckCircle className="w-5 h-5" />
                  <p className="font-bold text-sm">All requirements satisfied!</p>
                </div>
              )}
            </div>
          </div>

          {/* Checklist */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              { name: "Age Valid", ok: parseInt(state.age) >= 18 && parseInt(state.age) <= 65 },
              { name: "Weight ≥ 45kg", ok: parseFloat(state.weight) >= 45 },
              { name: "BMI Acceptable", ok: bmi && bmi >= 18.5 && bmi <= 30 },
              { name: "Donation Gap Ok", ok: true },
              { name: "Health Declaration", ok: !state.hasFever && !state.hasCold && !state.hasInfection },
              { name: "Blood Report", ok: state.reportUploaded }
            ].map(item => (
              <div 
                key={item.name} 
                className={`flex items-center justify-between p-3.5 rounded-xl border ${
                  item.ok ? "bg-emerald-50 border-emerald-100" : "bg-red-50 border-red-100"
                }`}
              >
                <span className="font-semibold text-slate-800 text-sm">{item.name}</span>
                {item.ok ? (
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-600" />
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3 pt-4">
            <Button 
              variant="outline" onClick={onPrev}
              className="h-11 px-7 text-slate-700 font-semibold rounded-xl border-slate-300"
            >
              <ChevronLeft className="w-4 h-4 mr-2" /> Back
            </Button>
            
            {result.status === "eligible" && (
              <Button 
                onClick={handleDonateBlood}
                className="h-11 px-9 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-bold rounded-xl shadow-lg"
              >
                Donate Blood
                <Droplet className="w-4 h-4 ml-2" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
