"use client";

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useUserAuth } from '@/context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, Droplet, ChevronDown, LogOut, LayoutDashboard } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';

export function Navbar() {
  const { user, userData, googleSignIn, logOut } = useUserAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Close user dropdown when clicking outside
  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsUserDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSignIn = async () => {
    try {
      await googleSignIn();
    } catch (error) {
      console.error(error);
    }
  };

  const handleSignOut = async () => {
    try {
      await logOut();
      setIsUserDropdownOpen(false);
      setIsMenuOpen(false);
    } catch (error) {
      console.error(error);
    }
  };

  const handleFindBlood = () => {
    setIsMenuOpen(false);
    router.push('/blood-bank');
  };

  // Derive display data
  const displayName =
    userData?.displayName ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'User';
  const photoURL = userData?.photoURL || user?.user_metadata?.avatar_url || null;
  const shortId = user?.id?.slice(0, 8).toUpperCase() || '';
  const initials = displayName
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navLinks = [
    { name: 'Campaigns', href: '/campaigns' },
    { name: 'Find Blood', onClick: handleFindBlood },
    { name: 'Emergency', href: '/emergency' },
    { name: 'Admin', href: '/admin', subtle: true },
  ];

  return (
    <nav className="fixed w-full z-50 bg-white/80 backdrop-blur-lg border-b border-gray-100/50 shadow-sm transition-all duration-300">
      <div className="container mx-auto px-4 h-20 flex items-center justify-between">

        {/* ── Logo ── */}
        <Link href="/" className="flex items-center space-x-2 group">
          <motion.div
            whileHover={{ scale: 1.1, rotate: 10 }}
            className="w-10 h-10 rounded-full bg-gradient-to-br from-red-600 to-rose-500 flex items-center justify-center shadow-red-200 shadow-lg"
          >
            <Droplet className="w-6 h-6 text-white fill-white" />
          </motion.div>
          <span className="text-2xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent group-hover:from-red-600 group-hover:to-rose-600 transition-all duration-300">
            BloodLine
          </span>
        </Link>

        {/* ── Desktop Nav ── */}
        <div className="hidden md:flex items-center space-x-7">
          {navLinks.map((link) =>
            link.onClick ? (
              <button
                key={link.name}
                onClick={link.onClick}
                className="text-sm font-semibold text-slate-600 hover:text-red-600 transition-colors relative group"
              >
                {link.name}
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-red-600 transition-all duration-300 group-hover:w-full" />
              </button>
            ) : (
              <Link
                key={link.name}
                href={link.href as string}
                className={`text-sm font-semibold transition-colors relative group ${
                  link.subtle
                    ? 'text-slate-400 hover:text-slate-600'
                    : 'text-slate-600 hover:text-red-600'
                }`}
              >
                {link.name}
                {!link.subtle && (
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-red-600 transition-all duration-300 group-hover:w-full" />
                )}
              </Link>
            )
          )}

          {/* ── Auth / User Section ── */}
          {!user ? (
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              onClick={handleSignIn}
              className="flex items-center gap-2 bg-gradient-to-r from-red-600 to-rose-600 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow-md shadow-red-200 hover:from-red-700 hover:to-rose-700 transition-all"
            >
              Sign In
            </motion.button>
          ) : (
            <div className="relative" ref={dropdownRef}>
              {/* User chip */}
              <button
                onClick={() => setIsUserDropdownOpen((v) => !v)}
                className="flex items-center gap-2.5 bg-slate-50 hover:bg-red-50 border border-slate-200 hover:border-red-200 rounded-2xl px-3 py-2 transition-all"
              >
                {/* Avatar */}
                <div className="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center flex-shrink-0 ring-2 ring-red-100">
                  {photoURL ? (
                    <Image
                      src={photoURL}
                      alt={displayName}
                      width={32}
                      height={32}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-white text-xs font-black">{initials}</span>
                  )}
                </div>
                {/* Name + unique ID */}
                <div className="text-left hidden sm:block">
                  <p className="text-xs font-bold text-slate-800 leading-tight">
                    {displayName.split(' ')[0]}
                  </p>
                  <p className="text-[10px] font-mono text-red-400 leading-tight">#{shortId}</p>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                    isUserDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {/* Dropdown panel */}
              <AnimatePresence>
                {isUserDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.95 }}
                    transition={{ duration: 0.15, ease: 'easeOut' }}
                    className="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden z-50"
                  >
                    {/* Header */}
                    <div className="px-4 py-4 bg-gradient-to-br from-red-50 to-rose-50 border-b border-red-100">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full overflow-hidden bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center flex-shrink-0 ring-2 ring-red-200">
                          {photoURL ? (
                            <Image
                              src={photoURL}
                              alt={displayName}
                              width={40}
                              height={40}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-white text-sm font-black">{initials}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{displayName}</p>
                          <p className="text-xs text-slate-500 truncate">{user.email}</p>
                          <span className="inline-block mt-1 text-[10px] font-mono text-red-500 bg-red-50 px-1.5 py-0.5 rounded-md border border-red-100">
                            #{shortId}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Menu */}
                    <div className="py-2">
                      <Link
                        href="/dashboard"
                        onClick={() => setIsUserDropdownOpen(false)}
                        className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        <LayoutDashboard className="w-4 h-4 text-slate-400" />
                        My Dashboard
                      </Link>
                      <div className="mx-3 my-1 border-t border-slate-100" />
                      <button
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* ── Mobile Hamburger ── */}
        <button
          className="md:hidden p-2 rounded-xl hover:bg-slate-100 transition-colors"
          onClick={() => setIsMenuOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* ── Mobile Menu ── */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white border-t border-slate-100 overflow-hidden"
          >
            <div className="container mx-auto px-4 py-4 space-y-1">
              {navLinks.map((link) =>
                link.onClick ? (
                  <button
                    key={link.name}
                    onClick={() => { link.onClick!(); setIsMenuOpen(false); }}
                    className="w-full text-left px-4 py-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    {link.name}
                  </button>
                ) : (
                  <Link
                    key={link.name}
                    href={link.href as string}
                    onClick={() => setIsMenuOpen(false)}
                    className="block px-4 py-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    {link.name}
                  </Link>
                )
              )}

              <div className="pt-3 border-t border-slate-100">
                {!user ? (
                  <button
                    onClick={() => { handleSignIn(); setIsMenuOpen(false); }}
                    className="w-full bg-gradient-to-r from-red-600 to-rose-600 text-white font-bold py-3 rounded-xl text-sm"
                  >
                    Sign In with Google
                  </button>
                ) : (
                  <div className="space-y-1">
                    {/* Mobile user card */}
                    <div className="flex items-center gap-3 px-4 py-3 bg-red-50 rounded-xl mb-2">
                      <div className="w-10 h-10 rounded-full overflow-hidden bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center flex-shrink-0">
                        {photoURL ? (
                          <Image
                            src={photoURL}
                            alt={displayName}
                            width={40}
                            height={40}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-white text-sm font-black">{initials}</span>
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-800">{displayName}</p>
                        <p className="text-[10px] font-mono text-red-500">#{shortId}</p>
                      </div>
                    </div>
                    <Link
                      href="/dashboard"
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <LayoutDashboard className="w-4 h-4 text-slate-400" />
                      My Dashboard
                    </Link>
                    <button
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
