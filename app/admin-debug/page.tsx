'use client';

import { useDecompress } from '@/src/context/DecompressContext';

export default function AdminDebugPage() {
  const { currentUser, isAdminUser } = useDecompress();

  const SUPER_ADMIN_EMAILS = [
    'stephenmayowa112@gmail.com',
    'onwukavivian9@gmail.com',
    'decompresshub@gmail.com',
  ];

  const userEmail = currentUser?.email || '';
  const normalizedEmail = userEmail.trim().toLowerCase();
  const isInAdminList = SUPER_ADMIN_EMAILS.includes(normalizedEmail);
  const isVerified = Boolean(currentUser?.email_confirmed_at || currentUser?.confirmed_at);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-brand-navy">Admin Access Debug Info</h1>

      <div className="bg-white rounded-2xl p-6 border border-brand-navy/10 space-y-4">
        <h2 className="text-lg font-semibold text-brand-navy">Current User Status</h2>
        
        <div className="space-y-2 text-sm">
          <div className="flex justify-between p-3 bg-surface rounded-xl">
            <span className="font-medium">Signed In:</span>
            <span className={currentUser ? 'text-green-600 font-semibold' : 'text-red-600'}>
              {currentUser ? '✅ Yes' : '❌ No'}
            </span>
          </div>

          <div className="flex justify-between p-3 bg-surface rounded-xl">
            <span className="font-medium">Email:</span>
            <span className="font-mono">{userEmail || 'Not signed in'}</span>
          </div>

          <div className="flex justify-between p-3 bg-surface rounded-xl">
            <span className="font-medium">Normalized Email:</span>
            <span className="font-mono">{normalizedEmail || 'N/A'}</span>
          </div>

          <div className="flex justify-between p-3 bg-surface rounded-xl">
            <span className="font-medium">Email Verified:</span>
            <span className={isVerified ? 'text-green-600 font-semibold' : 'text-red-600'}>
              {isVerified ? '✅ Yes' : '❌ No - Check inbox for verification link'}
            </span>
          </div>

          <div className="flex justify-between p-3 bg-surface rounded-xl">
            <span className="font-medium">In Admin List:</span>
            <span className={isInAdminList ? 'text-green-600 font-semibold' : 'text-red-600'}>
              {isInAdminList ? '✅ Yes' : '❌ No'}
            </span>
          </div>

          <div className="flex justify-between p-3 bg-surface rounded-xl">
            <span className="font-medium">Admin Access Granted:</span>
            <span className={isAdminUser ? 'text-green-600 font-semibold text-lg' : 'text-red-600 font-semibold text-lg'}>
              {isAdminUser ? '✅ YES - Full Admin Access' : '❌ NO - Missing Requirements'}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-blue-50 rounded-2xl p-6 border border-blue-200 space-y-3">
        <h3 className="text-lg font-semibold text-blue-900">Admin Email List</h3>
        <ul className="space-y-1 text-sm">
          {SUPER_ADMIN_EMAILS.map((email) => (
            <li key={email} className="flex items-center gap-2">
              <span className={normalizedEmail === email ? 'text-green-600 font-bold' : 'text-gray-600'}>
                {normalizedEmail === email ? '→' : '•'}
              </span>
              <span className="font-mono">{email}</span>
              {normalizedEmail === email && <span className="text-green-600 font-semibold">(You)</span>}
            </li>
          ))}
        </ul>
      </div>

      {currentUser && (
        <div className="bg-surface-teal rounded-2xl p-6 border border-brand-teal/20 space-y-3">
          <h3 className="text-lg font-semibold text-brand-navy">Supabase User Data</h3>
          <pre className="text-xs bg-white p-4 rounded-xl overflow-auto">
            {JSON.stringify({
              id: currentUser.id,
              email: currentUser.email,
              email_confirmed_at: currentUser.email_confirmed_at,
              confirmed_at: currentUser.confirmed_at,
              created_at: currentUser.created_at,
              last_sign_in_at: currentUser.last_sign_in_at,
            }, null, 2)}
          </pre>
        </div>
      )}

      {!isAdminUser && currentUser && (
        <div className="bg-yellow-50 rounded-2xl p-6 border border-yellow-200 space-y-3">
          <h3 className="text-lg font-semibold text-yellow-900">⚠️ Why No Admin Access?</h3>
          <div className="text-sm space-y-2">
            {!isVerified && (
              <p className="text-yellow-800">
                <strong>Email Not Verified:</strong> Check your inbox for a verification email from Supabase. Click the link to verify your email address.
              </p>
            )}
            {!isInAdminList && (
              <p className="text-yellow-800">
                <strong>Email Not in Admin List:</strong> Your email ({userEmail}) is not configured as an admin. Contact the developer.
              </p>
            )}
            {isVerified && isInAdminList && !isAdminUser && (
              <p className="text-yellow-800">
                <strong>Unknown Issue:</strong> Both requirements are met but admin access is still denied. Check browser console for errors.
              </p>
            )}
          </div>
        </div>
      )}

      {isAdminUser && (
        <div className="bg-green-50 rounded-2xl p-6 border border-green-200">
          <p className="text-green-900 font-semibold">
            ✅ Admin access is active! Go to <a href="/admin" className="underline text-green-700 hover:text-green-900">/admin</a> to access the full dashboard.
          </p>
        </div>
      )}
    </div>
  );
}
