import axios from 'axios';

/** Proxy Vite → http://localhost:3000 (backend) */
export const api = axios.create({
  baseURL: '/api/',
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
});
