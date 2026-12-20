import React, { useEffect, useState } from 'react';
import axios from 'axios';
import adminService from '../services/adminService';
import { BarChart, LineChart, PieChart } from '../components/Charts';
import authService from '../services/authService';

export default function AdminDashboard() {
  const [mode, setMode] = useState('local');
  const [loadingMode, setLoadingMode] = useState(true);
  const [changing, setChanging] = useState(false);
  const [storageStats, setStorageStats] = useState(null);

  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  const [evaluationResults, setEvaluationResults] = useState([]);
  const [evaluationLoading, setEvaluationLoading] = useState(false);
  const [serverAnomalies, setServerAnomalies] = useState([]);
  const [suspiciousActivities, setSuspiciousActivities] = useState([]);

  // Feature-specific metrics
  const [encryptionMetrics, setEncryptionMetrics] = useState(null);
  const [geofencingMetrics, setGeofencingMetrics] = useState(null);
  const [watermarkingMetrics, setWatermarkingMetrics] = useState(null);
  const [signatureMetrics, setSignatureMetrics] = useState(null);
  const [healthScore, setHealthScore] = useState(null);
  const [drilldownData, setDrilldownData] = useState(null);
  const [drilldownVisible, setDrilldownVisible] = useState(false);
  
  // Evaluation performance data
  const [performanceData, setPerformanceData] = useState(null);
  const [performanceLoading, setPerformanceLoading] = useState(false);
  const [selectedTab, setSelectedTab] = useState('dashboard');

  const [documentsLoaded, setDocumentsLoaded] = useState(false);
  const [evaluationSummary, setEvaluationSummary] = useState(null);
  const [evaluationTimeseries, setEvaluationTimeseries] = useState([]);
  const [selectedEvaluationMetric, setSelectedEvaluationMetric] = useState('');
  const [evaluationDays, setEvaluationDays] = useState(7);

  // Document management state
  const [documents, setDocuments] = useState([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [documentDetails, setDocumentDetails] = useState(null);
  const [verifyingDocument, setVerifyingDocument] = useState(null);
  const [documentVerificationResults, setDocumentVerificationResults] = useState(null);
  const [verificationLoading, setVerificationLoading] = useState(false);

  // User management state
  const [showUserForm, setShowUserForm] = useState(false);
  const [userFormMode, setUserFormMode] = useState('create'); // create, edit
  const [formData, setFormData] = useState({ email: '', password: '', role: 'user' });
  const [editingUser, setEditingUser] = useState(null);
  const [formLoading, setFormLoading] = useState(false);

  const getToken = () => {
    try {
      if (authService && typeof authService.getToken === 'function') return authService.getToken();
      if (authService && authService.default && typeof authService.default.getToken === 'function') return authService.default.getToken();
    } catch (e) {}
    return localStorage.getItem('token');
  };

  const token = getToken();
  const API = process.env.REACT_APP_API_BASE || '';
  const authHeader = { headers: { Authorization: `Bearer ${token}` } };

  const formatAcceptableDate = (dateValue) => {
    if (!dateValue) return '-';
    const d = new Date(dateValue);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleString();
  };

  const formatAcceptableDateShort = (dateValue) => {
    if (!dateValue) return '-';
    const d = new Date(dateValue);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString();
  };

  // ==================== SUSPICIOUS ACTIVITY DETECTION ====================
  const detectSuspiciousActivities = (logsData) => {
    const suspicious = [];
    const activityMap = {};

    // Track failed logins and access attempts per user
    logsData.forEach(log => {
      const key = log.user_email || 'unknown';
      if (!activityMap[key]) {
        activityMap[key] = { failed_logins: 0, failed_access: 0, downloads: 0, actions: [] };
      }
      
      activityMap[key].actions.push(log);

      // Count failed login attempts
      if (log.action?.includes('login') && log.action?.includes('failed')) {
        activityMap[key].failed_logins++;
      }
      // Count failed access attempts
      if (log.action?.includes('access denied') || log.action?.includes('unauthorized')) {
        activityMap[key].failed_access++;
      }
      // Count downloads
      if (log.action?.includes('download')) {
        activityMap[key].downloads++;
      }
    });

    // Generate suspicious activity alerts
    Object.entries(activityMap).forEach(([user, activity]) => {
      // Alert: More than 5 failed login attempts in one session
      if (activity.failed_logins > 5) {
        suspicious.push({
          type: 'BRUTE_FORCE_LOGIN',
          severity: 'CRITICAL',
          user,
          details: `${activity.failed_logins} failed login attempts detected`,
          timestamp: new Date(),
          count: activity.failed_logins
        });
      }

      // Alert: More than 3 failed access attempts
      if (activity.failed_access > 3) {
        suspicious.push({
          type: 'UNAUTHORIZED_ACCESS',
          severity: 'HIGH',
          user,
          details: `${activity.failed_access} unauthorized access attempts`,
          timestamp: new Date(),
          count: activity.failed_access
        });
      }

      // Alert: Unusual download activity (more than 20 downloads in short time)
      if (activity.downloads > 20) {
        suspicious.push({
          type: 'BULK_DOWNLOAD',
          severity: 'MEDIUM',
          user,
          details: `Unusual bulk download activity: ${activity.downloads} downloads`,
          timestamp: new Date(),
          count: activity.downloads
        });
      }
    });

    return suspicious;
  };

  // Data Fetching Logic (Maintaining original flow)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const r = await adminService.getStorageMode(token).catch(() => ({ mode: 'local' }));
        if (mounted) setMode(r.mode || 'local');
        
        await Promise.all([fetchUsers(), fetchLogs(), fetchFeedbacks(), fetchEvaluations()]);
        // Evaluation and feature metrics are refreshed together by fetchEvaluations.
        
        // Load storage stats
        const stats = await adminService.getStorageStats(token).catch(() => null);
        if (mounted && stats) setStorageStats(stats);
        
        if (mounted) setLoadingMode(false);
      } finally {
        if (mounted) setLoadingMode(false);
      }
    })();
    return () => { mounted = false; };
  }, [token]);

  // Real-time polling
  useEffect(() => {
    const id = setInterval(() => {
      fetchLogs();
      fetchAnomalies();
    }, 12000);
    return () => clearInterval(id);
  }, [token]);

  // Update suspicious activities when logs change
  useEffect(() => {
    if (logs.length > 0) {
      const suspicious = detectSuspiciousActivities(logs);
      setSuspiciousActivities(suspicious);
    }
  }, [logs]);

  // Auto-load data for the active tab
  useEffect(() => {
    if (!token) return;
    if (selectedTab === 'documents' && !documentsLoaded) {
      fetchDocuments();
    }
    if (selectedTab === 'evaluations') {
      fetchEvaluations();
      const refreshId = setInterval(() => {
        fetchEvaluations();
      }, 15000);
      return () => clearInterval(refreshId);
    }
  }, [selectedTab, token, documentsLoaded]);

  const fetchUsers = async () => {
    try {
      const res = await adminService.getUsers(token);
      setUsers(res.users || res || []);
    } catch (e) { setUsers([]); }
  };

  const fetchLogs = async () => {
    try {
      const res = await adminService.getLogs(token);
      setLogs(res.logs || res || []);
    } catch (e) { setLogs([]); }
  };

  const fetchFeedbacks = async () => {
    try {
      const res = await adminService.getFeedbacks(token);
      setFeedbacks(res.feedbacks || res || []);
    } catch (e) { setFeedbacks([]); }
  };

  const fetchAnomalies = async () => {
    try {
      const res = await adminService.getAnomalies(token);
      setServerAnomalies(res.anomalies || []);
    } catch (e) { setServerAnomalies([]); }
  };

  const fetchEvaluationSummary = async (metricOverride, daysOverride) => {
    try {
      const days = daysOverride || evaluationDays;
      const summary = await adminService.getEvaluationSummary(token, days);
      setEvaluationSummary(summary || null);
      const metrics = summary?.metrics || [];
      const preferredMetric = metricOverride || selectedEvaluationMetric;
      const activeMetric = metrics.some(item => item.metric_key === preferredMetric)
        ? preferredMetric
        : (metrics[0]?.metric_key || '');
      if (activeMetric) {
        setSelectedEvaluationMetric(activeMetric);
        const ts = await adminService.getEvaluationTimeseries(activeMetric, days, token);
        setEvaluationTimeseries(ts.timeseries || []);
      } else {
        setSelectedEvaluationMetric(metrics[0]?.metric_key || '');
        setEvaluationTimeseries([]);
      }
    } catch (error) {
      console.error('Get evaluation summary error', error);
      setEvaluationSummary(null);
      setEvaluationTimeseries([]);
    }
  };

  const fetchEvaluations = async () => {
    setEvaluationLoading(true);
    try {
      const res = await adminService.getEvaluations(token);
      const rows = res.results || res || [];
      setEvaluationResults(rows);
      await Promise.all([fetchEvaluationSummary(), fetchFeatureMetrics()]);
    } catch (error) {
      console.error('Get evaluations error', error);
      setEvaluationResults([]);
      setEvaluationSummary(null);
      setEvaluationTimeseries([]);
    } finally {
      setEvaluationLoading(false);
    }
  };

  const fetchFeatureMetrics = async () => {
    try {
      const [enc, geo, water, sig, health] = await Promise.all([
        adminService.getEncryptionMetrics(token).catch(() => null),
        adminService.getGeofencingMetrics(token).catch(() => null),
        adminService.getWatermarkingMetrics(token).catch(() => null),
        adminService.getSignatureMetrics(token).catch(() => null),
        adminService.getHealthScore(token).catch(() => null)
      ]);
      setEncryptionMetrics(enc);
      setGeofencingMetrics(geo);
      setWatermarkingMetrics(water);
      setSignatureMetrics(sig);
      setHealthScore(health);
    } catch (error) { console.error('Metrics fetch error', error); }
  };

  // ==================== USER MANAGEMENT FUNCTIONS ====================
  const handleAddUser = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      if (userFormMode === 'edit' && editingUser) {
        await adminService.updateUser(editingUser.id, formData, token);
        alert('User updated successfully');
      } else {
        const result = await adminService.createUser(formData, token);
        alert('User created successfully');
      }
      setShowUserForm(false);
      setFormData({ name: '', email: '', password: '', role: 'user' });
      setEditingUser(null);
      setUserFormMode('create');
      await fetchUsers();
    } catch (error) {
      alert(`Error: ${error.response?.data?.error || error.message}`);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      try {
        await adminService.deleteUser(userId, token);
        alert('User deleted successfully');
        await fetchUsers();
      } catch (error) {
        alert(`Error: ${error.response?.data?.error || error.message}`);
      }
    }
  };

  const openEditUserForm = (user) => {
    setEditingUser(user);
    setUserFormMode('edit');
    setFormData({ name: user.name || '', email: user.email, password: '', role: user.role || 'user' });
    setShowUserForm(true);
  };

  // ==================== STORAGE MODE TOGGLE ====================
  const handleStorageModeToggle = async () => {
    const newMode = mode === 'local' ? 'azure' : 'local';
    setChanging(true);
    try {
      const response = await adminService.setStorageMode(newMode, token);
      setMode(newMode);
      alert(`Storage mode changed to ${newMode.toUpperCase()} successfully!`);
      // Refresh storage stats
      const stats = await adminService.getStorageStats(token).catch(() => null);
      if (stats) setStorageStats(stats);
    } catch (error) {
      alert(`Error: ${error.response?.data?.error || error.message}`);
    } finally {
      setChanging(false);
    }
  };

  // ==================== DOCUMENT VERIFICATION ====================
  const fetchDocuments = async () => {
    setDocumentsLoading(true);
    try {
      const res = await adminService.getAllDocuments(token);
      const docs = res.documents || res || [];
      setDocuments(docs);
      setDocumentsLoaded(true);
    } catch (error) {
      console.error('Error loading documents:', error);
      alert('Failed to load documents');
      setDocuments([]);
      setDocumentsLoaded(false);
    } finally {
      setDocumentsLoading(false);
    }
  };

  const loadAllDocuments = async () => {
    await fetchDocuments();
  };

  const verifyDocumentSignature = async (documentId) => {
    const passkey = window.prompt('Enter the document passkey to verify its cryptographic signature:');
    if (!passkey) return;
    setVerifyingDocument(documentId);
    setVerificationLoading(true);
    try {
      const res = await adminService.verifyDocumentAuthenticity(documentId, token, passkey);
      const verification = res.verification || {};
      setDocumentVerificationResults({
        documentId,
        verified: verification.isValid || false,
        signature: res.signature || {
          hash: verification.signatureHash || null,
          algorithm: verification.signatureAlgorithm || null
        },
        verification,
        timestamp: res.verifiedAt || new Date().toISOString(),
        details: res
      });
    } catch (error) {
      setDocumentVerificationResults({
        documentId,
        verified: false,
        error: error.response?.data?.error || error.message
      });
    } finally {
      setVerificationLoading(false);
      setVerifyingDocument(null);
    }
  };

  const viewDocumentDetails = async (documentId) => {
    try {
      const res = await adminService.getDocumentDetails(documentId, token);
      const doc = res.document || res;
      setSelectedDocument(documentId);
      setDocumentDetails(doc);
    } catch (error) {
      console.error('Error loading document details:', error);
      alert('Failed to load document details');
    }
  };

  // Drilldown Logic (Restored missing part)
  const openDrilldown = async (metric_key, feature_name) => {
    setDrilldownVisible(true);
    setDrilldownData({ metric_key, feature_name, rows: [], loading: true, error: null });
    try {
      const res = await axios.get(`${API}/admin/metrics/${metric_key}/drilldown`, authHeader);
      setDrilldownData(prev => ({ 
        ...prev, 
        loading: false, 
        rows: res.data.rows || [],
        count: res.data.count || 0 
      }));
    } catch (e) {
      setDrilldownData(prev => ({ 
        ...prev, 
        loading: false, 
        error: "Failed to fetch detailed metrics." 
      }));
    }
  };

  // UI Components
  return (
    <div className="p-6 max-w-7xl mx-auto bg-gray-50 min-h-screen">
      <header className="flex justify-between items-start mb-6 bg-white p-6 rounded shadow-lg">
        <div>
          <h1 className="text-4xl font-bold text-gray-800">Admin Dashboard</h1>
          <p className="text-sm text-gray-500">System Monitoring, Control & Document Management</p>
        </div>
        <div className="text-right">
          <div className="text-sm mb-4">
            <span className="font-semibold">Storage Mode:</span> 
            <span className={`ml-2 px-3 py-1 rounded font-bold ${mode === 'azure' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
              {mode.toUpperCase()}
            </span>
          </div>
          <button
            onClick={handleStorageModeToggle}
            disabled={changing}
            className={`px-4 py-2 rounded font-semibold transition ${changing ? 'bg-gray-300 cursor-not-allowed' : 'bg-purple-600 text-white hover:bg-purple-700'}`}
          >
            {changing ? 'Switching...' : `Switch to ${mode === 'local' ? 'Azure' : 'Local'}`}
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 bg-white p-4 rounded shadow flex-wrap">
        {['dashboard', 'users', 'documents', 'suspicions', 'evaluations'].map(tab => (
          <button 
            key={tab} 
            onClick={() => setSelectedTab(tab)}
            className={`px-4 py-2 rounded font-semibold transition ${
              selectedTab === tab 
                ? 'bg-blue-600 text-white' 
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            {tab === 'dashboard' && '📊 Dashboard'}
            {tab === 'users' && '👥 Users'}
            {tab === 'documents' && '📄 Documents'}
            {tab === 'suspicions' && '⚠️ Suspicious Activity'}
            {tab === 'evaluations' && '📈 Evaluations'}
          </button>
        ))}
      </div>

      {/* ==================== DASHBOARD TAB ==================== */}
      {selectedTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded shadow border-l-4 border-blue-500">
              <div className="text-2xl font-bold text-blue-600">{users.length}</div>
              <div className="text-sm text-gray-600">Total Users</div>
            </div>
            <div className="bg-white p-4 rounded shadow border-l-4 border-green-500">
              <div className="text-2xl font-bold text-green-600">{logs.length}</div>
              <div className="text-sm text-gray-600">Activity Logs</div>
            </div>
            <div className="bg-white p-4 rounded shadow border-l-4 border-purple-500">
              <div className="text-2xl font-bold text-purple-600">{documents.length}</div>
              <div className="text-sm text-gray-600">Documents</div>
            </div>
            <div className="bg-white p-4 rounded shadow border-l-4 border-red-500">
              <div className="text-2xl font-bold text-red-600">{suspiciousActivities.length}</div>
              <div className="text-sm text-gray-600">Suspicious Activities</div>
            </div>
          </div>
          
          <div className="bg-white p-6 rounded shadow">
            <h2 className="text-xl font-semibold mb-4">📋 Recent Activity Logs</h2>
            <div className="max-h-96 overflow-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-100 border-b">
                  <tr>
                    <th className="p-2 text-left">User</th>
                    <th className="p-2 text-left">Action</th>
                    <th className="p-2 text-left">Status</th>
                    <th className="p-2 text-left">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.slice(0, 20).map((log, i) => (
                    <tr key={i} className="border-b hover:bg-gray-50">
                      <td className="p-2 font-medium">{log.user_email || 'System'}</td>
                      <td className="p-2 text-gray-700">{log.action}</td>
                      <td className="p-2"><span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">Success</span></td>
                      <td className="p-2 text-gray-500 text-xs">{new Date(log.timestamp || log.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== USERS TAB ==================== */}
      {selectedTab === 'users' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded shadow">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold">👥 User Management</h2>
              <button
                onClick={() => {
                  setShowUserForm(true);
                  setUserFormMode('create');
                  setFormData({ name: '', email: '', password: '', role: 'user' });
                  setEditingUser(null);
                }}
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 font-semibold"
              >
                + Add New User
              </button>
            </div>

            {showUserForm && (
              <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded">
                <h3 className="font-semibold mb-4">{userFormMode === 'create' ? 'Create New User' : 'Edit User'}</h3>
                <form onSubmit={handleAddUser} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Name</label>
                    <input
                      type="text"
                      value={formData.name || ''}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full border rounded px-3 py-2"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full border rounded px-3 py-2"
                      required
                      disabled={userFormMode === 'edit'}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Password {userFormMode === 'edit' && '(leave blank to keep)'}</label>
                    <input
                      type="password"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="w-full border rounded px-3 py-2"
                      required={userFormMode === 'create'}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Role</label>
                    <select
                      value={formData.role}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                      className="w-full border rounded px-3 py-2"
                    >
                      <option value="user">User</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <div className="flex gap-4">
                    <button
                      type="submit"
                      disabled={formLoading}
                      className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400"
                    >
                      {formLoading ? 'Processing...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowUserForm(false)}
                      className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="bg-gray-100 border-b-2">
                  <tr>
                    <th className="p-3 text-left">Name</th>
                    <th className="p-3 text-left">Email</th>
                    <th className="p-3 text-left">Role</th>
                    <th className="p-3 text-left">Created</th>
                    <th className="p-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id} className="border-b hover:bg-gray-50">
                      <td className="p-3 font-medium">{user.name || '-'}</td>
                      <td className="p-3 font-medium">{user.email}</td>
                      <td className="p-3">
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${
                          user.role === 'admin' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'
                        }`}>
                          {user.role || 'user'}
                        </span>
                      </td>
                      <td className="p-3 text-gray-600 text-xs">{new Date(user.created_at).toLocaleDateString()}</td>
                      <td className="p-3 text-center space-x-2">
                        <button
                          onClick={() => openEditUserForm(user)}
                          className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-xs"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteUser(user.id)}
                          className="px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600 text-xs"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== DOCUMENTS TAB ==================== */}
      {selectedTab === 'documents' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded shadow">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold">📄 Document Authentication & Tracking</h2>
              <button
                onClick={loadAllDocuments}
                disabled={documentsLoading}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400"
              >
                {documentsLoading ? 'Loading...' : 'Load Documents'}
              </button>
            </div>

            {documents.length > 0 ? (
              <div className="overflow-x-auto mb-6">
                <table className="w-full text-sm border-collapse">
                  <thead className="bg-gray-100 border-b-2">
                    <tr>
                      <th className="p-3 text-left">Document Name</th>
                      <th className="p-3 text-left">Owner</th>
                      <th className="p-3 text-left">Uploaded</th>
                      <th className="p-3 text-left">Size</th>
                      <th className="p-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {documents.map((doc) => (
                      <tr key={doc.id} className="border-b hover:bg-gray-50">
                        <td className="p-3 font-medium">{doc.filename || doc.originalname || doc.name || '-'}</td>
                        <td className="p-3 text-gray-700">{doc.owner_email || doc.owner_name || doc.uploaded_by || '-'}</td>
                        <td className="p-3 text-gray-600 text-xs">{formatAcceptableDateShort(doc.uploaded_at || doc.created_at || doc.upload_date)}</td>
                        <td className="p-3 text-gray-600 text-xs">{doc.file_size_bytes ? `${(doc.file_size_bytes / 1024).toFixed(2)} KB` : (doc.file_size ? `${(doc.file_size / 1024).toFixed(2)} KB` : '-')}</td>
                        <td className="p-3 text-center space-x-2">
                          <button
                            onClick={() => viewDocumentDetails(doc.id)}
                            className="px-3 py-1 bg-green-500 text-white rounded hover:bg-green-600 text-xs"
                          >
                            View Details
                          </button>
                          <button
                            onClick={() => verifyDocumentSignature(doc.id)}
                            disabled={verifyingDocument === doc.id}
                            className="px-3 py-1 bg-purple-500 text-white rounded hover:bg-purple-600 text-xs disabled:bg-gray-400"
                          >
                            {verifyingDocument === doc.id ? 'Verifying...' : 'Verify'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-6 text-center text-gray-600 border border-dashed border-gray-300 rounded">
                {documentsLoading ? 'Loading documents…' : 'No documents loaded. Click "Load Documents" button above to fetch.'}
              </div>
            )}

            {selectedDocument && documentDetails && (
              <div className="p-4 bg-green-50 border border-green-200 rounded mb-6">
                <h3 className="font-semibold text-lg mb-4">📋 Document Details</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-semibold">File Name:</span>
                    <p className="text-gray-700">{documentDetails.filename || documentDetails.name}</p>
                  </div>
                  <div>
                    <span className="font-semibold">Owner:</span>
                    <p className="text-gray-700">{documentDetails.owner_email || documentDetails.uploaded_by}</p>
                  </div>
                  <div>
                    <span className="font-semibold">File Size:</span>
                    <p className="text-gray-700">{documentDetails.file_size_bytes ? `${(documentDetails.file_size_bytes / 1024).toFixed(2)} KB` : (documentDetails.file_size ? `${(documentDetails.file_size / 1024).toFixed(2)} KB` : '-')}</p>
                  </div>
                  <div>
                    <span className="font-semibold">Upload Date:</span>
                    <p className="text-gray-700">{formatAcceptableDate(documentDetails.uploaded_at || documentDetails.created_at || documentDetails.upload_date)}</p>
                  </div>
                  <div>
                    <span className="font-semibold">MIME Type:</span>
                    <p className="text-gray-700">{documentDetails.mime_type || 'application/octet-stream'}</p>
                  </div>
                  <div>
                    <span className="font-semibold">Status:</span>
                    <p className="text-gray-700 font-semibold text-green-600">Active</p>
                  </div>
                </div>
              </div>
            )}

            {documentVerificationResults && (
              <div className={`p-4 rounded border ${documentVerificationResults.verified ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                <h3 className="font-semibold text-lg mb-4">
                  ✓ Digital Signature Verification Results
                </h3>
                <div className="space-y-3 text-sm">
                  <div>
                    <span className="font-semibold">Status:</span>
                    <p className={`font-bold ${documentVerificationResults.verified ? 'text-green-700' : 'text-red-700'}`}>
                      {documentVerificationResults.verified ? '✓ Signature Valid' : '✗ Signature Invalid or Not Found'}
                    </p>
                  </div>
                  {documentVerificationResults.signature && (
                    <>
                      <div>
                        <span className="font-semibold">Signature Hash:</span>
                        <p className="text-gray-700 break-all">{documentVerificationResults.signature.hash || documentVerificationResults.signature.id || '-'}</p>
                      </div>
                      <div>
                        <span className="font-semibold">Algorithm:</span>
                        <p className="text-gray-700">{documentVerificationResults.signature.algorithm || '-'}</p>
                      </div>
                      <div>
                        <span className="font-semibold">Created At:</span>
                        <p className="text-gray-700">{documentVerificationResults.signature.createdAt ? new Date(documentVerificationResults.signature.createdAt).toLocaleString() : '-'}</p>
                      </div>
                    </>
                  )}
                  {documentVerificationResults.error && (
                    <div className="text-red-700 font-semibold">
                      Error: {documentVerificationResults.error}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== SUSPICIOUS ACTIVITY TAB ==================== */}
      {selectedTab === 'suspicions' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded shadow">
            <h2 className="text-xl font-semibold mb-4">⚠️ Suspicious Activity Report</h2>
            
            {suspiciousActivities.length === 0 ? (
              <div className="p-6 text-center bg-green-50 border border-green-200 rounded">
                <p className="text-green-700 font-semibold">✓ No suspicious activities detected</p>
              </div>
            ) : (
              <div className="space-y-4">
                {suspiciousActivities.map((activity, idx) => {
                  const severityColor = {
                    'CRITICAL': 'bg-red-50 border-red-200 border-l-4 border-l-red-600',
                    'HIGH': 'bg-orange-50 border-orange-200 border-l-4 border-l-orange-600',
                    'MEDIUM': 'bg-yellow-50 border-yellow-200 border-l-4 border-l-yellow-600'
                  }[activity.severity] || 'bg-gray-50';

                  const severityBadge = {
                    'CRITICAL': 'bg-red-600 text-white',
                    'HIGH': 'bg-orange-600 text-white',
                    'MEDIUM': 'bg-yellow-600 text-white'
                  }[activity.severity] || 'bg-gray-600 text-white';

                  return (
                    <div key={idx} className={`p-4 rounded ${severityColor}`}>
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <span className={`px-3 py-1 rounded text-xs font-bold ${severityBadge}`}>
                              {activity.severity}
                            </span>
                            <span className="font-semibold text-lg">{activity.type}</span>
                          </div>
                          <p className="text-gray-700 mb-2"><strong>User:</strong> {activity.user}</p>
                          <p className="text-gray-700 mb-2"><strong>Details:</strong> {activity.details}</p>
                          <p className="text-gray-500 text-xs"><strong>Detected:</strong> {activity.timestamp.toLocaleString()}</p>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-red-700">{activity.count}</div>
                          <div className="text-xs text-gray-600">attempts</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded">
              <h3 className="font-semibold mb-2">📊 Activity Analysis Summary</h3>
              <ul className="text-sm space-y-1 text-gray-700">
                <li>• Total Suspicious Activities: <strong>{suspiciousActivities.length}</strong></li>
                <li>• Critical Alerts: <strong>{suspiciousActivities.filter(a => a.severity === 'CRITICAL').length}</strong></li>
                <li>• High Priority Alerts: <strong>{suspiciousActivities.filter(a => a.severity === 'HIGH').length}</strong></li>
                <li>• Medium Priority Alerts: <strong>{suspiciousActivities.filter(a => a.severity === 'MEDIUM').length}</strong></li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ==================== EVALUATIONS TAB ==================== */}
      {selectedTab === 'evaluations' && (
        <div className="space-y-6">
          {healthScore && (
            <div className="bg-gradient-to-r from-blue-600 to-blue-800 text-white p-8 rounded-lg shadow-lg">
              <h2 className="text-3xl font-bold mb-2">🛡️ Security Health Score</h2>
              <div className="flex items-center gap-6">
                <div className="text-6xl font-bold">{healthScore.healthScore}%</div>
                <div className="text-lg">
                  <p>Overall System Security</p>
                  <p className="text-sm opacity-90">{healthScore.status || 'Monitoring active'}</p>
                </div>
              </div>
            </div>
          )}

          {evaluationSummary && (
            <div className="bg-white p-6 rounded shadow border border-gray-200">
              <h3 className="text-xl font-semibold mb-4">📊 Evaluation Summary (Last 7 Days)</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-blue-50 p-4 rounded-md">
                  <div className="text-xs text-gray-500">Metrics Reported</div>
                  <div className="text-2xl font-bold text-blue-700">{evaluationSummary.metrics?.length ?? 0}</div>
                </div>
                <div className="bg-green-50 p-4 rounded-md">
                  <div className="text-xs text-gray-500">Total Logs</div>
                  <div className="text-2xl font-bold text-green-700">{evaluationSummary.logStats?.total_logs ?? 0}</div>
                </div>
                <div className="bg-yellow-50 p-4 rounded-md">
                  <div className="text-xs text-gray-500">Suspicious Logs</div>
                  <div className="text-2xl font-bold text-yellow-700">{evaluationSummary.logStats?.suspicious_count ?? 0}</div>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white p-6 rounded shadow">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="text-xl font-semibold">📈 Evaluation Time Series</h3>
              <div className="flex flex-wrap gap-2">
                <select
                  aria-label="Evaluation metric"
                  className="border rounded px-3 py-2"
                  value={selectedEvaluationMetric}
                  onChange={async (event) => {
                    const metric = event.target.value;
                    setSelectedEvaluationMetric(metric);
                    if (metric) {
                      const result = await adminService.getEvaluationTimeseries(metric, evaluationDays, token);
                      setEvaluationTimeseries(result.timeseries || []);
                    } else setEvaluationTimeseries([]);
                  }}
                >
                  <option value="">Select a metric</option>
                  {(evaluationSummary?.metrics || []).map(item => (
                    <option key={item.metric_key} value={item.metric_key}>{item.metric_key}</option>
                  ))}
                </select>
                <select
                  aria-label="Evaluation date range"
                  className="border rounded px-3 py-2"
                  value={evaluationDays}
                  onChange={async (event) => {
                    const days = Number(event.target.value);
                    setEvaluationDays(days);
                    await fetchEvaluationSummary(selectedEvaluationMetric, days);
                  }}
                >
                  <option value={7}>Last 7 days</option>
                  <option value={30}>Last 30 days</option>
                  <option value={90}>Last 90 days</option>
                  <option value={365}>Last year</option>
                </select>
              </div>
            </div>
            {evaluationTimeseries.length > 0 ? (
              <LineChart
                title={`Timeline: ${selectedEvaluationMetric || 'Evaluation metric'}`}
                data={evaluationTimeseries.map(r => ({ label: String(r.date).slice(0, 10), value: Number(r.avg_value || 0) }))}
                xLabel="Date"
                yLabel="Average Value"
                maxHeight={240}
              />
            ) : (
              <p className="text-sm text-gray-500 py-8 text-center">No evaluation records for this metric and date range yet.</p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {encryptionMetrics && (
              <div className="bg-white p-6 rounded shadow border-t-4 border-blue-500">
                <h3 className="font-bold text-lg mb-4">🔐 Encryption Performance</h3>
                <BarChart 
                  data={[
                    { label: 'Recorded', value: encryptionMetrics.stats?.success || 0, color: '#10b981' }
                  ]} 
                />
                <div className="mt-4 text-sm text-gray-600">
                  <p>Successful encryption records: {encryptionMetrics.stats?.success || 0}</p>
                </div>
                <button onClick={() => openDrilldown('encrypt_ms', 'Encryption')} className="mt-4 text-blue-600 text-sm hover:underline font-semibold">
                  View Detailed Metrics →
                </button>
              </div>
            )}

            {watermarkingMetrics && (
              <div className="bg-white p-6 rounded shadow border-t-4 border-purple-500">
                <h3 className="font-bold text-lg mb-4">💧 Watermarking Performance</h3>
                <BarChart 
                  data={[
                    { label: 'Recorded', value: watermarkingMetrics.stats?.applied || 0, color: '#8b5cf6' }
                  ]} 
                />
                <p className="mt-2 text-xs text-gray-500">Average processing time: {watermarkingMetrics.performance?.averageTimeMs ?? '—'} ms</p>
                <button onClick={() => openDrilldown('watermark_ms', 'Watermarking')} className="mt-4 text-blue-600 text-sm hover:underline font-semibold">
                  View Detailed Metrics →
                </button>
              </div>
            )}

            {signatureMetrics && (
              <div className="bg-white p-6 rounded shadow border-t-4 border-green-500">
                <h3 className="font-bold text-lg mb-4">✍️ Digital Signature Performance</h3>
                <BarChart 
                  data={[
                    { label: 'Recorded', value: signatureMetrics.stats?.signed || 0, color: '#10b981' }
                  ]} 
                />
                <p className="mt-2 text-xs text-gray-500">Average processing time: {signatureMetrics.performance?.averageTimeMs ?? '—'} ms</p>
                <button onClick={() => openDrilldown('sign_ms', 'Digital Signatures')} className="mt-4 text-blue-600 text-sm hover:underline font-semibold">
                  View Detailed Metrics →
                </button>
              </div>
            )}

            {geofencingMetrics && (
              <div className="bg-white p-6 rounded shadow border-t-4 border-yellow-500">
                <h3 className="font-bold text-lg mb-4">📍 Geofencing Performance</h3>
                <BarChart 
                  data={[
                    { label: 'Allowed', value: geofencingMetrics.stats?.allowed || 0, color: '#10b981' },
                    { label: 'Blocked', value: geofencingMetrics.stats?.blocked || 0, color: '#ef4444' }
                  ]} 
                />
                <button onClick={() => openDrilldown('geofencing', 'Geofencing')} className="mt-4 text-blue-600 text-sm hover:underline font-semibold">
                  View Detailed Metrics →
                </button>
              </div>
            )}
          </div>

          {storageStats && (
            <div className="bg-white p-6 rounded shadow">
              <h3 className="font-bold text-lg mb-4">💾 Storage Statistics</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                <div className="p-4 bg-blue-50 rounded">
                  <div className="text-2xl font-bold text-blue-600">{storageStats.total_files || 0}</div>
                  <div className="text-sm text-gray-600">Total Files</div>
                </div>
                <div className="p-4 bg-green-50 rounded">
                  <div className="text-2xl font-bold text-green-600">{(storageStats.total_size / 1024 / 1024).toFixed(2) || 0}</div>
                  <div className="text-sm text-gray-600">Size (MB)</div>
                </div>
                <div className="p-4 bg-purple-50 rounded">
                  <div className="text-2xl font-bold text-purple-600">{storageStats.local_files || 0}</div>
                  <div className="text-sm text-gray-600">Local Files</div>
                </div>
                <div className="p-4 bg-orange-50 rounded">
                  <div className="text-2xl font-bold text-orange-600">{storageStats.azure_files || 0}</div>
                  <div className="text-sm text-gray-600">Azure Files</div>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white p-6 rounded shadow">
            <h3 className="font-bold text-lg mb-4">📊 Evaluation Records</h3>
            {evaluationLoading ? (
              <div className="text-center py-6">Loading evaluation results...</div>
            ) : evaluationResults.length === 0 ? (
              <div className="text-center py-6 text-gray-600">No evaluation results available</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead className="bg-gray-100 border-b-2">
                    <tr>
                      <th className="p-3 text-left">Metric</th>
                      <th className="p-3 text-left">Value</th>
                      <th className="p-3 text-left">Meta</th>
                      <th className="p-3 text-left">Recorded At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evaluationResults.map((item) => (
                      <tr key={item.id || `${item.metric_key}-${item.created_at}`} className="border-b hover:bg-gray-50">
                        <td className="p-3 font-medium">{item.metric_key}</td>
                        <td className="p-3">{item.metric_value}</td>
                        <td className="p-3 truncate max-w-xs">{item.meta ? JSON.stringify(item.meta) : '-'}</td>
                        <td className="p-3 text-gray-600 text-xs">{new Date(item.created_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Drilldown Modal (Fixed missing code from Line 1976 onwards) */}
      {drilldownVisible && drilldownData && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl overflow-hidden">
            <div className="bg-blue-600 text-white p-4 flex justify-between items-center">
              <h3 className="font-semibold">{drilldownData.feature_name} - Detailed Metrics</h3>
              <button onClick={() => setDrilldownVisible(false)} className="hover:bg-blue-500 px-2 rounded">✕</button>
            </div>
            <div className="p-4 max-h-[70vh] overflow-auto">
              {drilldownData.loading ? (
                <div className="text-center py-8 text-gray-600">Loading details...</div>
              ) : drilldownData.error ? (
                <div className="text-center py-8 text-red-600 font-semibold">{drilldownData.error}</div>
              ) : (
                <table className="w-full text-sm border-collapse">
                  <thead className="bg-gray-100 border-b">
                    <tr>
                      <th className="border p-2 text-left">Metric Key</th>
                      <th className="border p-2 text-left">Value</th>
                      <th className="border p-2 text-left">Created At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drilldownData.rows && drilldownData.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-gray-50 border-t">
                        <td className="border p-2">{row.metric_key}</td>
                        <td className="border p-2 font-mono text-gray-700">{row.metric_value}</td>
                        <td className="border p-2">{new Date(row.created_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}