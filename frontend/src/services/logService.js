import api from './api';
export default {
  getUserLogs: ()=> api.get('/logs/me', { headers: { Authorization: 'Bearer '+localStorage.getItem('token') } }).then(r=>r.data)
};
