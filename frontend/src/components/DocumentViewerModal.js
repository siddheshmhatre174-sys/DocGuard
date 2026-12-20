import React, { useState, useEffect } from 'react';
import fileService from '../services/fileService';

function DocumentViewerModal({ fileId, fileName, passkey, otp, onClose }) {
  const [blobUrl, setBlobUrl] = useState('');
  const [contentType, setContentType] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!fileId) return;
    setError('');
    setBlobUrl('');
    setContentType('');

    if (!passkey) {
      setError('Passkey required to view this file.');
      return;
    }
    viewFile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileId, passkey, otp]);

  useEffect(() => {
    return () => {
      if (blobUrl) {
        window.URL.revokeObjectURL(blobUrl);
      }
    };
  }, [blobUrl]);

  const getCurrentCoords = () => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 7000 }
      );
    });
  };

  const parseApiError = async (err) => {
    let msg = 'Failed to view file';
    try {
      if (err?.response?.data) {
        const data = err.response.data;
        if (data instanceof Blob) {
          const text = await data.text();
          try {
            const json = JSON.parse(text || '{}');
            msg = json.error || json.reason || text || msg;
          } catch {
            msg = text || msg;
          }
        } else if (typeof data === 'string') {
          msg = data;
        } else if (typeof data === 'object') {
          msg = data.error || data.reason || data.message || msg;
        }
      } else if (err?.message) {
        msg = err.message;
      }
    } catch (e) {
      msg = err?.message || 'Failed to view file';
    }
    return msg;
  };

  const viewFile = async () => {
    setError('');
    setBlobUrl('');
    setLoading(true);
    try {
      const coords = await getCurrentCoords();
      const res = await fileService.viewFile(fileId, passkey, coords, otp);
      if (!res || !res.data) {
        throw new Error('No file content returned from server');
      }
      const ct = res.headers['content-type'] || 'application/octet-stream';
      setContentType(ct);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: ct }));
      setBlobUrl(url);
      setError('');
    } catch (err) {
      const errMsg = await parseApiError(err);
      setError(errMsg || 'Failed to view file');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        <div className="flex justify-between items-center p-6 border-b border-gray-200">
          <h3 className="text-xl font-bold text-gray-800 truncate">{fileName}</h3>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl font-light"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-auto p-6">
          {loading && (
            <div className="flex items-center justify-center h-full">
              <div className="text-gray-600">Loading document...</div>
            </div>
          )}

          {error && !blobUrl && (
            <div className="text-red-600 text-center py-4 bg-red-50 rounded-lg">{error}</div>
          )}

          {blobUrl && contentType.startsWith('application/pdf') && (
            <iframe
              src={`${blobUrl}#toolbar=0&navpanes=0&scrollbar=0`}
              title="PDF Preview"
              className="w-full h-full border-none"
              style={{ minHeight: '500px' }}
            >
              <div className="w-full h-full flex items-center justify-center p-4 text-center text-gray-500">
                <p>
                  PDF preview cannot be displayed in your browser.
                  <a href={blobUrl} target="_blank" rel="noreferrer" className="text-blue-600 underline">
                    Open in new tab
                  </a>
                </p>
              </div>
            </iframe>
          )}

          {blobUrl && contentType.startsWith('image/') && (
            <div className="w-full h-full flex items-center justify-center bg-gray-50">
              <img src={blobUrl} alt="preview" className="max-w-full max-h-full object-contain" />
            </div>
          )}

          {blobUrl && !contentType.startsWith('application/pdf') && !contentType.startsWith('image/') && (
            <div className="text-gray-700 text-center py-8">
              File preview not supported in modal. <a className="text-blue-600 underline" href={blobUrl} target="_blank" rel="noreferrer">Open in new tab</a>
            </div>
          )}

          {!blobUrl && !error && !loading && (
            <div className="text-gray-500 text-center py-8">No document loaded</div>
          )}
        </div>

        <div className="flex justify-between items-center p-4 border-t border-gray-200">
          <small className="text-xs text-gray-500">Tip: use Passkey + OTP for secure access.</small>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default DocumentViewerModal;
