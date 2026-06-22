import { EmergencyRequestForm } from "@/components/emergency-request-form";
import { Navbar } from "@/components/navbar";
import { LiveStats } from "@/components/live-stats";
import { cn } from "@/lib/utils";

export default function EmergencyRequestPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-0 right-0 -z-10 w-[600px] h-[600px] bg-red-50 rounded-full blur-3xl opacity-60 translate-x-1/2 -translate-y-1/4" />
      <div className="absolute bottom-0 left-0 -z-10 w-[400px] h-[400px] bg-rose-50 rounded-full blur-3xl opacity-60 -translate-x-1/3 translate-y-1/4" />

      <Navbar />
      
      <div className="flex-1 container mx-auto px-4 py-12 pt-28">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            
            {/* Main Form Content */}
            <div className="lg:col-span-8 space-y-8">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-100 text-red-600 text-xs font-bold uppercase tracking-wider">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600"></span>
                  </span>
                  Urgent Assistance
                </div>
                <h1 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight leading-tight">
                  Emergency Blood <br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-600 to-rose-500">
                    Request Portal
                  </span>
                </h1>
                <p className="text-slate-600 text-lg max-w-xl">
                  Fill out the details below to broadcast an urgent alert to all eligible donors and blood banks in your vicinity.
                </p>
              </div>

              <div className="bg-white rounded-[2rem] shadow-2xl shadow-red-100/50 p-8 md:p-10 border border-slate-100 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-red-50 rounded-full -mr-16 -mt-16 transition-transform duration-700 group-hover:scale-150" />
                <div className="relative z-10">
                  <EmergencyRequestForm />
                </div>
              </div>
            </div>

            {/* Sidebar Stats & Info */}
            <div className="lg:col-span-4 space-y-8">
              <div className="bg-slate-900 rounded-[2rem] p-8 text-white shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-40 h-40 bg-red-600/20 rounded-full -mr-20 -mt-20 blur-2xl" />
                <div className="relative z-10 space-y-6">
                  <h3 className="text-xl font-bold">Network Status</h3>
                  <p className="text-slate-400 text-sm leading-relaxed">
                    Our real-time network is monitoring blood availability across all registered centers.
                  </p>
                  <div className="pt-4 border-t border-slate-800">
                    <LiveStats variant="compact" />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-[2rem] p-8 border border-slate-100 shadow-xl space-y-8 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-slate-50 rounded-full -mr-12 -mt-12" />
                <h3 className="text-lg font-bold text-slate-900 relative z-10">Process Overview</h3>
                <div className="space-y-8 relative z-10">
                  {[
                    { step: "01", title: "Submit Request", desc: "Patient details & blood group", color: "bg-red-50 text-red-600" },
                    { step: "02", title: "Instant Broadcast", desc: "Network-wide emergency alerts", color: "bg-rose-50 text-rose-600" },
                    { step: "03", title: "Direct Connect", desc: "Coordination with available donors", color: "bg-slate-900 text-white" }
                  ].map((item, i) => (
                    <div key={i} className="flex gap-4 group">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs shrink-0 transition-transform group-hover:scale-110 shadow-sm",
                        item.color
                      )}>
                        {item.step}
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-bold text-slate-800 text-sm leading-none">{item.title}</h4>
                        <p className="text-slate-500 text-xs leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
