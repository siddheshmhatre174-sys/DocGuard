import React, { useMemo, useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import fileService from '../services/fileService';
import OtpModal from '../components/OtpModal';

function Viewer(){
  const { id } = useParams();
  const [passkey, setPasskey] = useState('');
  const [blobUrl, setBlobUrl] = useState('');
  const [contentType, setContentType] = useState('');
  const [error, setError] = useState('');
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPasskeyModal, setShowPasskeyModal] = useState(true);

  // Show passkey modal on component mount - ONLY ONCE
  useEffect(() => {
    // Modal will show automatically via state
  }, []);

  const canEmbed = useMemo(() => {
    return contentType.startsWith('application/pdf') || contentType.startsWith('image/');
  }, [contentType]);

  const parseApiError = async (err) => {
    let msg = 'Failed to view file';
    try {
      if (err?.response?.data) {
        const data = err.response.data;
        if (data instanceof Blob) {
          const text = await data.text();
          const json = JSON.parse(text || '{}');
          msg = json.error || json.reason || text || msg;
        } else if (typeof data === 'string') {
          msg = data;
        } else if (typeof data === 'object') {
          msg = data.error || data.reason || msg;
        }
      } else if (err?.message) {
        msg = err.message;
      }
    } catch (e) {
      msg = err?.message || 'Failed to view file';
    }
    return msg;
  };

  const viewFileWithPasskey = async (passkeyValue) => {
    setError('');
    setBlobUrl('');
    setLoading(true);
    
    try {
      // Get current location if available (required for location-restricted shared docs)
      let currentCoords = null;
      try {
        if (navigator.geolocation) {
          currentCoords = await new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
              (position) => {
                resolve({
                  lat: position.coords.latitude,
                  lng: position.coords.longitude
                });
              },
              (error) => {
                console.warn('Could not get location:', error.message);
                resolve(null);
              },
              { timeout: 15000, maximumAge: 60000, enableHighAccuracy: true }
            );
          });
        }
      } catch (locErr) {
        console.warn('Location error:', locErr);
      }
      
      const res = await fileService.viewFile(id, passkeyValue, currentCoords, null);
      const ct = res.headers['content-type'] || '';
      setContentType(ct);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: ct }));
      setBlobUrl(url);
      setError('');
      setShowPasskeyModal(false);
      setPasskey(passkeyValue);
      setLoading(false);
      return;
    } catch (err) {
      const errMsg = await parseApiError(err);
      setLoading(false);
      // Distinguish between wrong passkey and OTP required
      const errLower = String(errMsg).toLowerCase();
      if (errLower.includes('passkey') || errLower.includes('invalid passkey')) {
        setError('Invalid passkey. Please try again.');
      } else if (errLower.includes('otp')) {
        setShowPasskeyModal(false);
        setPasskey(passkeyValue);
        setShowOtpModal(true);
      } else if (errLower.includes('location') && errLower.includes('not provided')) {
        setError('Location is required to view this document. Please enable location access in your browser, ensure you\'re in the permitted area, and try again.');
      } else {
        setError(errMsg || 'Failed to view file');
      }
    }
  };

  const viewFileWithOtp = async (otp) => {
    setError('');
    setBlobUrl('');
    setLoading(true);
    try {
      // Get current location if available (required for location-restricted shared docs)
      let currentCoords = null;
      try {
        if (navigator.geolocation) {
          currentCoords = await new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
              (position) => {
                resolve({
                  lat: position.coords.latitude,
                  lng: position.coords.longitude
                });
              },
              (error) => {
                console.warn('Could not get location:', error.message);
                resolve(null);
              },
              { timeout: 15000, maximumAge: 60000, enableHighAccuracy: true }
            );
          });
        }
      } catch (locErr) {
        console.warn('Location error:', locErr);
      }
      
      const res = await fileService.viewFile(id, passkey, currentCoords, otp);
      const ct = res.headers['content-type'] || '';
      setContentType(ct);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: ct }));
      setBlobUrl(url);
      setError('');
      setShowOtpModal(false);
      setLoading(false);
    } catch (err) {
      const errMsg = await parseApiError(err);
      const errLower = String(errMsg).toLowerCase();
      if (errLower.includes('location') && errLower.includes('not provided')) {
        setError('Location is required to view this document. Please enable location access in your browser, ensure you\'re in the permitted area, and try again.');
      } else {
        setError(String(errMsg));
      }
      setShowOtpModal(false);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 p-4 flex flex-col items-center">
      <div className="w-full max-w-5xl bg-white rounded-2xl shadow-lg p-4 md:p-6 flex flex-col gap-4">
        <h2 className="text-2xl font-bold text-blue-700">Secure Viewer</h2>
        {!blobUrl && (
          <div className="flex flex-col md:flex-row gap-3 items-center">
            <button 
              onClick={() => setShowPasskeyModal(true)}
              disabled={loading}
              className="bg-blue-600 text-white px-5 py-2 rounded-lg shadow hover:bg-blue-700 transition disabled:bg-gray-400"
            >
              {loading ? 'Loading...' : 'Enter Passkey'}
            </button>
          </div>
        )}
        {error && !blobUrl && <div className="text-red-600 text-sm bg-red-50 p-3 rounded">{error}</div>}
        <div className="w-full" style={{height:'70vh'}}>
          {blobUrl && canEmbed && contentType.startsWith('application/pdf') && (
            <iframe
              src={`${blobUrl}#toolbar=0&navpanes=0&scrollbar=0`}
              title="PDF Viewer"
              className="w-full h-full border-none"
              style={{ minHeight: '60vh' }}
            >
              <div className="w-full h-full flex items-center justify-center text-gray-500">
                <p>PDF preview unavailable. <a href={blobUrl} target="_blank" rel="noreferrer" className="text-blue-600 underline">Open in new tab</a></p>
              </div>
            </iframe>
          )}
          {blobUrl && canEmbed && contentType.startsWith('image/') && (
            <div className="w-full h-full flex items-center justify-center bg-gray-50">
              <img src={blobUrl} alt="preview" className="max-w-full max-h-full object-contain" />
            </div>
          )}
          {blobUrl && !canEmbed && (
            <div className="text-gray-700">This file type cannot be previewed. Please download from Downloads.</div>
          )}
          {!blobUrl && !error && (
            <div className="w-full h-full flex items-center justify-center bg-gray-50 text-gray-500">
              <p>Click "Enter Passkey" to access the file</p>
            </div>
          )}
        </div>
      </div>

      {/* Single Passkey Modal */}
      {showPasskeyModal && !blobUrl && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-sm w-full mx-4">
            <h3 className="text-lg font-semibold mb-4 text-gray-800">Enter Passkey</h3>
            {error && <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded">{error}</div>}
            <input 
              type="password" 
              id="passkey-input"
              placeholder="Enter passkey" 
              autoFocus
              disabled={loading}
              onKeyPress={(e) => {
                if (e.key === 'Enter' && e.target.value.trim() && !loading) {
                  viewFileWithPasskey(e.target.value);
                }
              }}
              className="border p-2 rounded w-full mb-4 disabled:bg-gray-100"
            />
            <div className="flex gap-2 justify-end">
              <button 
                onClick={() => setShowPasskeyModal(false)}
                disabled={loading}
                className="bg-gray-300 text-gray-800 px-4 py-2 rounded hover:bg-gray-400 transition disabled:bg-gray-200"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  const input = document.getElementById('passkey-input');
                  if (input.value.trim()) {
                    viewFileWithPasskey(input.value);
                  }
                }}
                disabled={loading}
                className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition disabled:bg-gray-400"
              >
                {loading ? 'Loading...' : 'Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OTP Modal */}
      {showOtpModal && (
        <OtpModal 
          fileId={id} 
          onOtpVerified={viewFileWithOtp}
          onClose={() => setShowOtpModal(false)}
          loading={loading}
          passkey={passkey}
        />
      )}
    </div>
  );
}

export default Viewer;


