"use client";

import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import StatusBadge from '@/components/admin/StatusBadge';

function getInitials(name: string) {
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

export default function AdminUsersPage() {
  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-black">Users</h1>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block bg-white border border-neutral-8 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-neutral-8">
              {['ID', 'Name', 'Role', 'City', 'Joined', 'Actions'].map((h) => (
                <th key={h} className="px-5 py-3 text-left text-[11px] font-semibold text-neutral-4 uppercase tracking-wider">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={6} className="px-5 py-8 text-center text-sm text-neutral-5">
                No users found.
              </td>
            </tr>
          </tbody>
        </table>
        <div className="flex items-center justify-between px-5 py-3 border-t border-neutral-8">
          <span className="text-[13px] text-neutral-5">Showing 0 of 0 Users</span>
          <div className="flex items-center gap-1">
            <button className="p-1.5 hover:bg-neutral-9 rounded transition-colors">
              <ChevronLeft size={16} className="text-neutral-4" />
            </button>
            <button className="w-8 h-8 flex items-center justify-center text-[13px] font-semibold text-white bg-primary rounded">
              1
            </button>
            <button className="p-1.5 hover:bg-neutral-9 rounded transition-colors">
              <ChevronRight size={16} className="text-neutral-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile */}
      <div className="md:hidden">
        <p className="text-sm text-neutral-5 text-center py-4">No users found.</p>
      </div>
    </>
  );
}
