import React, { useState } from 'react';
import fileService from '../services/fileService';

function OtpModal({ fileId, onOtpVerified, onClose, loading = false, passkey = '' }) {
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [requesting, setRequesting] = useState(false);

  const handleRequestOtp = async () => {
    setRequesting(true);
    setError('');
    setSuccess('');
    try {
      // Passkey should already be validated before OTP modal is shown
      // But we still need it for the requestOtp call
      if (!passkey) {
        setError('Passkey is required. Please validate access first.');
        return;
      }
      const res = await fileService.requestOtp(fileId, passkey);
      // If backend returned dev_otp (development fallback), show it to the developer
      if (res && res.dev_otp) {
        setSuccess(`OTP (dev): ${res.dev_otp} — check server logs or configure SMTP for real emails.`);
      } else {
        setSuccess('OTP sent to your registered email! Check your inbox.');
      }
      setOtpSent(true);
      setOtp('');
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to request OTP. Please check your email configuration.');
    } finally {
      setRequesting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otp.trim()) {
      setError('Please enter the OTP code');
      return;
    }
    if (otp.length !== 6) {
      setError('OTP must be 6 digits');
      return;
    }

    // NOTE: Do NOT call the consume/verify endpoint here — consume will be performed by the actual file access
    // endpoint (view/download). Calling verify first would mark the OTP as used and the subsequent file access
    // would fail. Instead, just pass the OTP back to the caller.
    setVerifying(true);
    setError('');
    try {
      setSuccess('OTP entered — proceeding');
      // Pass OTP immediately to parent (no delay so modal closes faster)
      onOtpVerified(otp);
    } catch (err) {
      setError('Failed to proceed with OTP');
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-md">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200">
          <h3 className="text-xl font-bold text-gray-800">One-Time Password (OTP)</h3>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl font-light"
            disabled={verifying || requesting}
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <p className="text-gray-600 text-sm">
            To access this file, you need to verify your identity using a one-time password.
          </p>

          {!otpSent ? (
            <>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-blue-800 text-sm">
                  A 6-digit OTP will be sent to your registered email address. It will be valid for 5 minutes.
                </p>
              </div>

              <button
                onClick={handleRequestOtp}
                disabled={requesting || loading}
                className="w-full bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition disabled:bg-gray-400 font-medium"
              >
                {requesting ? 'Sending OTP...' : 'Send OTP to Email'}
              </button>
            </>
          ) : (
            <>
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Enter 6-digit OTP
                  </label>
                  <input
                    type="text"
                    value={otp}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setOtp(val);
                    }}
                    placeholder="000000"
                    maxLength="6"
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 text-center text-xl tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                    disabled={verifying}
                    autoFocus
                  />
                </div>

                <button
                  type="submit"
                  disabled={verifying || !otp || otp.length !== 6}
                  className="w-full bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition disabled:bg-gray-400 font-medium"
                >
                  {verifying ? 'Verifying...' : 'Verify OTP'}
                </button>

                <button
                  type="button"
                  onClick={handleRequestOtp}
                  disabled={requesting || verifying}
                  className="w-full bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300 transition text-sm"
                >
                  Resend OTP
                </button>
              </form>
            </>
          )}

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-3">
              <p className="text-green-800 text-sm">{success}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-gray-50 px-6 py-4 border-t border-gray-200 rounded-b-lg">
          <p className="text-xs text-gray-500 text-center">
            For security reasons, this OTP is required to access protected files.
          </p>
        </div>
      </div>
    </div>
  );
}

export default OtpModal;
