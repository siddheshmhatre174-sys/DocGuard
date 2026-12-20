import React, { useEffect, useState } from 'react';
import axios from 'axios';
import adminService from '../services/adminService';
import { BarChart, LineChart, PieChart } from '../components/Charts';
import authService from '../services/authService';

export default function AdminDashboard() {
  const [mode, setMode] = useState('local');
  const [loadingMode, setLoadingMode] = useState(true);
  const [changing, setChanging] = useState(false);

  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  const [evalSummary, setEvalSummary] = useState(null);
  const [evalTimeseries, setEvalTimeseries] = useState([]);
  const [anomalyStats, setAnomalyStats] = useState([]);
  const [serverAnomalies, setServerAnomalies] = useState([]);

  // Feature-specific metrics (Fixed split variable names from PDF)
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

  // Document management state
  const [documents, setDocuments] = useState([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [documentDetails, setDocumentDetails] = useState(null);
  const [verifyingDocument, setVerifyingDocument] = useState(null);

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

  // Data Fetching Logic (Maintaining original flow)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const r = await adminService.getStorageMode(token).catch(() => ({ mode: 'local' }));
        if (mounted) setMode(r.mode || 'local');
        await Promise.all([fetchUsers(), fetchLogs(), fetchFeedbacks()]);
        await fetchFeatureMetrics();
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

  const fetchAnomalies = async () => {
    try {
      const res = await adminService.getAnomalies(token);
      setServerAnomalies(res.anomalies || []);
    } catch (e) { setServerAnomalies([]); }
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
    <div className="p-6 max-w-7xl mx-auto">
      <header className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-3xl font-bold">Admin Dashboard</h1>
          <p className="text-sm text-gray-500">System Monitoring & Control</p>
        </div>
        <div className="text-sm">
          Storage Mode: <span className="font-bold">{mode.toUpperCase()}</span>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex gap-4 mb-6 border-b">
        {['dashboard', 'documents', 'evaluations'].map(tab => (
          <button 
            key={tab} 
            onClick={() => setSelectedTab(tab)}
            className={`pb-2 px-4 ${selectedTab === tab ? 'border-b-2 border-blue-600 font-bold' : ''}`}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {selectedTab === 'dashboard' && (
          <div className="lg:col-span-2 space-y-6">
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-white p-4 rounded shadow border">
                <div className="text-2xl font-bold text-blue-600">{users.length}</div>
                <div className="text-sm text-gray-600">Total Users</div>
              </div>
              <div className="bg-white p-4 rounded shadow border">
                <div className="text-2xl font-bold text-green-600">{logs.length}</div>
                <div className="text-sm text-gray-600">Logs</div>
              </div>
            </div>
            
            <section className="bg-white p-4 rounded shadow border">
              <h2 className="font-semibold mb-4">Activity Logs</h2>
              <div className="max-h-96 overflow-auto space-y-2">
                {logs.slice(0, 50).map((log, i) => (
                  <div key={i} className="text-xs p-2 bg-gray-50 rounded">
                    <strong>{log.user_email || 'System'}</strong>: {log.action}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {selectedTab === 'evaluations' && healthScore && (
          <div className="lg:col-span-3">
             <div className="bg-blue-600 text-white p-6 rounded-lg mb-6 shadow-md">
                <h2 className="text-xl font-bold">Security Health Score: {healthScore.healthScore}%</h2>
             </div>
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {encryptionMetrics && (
                  <div className="bg-white p-5 rounded shadow border">
                    <h3 className="font-bold mb-4">Encryption Performance</h3>
                    <BarChart 
                      data={[
                        { label: 'Success', value: encryptionMetrics.stats?.success || 0, color: '#10b981' },
                        { label: 'Failed', value: encryptionMetrics.stats?.failed || 0, color: '#ef4444' }
                      ]} 
                    />
                    <button onClick={() => openDrilldown('encryption', 'Encryption')} className="mt-4 text-blue-600 text-sm hover:underline">
                      View Details →
                    </button>
                  </div>
                )}
             </div>
          </div>
        )}
      </div>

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
                <div className="text-center py-8">Loading details...</div>
              ) : (
                <table className="w-full text-sm border-collapse">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="border p-2 text-left">Metric Key</th>
                      <th className="border p-2 text-left">Value</th>
                      <th className="border p-2 text-left">Created At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drilldownData.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-gray-50 border-t">
                        <td className="border p-2">{row.metric_key}</td>
                        <td className="border p-2 font-mono">{row.metric_value}</td>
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