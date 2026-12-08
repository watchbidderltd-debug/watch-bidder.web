"use client";

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, ChevronDown, LogOut, Menu, Settings, X } from 'lucide-react';
import { useSession, signOut } from '@/lib/auth-client';

const NAV_LINKS = [
  { href: '/admin/dashboard', label: 'DASHBOARD' },
  { href: '/admin/dealers', label: 'DEALERS' },
  { href: '/admin/users', label: 'SELLERS' },
  { href: '/admin/transactions', label: 'TRANSACTIONS' },
  { href: '/admin/bids', label: 'BID OVERSIGHT' },
  { href: '/admin/disputes', label: 'DISPUTES' },
  { href: '/admin/deal-disputes', label: 'DEAL DISPUTES' },
  { href: '/admin/review-contests', label: 'REVIEWS' },
  { href: '/admin/messages', label: 'MESSAGES' },
  { href: '/admin/promotions', label: 'PROMOTIONS' },
];

export default function AdminNav() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const user = session?.user;
  const initials = user?.name
    ? user.name.split(' ').map((w: string) => w[0]).join('').toUpperCase().slice(0, 2)
    : 'A';
  const displayName = user?.name || 'Admin User';

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleLogout = async () => {
    await signOut();
    router.push('/signin');
  };

  return (
    <nav className="bg-white border-b border-neutral-7 px-4 md:px-8 h-16 flex items-center justify-between font-montserrat">
      {/* Logo */}
      <Link href="/admin/dashboard" className="flex items-center gap-2">
        <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
          <span className="text-white text-sm font-bold">W</span>
        </div>
        <span className="text-xl font-extrabold text-black tracking-[-1px]">Watch Bidder</span>
      </Link>

      {/* Nav links — desktop */}
      <div className="hidden md:flex items-center gap-8">
        {NAV_LINKS.map((link) => {
          const active = pathname === link.href || pathname.startsWith(link.href + '/');
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`text-[14px] font-semibold tracking-[1.4px] transition-colors ${
                active ? 'text-black font-bold' : 'text-[rgba(7,7,7,0.44)] hover:text-black'
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </div>

      {/* Right actions — desktop */}
      <div className="hidden md:flex items-center gap-4">
        <button className="relative text-neutral-4 hover:text-black transition-colors">
          <Bell size={20} />
          <span className="absolute -top-1 -right-1 w-2 h-2 bg-error rounded-full" />
        </button>

        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen((v) => !v)}
            className="flex items-center gap-2"
          >
            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold">
              {initials}
            </div>
            <ChevronDown size={16} className="text-neutral-5" />
          </button>
          {dropdownOpen && (
            <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-neutral-8 shadow-lg py-1 z-50">
              <Link
                href="/admin/settings"
                onClick={() => setDropdownOpen(false)}
                className="w-full text-left px-4 py-2 text-sm text-black hover:bg-neutral-9 flex items-center gap-2"
              >
                <Settings size={14} /> Settings
              </Link>
              <button
                onClick={() => { setDropdownOpen(false); void handleLogout(); }}
                className="w-full text-left px-4 py-2 text-sm text-error hover:bg-neutral-9 flex items-center gap-2"
              >
                <LogOut size={14} /> Logout
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile hamburger */}
      <div className="md:hidden">
        <button onClick={() => setMobileMenuOpen(true)}>
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {/* Mobile menu overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-white md:hidden">
          <div className="flex items-center justify-between p-4 border-b border-neutral-7">
            <Link href="/admin/dashboard" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <span className="text-white text-sm font-bold">W</span>
              </div>
              <span className="text-xl font-extrabold text-black tracking-[-1px]">Watch Bidder</span>
            </Link>
            <button onClick={() => setMobileMenuOpen(false)}>
              <X className="w-6 h-6" />
            </button>
          </div>
          <div className="p-4 flex flex-col gap-2">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href || pathname.startsWith(link.href + '/');
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block py-4 px-4 text-[14px] font-semibold tracking-[1.4px] rounded-lg transition-colors ${
                    active
                      ? 'text-black bg-neutral-9 font-bold'
                      : 'text-[rgba(7,7,7,0.44)] hover:text-black hover:bg-neutral-9'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <div className="mt-4 flex items-center gap-4 px-4 py-4 border-t border-neutral-7">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold">
                {initials}
              </div>
              <span className="text-sm font-medium text-black">{displayName}</span>
            </div>
            <Link
              href="/admin/settings"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full text-left py-3 px-4 text-sm text-black hover:bg-neutral-9 rounded-lg flex items-center gap-2"
            >
              <Settings size={14} /> Settings
            </Link>
            <button
              onClick={() => { setMobileMenuOpen(false); void handleLogout(); }}
              className="w-full text-left py-3 px-4 text-sm text-error hover:bg-neutral-9 rounded-lg flex items-center gap-2"
            >
              <LogOut size={14} /> Logout
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}
