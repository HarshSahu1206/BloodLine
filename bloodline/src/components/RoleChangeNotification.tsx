'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

type RoleType = 'donor' | 'seeker' | null;

interface NotificationState {
  show: boolean;
  role: RoleType;
}

// Create a simple event system for notifications
let listeners: Array<(state: NotificationState) => void> = [];

export const showRoleChangeNotification = (role: RoleType) => {
  listeners.forEach(listener => listener({ show: true, role }));
};

const RoleChangeNotification = () => {
  const [state, setState] = useState<NotificationState>({
    show: false,
    role: null
  });

  useEffect(() => {
    const handleNotification = (newState: NotificationState) => {
      setState(newState);
    };
    listeners.push(handleNotification);
    return () => {
      listeners = listeners.filter(l => l !== handleNotification);
    };
  }, []);

  useEffect(() => {
    if (state.show && state.role) {
      const timer = setTimeout(() => {
        setState({ show: false, role: null });
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [state.show, state.role]);

  if (!state.show || !state.role) return null;

  const isDonor = state.role === 'donor';
  const bgGradient = isDonor 
    ? 'from-green-100 to-emerald-100 border-green-400'
    : 'from-rose-100 to-red-100 border-rose-400';

  return (
    <div className="fixed bottom-6 right-6 z-50 animate-slide-in">
      <div className={`p-5 rounded-2xl shadow-2xl border-l-4 ${bgGradient} max-w-sm`}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{isDonor ? '🩸' : '🏥'}</span>
            <div>
              <h3 className="font-bold text-lg text-gray-800">
                {isDonor ? "You're a Donor now!" : "Request Registered"}
              </h3>
              <p className="text-sm text-gray-600 mt-1">
                {isDonor 
                  ? "Thank you for signing up to save lives. Your donor profile is ready."
                  : "We've got your request. Matching donors near you right now."
                }
              </p>
            </div>
          </div>
          <button
            onClick={() => setState({ show: false, role: null })}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
      <style jsx>{`
        @keyframes slide-in {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        .animate-slide-in {
          animation: slide-in 0.3s ease-out;
        }
      `}</style>
    </div>
  );
};

export default RoleChangeNotification;
