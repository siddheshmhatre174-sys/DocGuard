import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import fileService from '../services/fileService';

function AccessManager() {
  const navigate = useNavigate();
  const [ownedFiles, setOwnedFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [accessRules, setAccessRules] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [editFormData, setEditFormData] = useState({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Fetch owned shared files on mount
  useEffect(() => {
    loadOwnedFiles();
  }, []);

  const loadOwnedFiles = async () => {
    try {
      setLoading(true);
      setError('');
      const files = await fileService.getOwnedSharedFiles();
      setOwnedFiles(files);
    } catch (err) {
      console.error('loadOwnedFiles error:', err);
      // If unauthorized, redirect to login
      if (err?.response?.status === 401) {
        navigate('/login');
        return;
      }
      const msg = err?.response?.data?.error || err?.message || 'Failed to load shared files';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const loadAccessRules = async (fileId) => {
    try {
      setLoading(true);
      setError('');
      const rules = await fileService.getFileAccessRules(fileId);
      setAccessRules(rules);
      setSelectedFile(fileId);
    } catch (err) {
      console.error('loadAccessRules error:', err);
      if (err?.response?.status === 401) {
        navigate('/login');
        return;
      }
      const msg = err?.response?.data?.error || err?.message || 'Failed to load access rules';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeAccess = async (ruleId) => {
    if (!window.confirm('Are you sure you want to revoke this access?')) return;
    
    try {
      setLoading(true);
      setError('');
      await fileService.revokeAccess(ruleId);
      setMessage('Access revoked successfully');
      setTimeout(() => setMessage(''), 3000);
      // Reload access rules
      if (selectedFile) loadAccessRules(selectedFile);
    } catch (err) {
      setError('Failed to revoke access');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleEditClick = (rule) => {
    setEditingRule(rule.id);
    setEditFormData({
      role: rule.role,
      expiry_time: rule.expiry_time ? rule.expiry_time.split('T')[0] : '',
      geo_lat: rule.geo_lat || '',
      geo_lon: rule.geo_lon || '',
      geo_radius_m: rule.geo_radius_m || '',
      is_location_restricted: rule.is_location_restricted || false
    });
  };

  const handleUpdateAccess = async (ruleId) => {
    try {
      setLoading(true);
      setError('');
      const updateData = {
        role: editFormData.role,
        expiry_time: editFormData.expiry_time || null,
        geo_lat: editFormData.geo_lat ? parseFloat(editFormData.geo_lat) : null,
        geo_lon: editFormData.geo_lon ? parseFloat(editFormData.geo_lon) : null,
        geo_radius_m: editFormData.geo_radius_m ? parseInt(editFormData.geo_radius_m) : null,
        is_location_restricted: editFormData.is_location_restricted
      };
      await fileService.updateAccess(ruleId, updateData);
      setMessage('Access updated successfully');
      setTimeout(() => setMessage(''), 3000);
      setEditingRule(null);
      // Reload access rules
      if (selectedFile) loadAccessRules(selectedFile);
    } catch (err) {
      setError('Failed to update access');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-4xl font-bold text-blue-700 mb-2">Manage Document Access</h1>
        <p className="text-gray-600 mb-8">Control who has access to your shared documents</p>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">{error}</div>}
        {message && <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg mb-6">{message}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left: List of owned shared files */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-bold text-blue-600 mb-4">Your Shared Files</h2>
            <div className="space-y-3">
              {loading && ownedFiles.length === 0 ? (
                <p className="text-gray-500">Loading...</p>
              ) : ownedFiles.length === 0 ? (
                <p className="text-gray-500">No shared files found</p>
              ) : (
                ownedFiles.map(f => (
                  <button
                    key={f.id}
                    onClick={() => loadAccessRules(f.id)}
                    className={`w-full text-left p-3 rounded-lg border-2 transition ${
                      selectedFile === f.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-blue-300 bg-white'
                    }`}
                  >
                    <div className="font-semibold text-gray-800 truncate">{f.originalname}</div>
                    <div className="text-sm text-gray-600">
                      {f.active_access_count}/{f.access_count} active users
                    </div>
                  </button>
                ))
              )}
            </div>
            <button
              onClick={loadOwnedFiles}
              className="w-full mt-4 bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition"
              disabled={loading}
            >
              Refresh
            </button>
          </div>

          {/* Right: Access rules for selected file */}
          <div className="lg:col-span-2 bg-white rounded-lg shadow-lg p-6">
            {selectedFile ? (
              <>
                <h2 className="text-2xl font-bold text-blue-600 mb-4">Access Rules</h2>
                {accessRules.length === 0 ? (
                  <p className="text-gray-500">No access rules for this file</p>
                ) : (
                  <div className="space-y-4 max-h-[600px] overflow-y-auto">
                    {accessRules.map(rule => (
                      <div key={rule.id} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                        {editingRule === rule.id ? (
                          // Edit form
                          <div className="space-y-3">
                            <div>
                              <label className="block text-sm font-semibold text-gray-700 mb-1">User Email</label>
                              <div className="text-gray-600">{rule.user_email}</div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1">Access Type</label>
                                <select
                                  value={editFormData.role}
                                  onChange={e => setEditFormData({...editFormData, role: e.target.value})}
                                  className="w-full border border-gray-300 p-2 rounded-lg text-sm"
                                >
                                  <option value="read">Read Only</option>
                                  <option value="download">Download</option>
                                  <option value="share">Share</option>
                                  <option value="write">Write</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1">Expiry Date</label>
                                <input
                                  type="date"
                                  value={editFormData.expiry_time}
                                  onChange={e => setEditFormData({...editFormData, expiry_time: e.target.value})}
                                  className="w-full border border-gray-300 p-2 rounded-lg text-sm"
                                />
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={editFormData.is_location_restricted}
                                onChange={e => setEditFormData({...editFormData, is_location_restricted: e.target.checked})}
                                className="w-4 h-4"
                              />
                              <label className="text-sm font-semibold text-gray-700">Restrict by Location</label>
                            </div>
                            {editFormData.is_location_restricted && (
                              <div className="grid grid-cols-3 gap-2 bg-white p-3 rounded-lg">
                                <div>
                                  <label className="text-xs font-semibold text-gray-700 block mb-1">Latitude</label>
                                  <input
                                    type="number"
                                    step="0.0001"
                                    value={editFormData.geo_lat}
                                    onChange={e => setEditFormData({...editFormData, geo_lat: e.target.value})}
                                    placeholder="0.0000"
                                    className="w-full border border-gray-300 p-1.5 rounded text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="text-xs font-semibold text-gray-700 block mb-1">Longitude</label>
                                  <input
                                    type="number"
                                    step="0.0001"
                                    value={editFormData.geo_lon}
                                    onChange={e => setEditFormData({...editFormData, geo_lon: e.target.value})}
                                    placeholder="0.0000"
                                    className="w-full border border-gray-300 p-1.5 rounded text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="text-xs font-semibold text-gray-700 block mb-1">Radius (m)</label>
                                  <input
                                    type="number"
                                    min="10"
                                    value={editFormData.geo_radius_m}
                                    onChange={e => setEditFormData({...editFormData, geo_radius_m: e.target.value})}
                                    placeholder="1000"
                                    className="w-full border border-gray-300 p-1.5 rounded text-xs"
                                  />
                                </div>
                              </div>
                            )}
                            <div className="flex gap-2 pt-3 border-t">
                              <button
                                onClick={() => handleUpdateAccess(rule.id)}
                                className="flex-1 bg-green-500 text-white px-3 py-2 rounded-lg hover:bg-green-600 transition text-sm font-medium"
                                disabled={loading}
                              >
                                Save
                              </button>
                              <button
                                onClick={() => setEditingRule(null)}
                                className="flex-1 bg-gray-400 text-white px-3 py-2 rounded-lg hover:bg-gray-500 transition text-sm font-medium"
                                disabled={loading}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          // View mode
                          <div>
                            <div className="flex justify-between items-start mb-3">
                              <div>
                                <div className="font-semibold text-gray-800">{rule.user_email}</div>
                                <div className="text-sm text-gray-600">
                                  <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                                    rule.status === 'active' 
                                      ? 'bg-green-100 text-green-800' 
                                      : 'bg-red-100 text-red-800'
                                  }`}>
                                    {rule.status}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-3">
                              <div>
                                <span className="font-semibold">Access Type:</span> {rule.role}
                              </div>
                              <div>
                                <span className="font-semibold">Expiry:</span> {rule.expiry_time ? new Date(rule.expiry_time).toLocaleDateString() : 'Never'}
                              </div>
                              {rule.is_location_restricted && (
                                <div className="col-span-2">
                                  <span className="font-semibold">Location:</span> ({rule.geo_lat ? parseFloat(rule.geo_lat).toFixed(4) : 'N/A'}, {rule.geo_lon ? parseFloat(rule.geo_lon).toFixed(4) : 'N/A'}) within {rule.geo_radius_m}m
                                </div>
                              )}
                            </div>
                            <div className="flex gap-2 pt-3 border-t">
                              <button
                                onClick={() => handleEditClick(rule)}
                                className="flex-1 bg-blue-500 text-white px-3 py-2 rounded-lg hover:bg-blue-600 transition text-sm font-medium"
                                disabled={loading}
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleRevokeAccess(rule.id)}
                                className="flex-1 bg-red-500 text-white px-3 py-2 rounded-lg hover:bg-red-600 transition text-sm font-medium"
                                disabled={loading}
                              >
                                Revoke
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="text-center text-gray-500 py-12">
                <p className="text-lg">Select a file to view and manage access rules</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AccessManager;
