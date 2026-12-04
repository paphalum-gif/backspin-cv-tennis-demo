import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate, Counter } from 'k6/metrics';

const pageDuration = new Trend('backspin_page_duration', true);
const serverErrorRate = new Rate('backspin_server_error_rate');
const statusCounts = new Counter('backspin_http_status_count');

const base = (__ENV.BASE_URL || 'https://develop--backspins.netlify.app').replace(/\/$/, '');
const tournamentId = __ENV.TOURNAMENT_ID || 'cbf6a6c9-e7c1-4da9-b8a5-2ebef75b46e7';
const divisionId = __ENV.DIVISION_ID || 'b95d100b-f709-42b8-8228-cea5c4f94999';

http.setResponseCallback(http.expectedStatuses(200, 201, 202, 204, 301, 302, 303, 304, 307, 308));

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
    checks: ['rate>0.99'],
    http_req_duration: ['p(95)<2500'],
    backspin_server_error_rate: ['rate<0.01'],
    backspin_page_duration: ['p(95)<2500'],
  },
  userAgent: 'Backspin-DEV-LoadTest/1.1',
};

const routes = [
  { path: '/', label: 'home', expected: [200, 301, 302, 303, 307, 308] },
  { path: '/login', label: 'login', expected: [200, 301, 302, 303, 307, 308] },
  { path: '/tournaments/' + tournamentId, label: 'tournament_page', expected: [200, 301, 302, 303, 307, 308] },
  { path: '/tournaments/' + tournamentId + '/register/' + divisionId, label: 'register_route_unauthenticated', expected: [200, 301, 302, 303, 307, 308] },
];

export default function () {
  const route = routes[(__VU + __ITER) % routes.length];
  const res = http.get(base + route.path, {
    redirects: 0,
    tags: { name: route.label },
    timeout: '20s',
  });
  pageDuration.add(res.timings.duration, { page: route.label });
  statusCounts.add(1, { page: route.label, status: String(res.status) });
  serverErrorRate.add(res.status >= 500);
  if (__ITER === 0 && __VU <= 12) console.log('LOADTEST_SAMPLE page=' + route.label + ' status=' + res.status + ' duration_ms=' + res.timings.duration + ' error=' + res.error);
  check(res, {
    [route.label + ': responds without 5xx']: (r) => r.status > 0 && r.status < 500,
    [route.label + ': expected page/redirect']: (r) => route.expected.includes(r.status),
  });
  sleep(1);
}
