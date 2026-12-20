import React, { useEffect, useState } from 'react';
import fileService from '../services/fileService';
import authService from '../services/authService';
import DocumentViewerModal from '../components/DocumentViewerModal';
import OtpModal from '../components/OtpModal';

function DownloadManager(){
  const [files,setFiles]=useState([]);
  const [passkeyById, setPasskeyById] = useState({});
  const [viewingFile, setViewingFile] = useState(null);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpAction, setOtpAction] = useState(null); // 'view' or 'download'
  const [selectedFileId, setSelectedFileId] = useState(null);

  const [currentUserEmail, setCurrentUserEmail] = useState('');
  useEffect(()=>{ (async()=>{ try{ const res = await fileService.getSharedFiles(); setFiles(res); }catch(e){ console.error(e); } })(); },[]);
  useEffect(() => {
    (async () => {
      try {
        const p = await authService.getProfile();
        setCurrentUserEmail(p.email || '');
      } catch (e) {
        console.warn('Could not fetch profile', e);
      }
    })();
  }, []);
  
  const handleView = async (file) => {
    const passkey = passkeyById[file.file_id] || '';
    if (!passkey) {
      alert('Please enter a passkey first');
      return;
    }

    // If current user is the owner, bypass OTP and open viewer directly
    if (currentUserEmail && file.owner_email === currentUserEmail) {
      setViewingFile({ id: file.file_id, name: file.originalname, passkey: passkey, otp: null });
      return;
    }

    // Validate access (permissions, time, location, passkey) before showing OTP
    try {
      const coords = await new Promise(resolve => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
          p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 5000 }
        );
      });

      await fileService.validateAccessForOtp(file.file_id, passkey, coords);
      
      // Validation passed - show OTP modal with passkey
      setSelectedFileId(file.file_id);
      setOtpAction('view');
      setShowOtpModal(true);
    } catch (err) {
      const errorMsg = err?.response?.data?.error || err?.message || 'Validation failed';
      alert(errorMsg);
    }
  };

  const handleOtpVerifiedForView = async (otp) => {
    try {
      const file = files.find(f => f.file_id === selectedFileId);
      if (file) {
        setViewingFile({
          id: file.file_id,
          name: file.originalname,
          passkey: passkeyById[file.file_id] || '',
          otp: otp
        });
        // Close OTP modal on successful view (modal closes when viewer opens)
        setShowOtpModal(false);
      }
    } catch (err) {
      console.error('Error verifying OTP for view:', err);
      alert('Failed to verify OTP');
    }
  };

  const download = async (id) => {
    try {
      let passkey = passkeyById[id] || '';
      if (!passkey) {
        alert('Please enter a passkey first');
        return;
      }
      
      // If current user is owner, bypass OTP and download directly
      const file = files.find(f => f.file_id === id);
      if (file && currentUserEmail && file.owner_email === currentUserEmail) {
        const coords = await new Promise(resolve => {
          if (!navigator.geolocation) return resolve(null);
          navigator.geolocation.getCurrentPosition(
            p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
            () => resolve(null),
            { enableHighAccuracy: true, timeout: 5000 }
          );
        });
        await fileService.downloadWithPasskey(id, passkey, coords, null);
        return;
      }

      // Validate access (permissions, time, location, passkey) before showing OTP
      const coords = await new Promise(resolve => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
          p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 5000 }
        );
      });

      await fileService.validateAccessForOtp(id, passkey, coords);
      
      // Validation passed - show OTP modal with passkey
      setSelectedFileId(id);
      setOtpAction('download');
      setShowOtpModal(true);
    } catch (e) {
      const errorMsg = e?.response?.data?.error || e?.message || 'Validation failed';
      alert(errorMsg);
    }
  };

  const handleOtpVerifiedForDownload = async (otp) => {
    try {
      const passkey = passkeyById[selectedFileId] || '';
      const coords = await new Promise(resolve => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
          p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 5000 }
        );
      });
      await fileService.downloadWithPasskey(selectedFileId, passkey, coords, otp);
      // Close OTP modal on successful download
      setShowOtpModal(false);
    } catch (e) {
      try {
        if (e?.response?.data instanceof Blob) {
          const text = await e.response.data.text();
          try {
            const json = JSON.parse(text);
            alert(json.error || 'Failed to download');
          } catch {
            alert(text || 'Failed to download');
          }
        } else {
          alert(e?.response?.data?.error || e?.message || 'Failed to download');
        }
      } catch {
        alert('Failed to download');
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 flex flex-col items-center p-8">
      <div className="w-full max-w-5xl bg-white rounded-3xl shadow-2xl p-8">
        <div className="mb-2">
          <h2 className="text-3xl font-extrabold text-blue-700 tracking-tight">Files Shared With Me</h2>
          <p className="text-gray-600 text-sm mt-1">Preview documents in-app or download if your access allows it.</p>
        </div>
        <div className="mt-4 overflow-x-auto rounded-xl border border-gray-200">
          <table className="min-w-full bg-white">
            <thead className="bg-blue-50">
              <tr>
                <th className="py-3 px-4 text-left font-semibold text-gray-700 whitespace-nowrap w-20">ID</th>
                <th className="py-3 px-4 text-left font-semibold text-gray-700 min-w-[200px]">File Name</th>
                <th className="py-3 px-4 text-left font-semibold text-gray-700 min-w-[150px]">Owner</th>
                <th className="py-3 px-4 text-left font-semibold text-gray-700 whitespace-nowrap w-24">Access</th>
                <th className="py-3 px-4 text-left font-semibold text-gray-700 whitespace-nowrap w-36">Expires</th>
                <th className="py-3 px-4 text-left font-semibold text-gray-700 min-w-[400px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {files.map(f => {
                const expiryDate = f.expiry_time ? new Date(f.expiry_time) : null;
                const isExpired = expiryDate && expiryDate < new Date();
                const timeRemaining = expiryDate ? Math.max(0, expiryDate - new Date()) : null;
                const hoursRemaining = timeRemaining ? Math.floor(timeRemaining / (1000 * 60 * 60)) : null;
                const daysRemaining = hoursRemaining !== null ? Math.floor(hoursRemaining / 24) : null;
                
                return (
                <tr key={f.file_id} className={`hover:bg-blue-50/50 transition ${isExpired ? 'opacity-50' : ''}`}>
                  <td className="py-3 px-4 align-top">{f.file_id}</td>
                  <td className="py-3 px-4 align-top break-all">{f.originalname}</td>
                  <td className="py-3 px-4 align-top break-all">{f.owner_email}</td>
                  <td className="py-3 px-4 align-top"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">{f.role}</span></td>
                  <td className="py-3 px-4 align-top">
                    {expiryDate ? (
                      <div className="flex flex-col">
                        <span className={`text-xs font-medium ${isExpired ? 'text-red-600' : daysRemaining !== null && daysRemaining < 1 ? 'text-orange-600' : 'text-green-600'}`}>
                          {isExpired ? 'Expired' : daysRemaining !== null && daysRemaining < 1 
                            ? `${hoursRemaining}h remaining` 
                            : daysRemaining !== null && daysRemaining < 7
                            ? `${daysRemaining}d remaining`
                            : expiryDate.toLocaleDateString()}
                        </span>
                        <span className="text-xs text-gray-500">{expiryDate.toLocaleString()}</span>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">No expiry</span>
                    )}
                  </td>
                  <td className="py-3 px-4 align-top">
                    {(f.role === 'download' || f.role === 'share') ? (
                      <div className="flex items-center gap-2 flex-wrap min-w-[450px]">
                        <input 
                          type="password" 
                          placeholder="Passkey" 
                          value={passkeyById[f.file_id]||''} 
                          onChange={e=>setPasskeyById({...passkeyById,[f.file_id]:e.target.value})} 
                          className="border border-gray-300 p-1.5 rounded-lg text-sm w-32" 
                        />
                        <button 
                          onClick={() => handleView(f)} 
                          className="bg-indigo-500 text-white px-3 py-1.5 rounded-lg shadow hover:bg-indigo-600 transition text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                        >
                          <span>👁️</span> View
                        </button>
                        <button 
                          onClick={() => download(f.file_id)} 
                          className="bg-green-500 text-white px-3 py-1.5 rounded-lg shadow hover:bg-green-600 transition text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                        >
                          <span>⬇️</span> Download
                        </button>
                        {f.role === 'share' && (
                          <button 
                            onClick={() => {
                              navigator.clipboard.writeText(window.location.origin+`/view/${f.file_id}`);
                              alert('Share link copied to clipboard!');
                            }} 
                            className="bg-yellow-500 text-white px-3 py-1.5 rounded-lg shadow hover:bg-yellow-600 transition text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                          >
                            <span>🔗</span> Share
                          </button>
                        )}
                      </div>
                    ) : f.role === 'read' ? (
                      <div className="flex items-center gap-2 min-w-[280px]">
                        <input 
                          type="password" 
                          placeholder="Passkey" 
                          value={passkeyById[f.file_id]||''} 
                          onChange={e=>setPasskeyById({...passkeyById,[f.file_id]:e.target.value})} 
                          className="border border-gray-300 p-1.5 rounded-lg text-sm w-32" 
                        />
                        <button 
                          onClick={() => handleView(f)} 
                          className="bg-blue-500 text-white px-3 py-1.5 rounded-lg shadow hover:bg-blue-600 transition text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                        >
                          <span>👁️</span> View
                        </button>
                      </div>
                    ) : (
                      <span className="text-gray-400 text-sm">Not allowed</span>
                    )}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* Document Viewer Modal */}
      {viewingFile && (
        <DocumentViewerModal
          fileId={viewingFile.id}
          fileName={viewingFile.name}
          passkey={viewingFile.passkey}
          otp={viewingFile.otp}
          onClose={() => setViewingFile(null)}
        />
      )}

      {/* OTP Modal */}
      {showOtpModal && selectedFileId && (
        <OtpModal 
          fileId={selectedFileId}
          passkey={passkeyById[selectedFileId] || ''}
          onOtpVerified={otpAction === 'view' ? handleOtpVerifiedForView : handleOtpVerifiedForDownload}
          onClose={() => {
            setShowOtpModal(false);
            setSelectedFileId(null);
            setOtpAction(null);
          }}
        />
      )}
    </div>
  );
}
export default DownloadManager;
