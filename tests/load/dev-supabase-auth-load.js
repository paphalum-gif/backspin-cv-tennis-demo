import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const failures = new Rate('supabase_auth_failed');
const duration = new Trend('supabase_auth_duration', true);
const base = (__ENV.SUPABASE_URL || 'https://dsurmqximowxoltlktit.supabase.co').replace(/\/$/, '');
const key = __ENV.SUPABASE_PUBLISHABLE_KEY;

export const options = {
  stages: [
    { duration: '20s', target: 10 },
    { duration: '25s', target: 30 },
    { duration: '25s', target: 50 },
    { duration: '40s', target: 100 },
    { duration: '30s', target: 100 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1500'],
    supabase_auth_failed: ['rate<0.01'],
    supabase_auth_duration: ['p(95)<1500'],
  },
  userAgent: 'Backspin-DEV-Supabase-Auth-LoadTest/1.0',
};

export default function () {
  const res = http.get(base + '/auth/v1/settings', {
    headers: { apikey: key },
    tags: { name: 'supabase_auth_settings' },
    timeout: '15s',
  });
  duration.add(res.timings.duration);
  if (__ITER === 0 && __VU === 1) { const body = res.json(); console.log('AUTH_SETTINGS mailer_autoconfirm=' + body.mailer_autoconfirm + ' disable_signup=' + body.disable_signup + ' external=' + JSON.stringify(body.external)); }
  failures.add(res.status !== 200);
  if (__ITER === 0 && __VU <= 8) {
    console.log('AUTH_SAMPLE status=' + res.status + ' duration_ms=' + res.timings.duration + ' error=' + res.error);
  }
  check(res, { 'Supabase Auth settings returns 200': (r) => r.status === 200 });
  sleep(1);
}
