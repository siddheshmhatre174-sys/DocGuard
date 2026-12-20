import api from './api';

export default {
  uploadFile: (file, passkey)=>{
    const fd = new FormData(); fd.append('file', file); fd.append('passkey', passkey || '');
    return api.post('/files/upload', fd, { headers: { Authorization: 'Bearer '+localStorage.getItem('token'), 'Content-Type':'multipart/form-data' } }).then(r=>r.data);
  },
  getMyFiles: ()=> api.get('/files/my-files', { headers: { Authorization: 'Bearer '+localStorage.getItem('token') } }).then(r=>r.data),
  deleteFile: (id)=> api.delete('/files/'+id, { headers: { Authorization: 'Bearer '+localStorage.getItem('token') } }).then(r=>r.data),
  downloadFile: (id) =>
    api.get('/files/download/' + id, {
      headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
      responseType: 'blob'
    }).then(async res => {
      const ct = res.headers['content-type'] || '';
      // If server returned JSON/text, try to extract error and avoid saving a bogus file
      if (ct.startsWith('application/json') || ct.startsWith('text/')) {
        const text = await res.data.text();
        try {
          const json = JSON.parse(text);
          throw new Error(json.error || 'Download failed');
        } catch {
          throw new Error(text || 'Download failed');
        }
      }
      const cd = res.headers['content-disposition'] || '';
      let filename = 'file';
      const match = cd.match(/filename="(.+?)"/);
      if (match) filename = match[1];
      const url = window.URL.createObjectURL(new Blob([res.data], { type: ct || 'application/octet-stream' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }),
  viewFile: (id, passkey, coords, otp) =>
    api.post('/files/view/' + id, {
      passkey,
      geo_lat_current: coords?.lat ?? null,
      geo_lon_current: coords?.lng ?? null,
      otp
    }, {
      headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
      responseType: 'blob'
    }).then(res => res),
  validateAccessForOtp: (id, passkey, coords) =>
    api.post('/access/validate/' + id, {
      passkey,
      geo_lat_current: coords?.lat ?? null,
      geo_lon_current: coords?.lng ?? null
    }, { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } }).then(r => r.data),
  requestOtp: (id, passkey) => api.post('/access/otp/request/' + id, { passkey }, { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } }).then(r=>r.data),
  verifyOtp: (id, code) => api.post('/access/otp/verify/' + id, { code }, { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } }).then(r=>r.data),
  downloadWithPasskey: (id, passkey, coords, otp) =>
    api.post('/files/download/' + id, { passkey, geo_lat_current: coords?.lat, geo_lon_current: coords?.lng, otp }, {
      headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
      responseType: 'blob'
    }).then(res => {
      const cd = res.headers['content-disposition'] || '';
      let filename = 'file';
      const match = cd.match(/filename="(.+?)"/);
      if (match) filename = match[1];
      const ct = res.headers['content-type'] || 'application/octet-stream';
      const url = window.URL.createObjectURL(new Blob([res.data], { type: ct }));
      const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    }),
  getSharedFiles: ()=> api.get('/access/shared', { headers: { Authorization: 'Bearer '+localStorage.getItem('token') } }).then(r=>r.data),
  // Access management (for document owner)
  getOwnedSharedFiles: ()=> api.get('/access/manage/owned-shared', { headers: { Authorization: 'Bearer '+localStorage.getItem('token') } }).then(r=>r.data),
  getFileAccessRules: (fileId)=> api.get(`/access/manage/rules/${fileId}`, { headers: { Authorization: 'Bearer '+localStorage.getItem('token') } }).then(r=>r.data),
  revokeAccess: (ruleId)=> api.delete(`/access/manage/revoke/${ruleId}`, { headers: { Authorization: 'Bearer '+localStorage.getItem('token') } }).then(r=>r.data),
  updateAccess: (ruleId, data)=> api.put(`/access/manage/update/${ruleId}`, data, { headers: { Authorization: 'Bearer '+localStorage.getItem('token') } }).then(r=>r.data)
};
