import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

const pageDuration = new Trend('backspin_page_duration', true);
const serverErrorRate = new Rate('backspin_server_error_rate');

const base = (__ENV.BASE_URL || 'https://develop--backspins.netlify.app').replace(/\/$/, '');
const tournamentId = __ENV.TOURNAMENT_ID || 'cbf6a6c9-e7c1-4da9-b8a5-2ebef75b46e7';
const divisionId = __ENV.DIVISION_ID || 'b95d100b-f709-42b8-8228-cea5c4f94999';

export const options = {
  stages: [
    { duration: '20s', target: 10 },
    { duration: '25s', target: 30 },
    { duration: '25s', target: 50 },
    { duration: '40s', target: 100 },
    { duration: '15s', target: 100 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<2500'],
    backspin_server_error_rate: ['rate<0.01'],
    backspin_page_duration: ['p(95)<2500'],
  },
  userAgent: 'Backspin-DEV-LoadTest/1.0',
};

function getPage(path, label) {
  const res = http.get(base + path, {
    redirects: 0,
    tags: { name: label },
    timeout: '20s',
  });
  pageDuration.add(res.timings.duration, { page: label });
  serverErrorRate.add(res.status >= 500);
  check(res, {
    [label + ': responds without 5xx']: (r) => r.status > 0 && r.status < 500,
    [label + ': expected page/redirect']: (r) => [200, 301, 302, 303, 307, 308, 401, 403, 404].includes(r.status),
  });
}

export default function () {
  getPage('/', 'home');
  getPage('/login', 'login');
  getPage('/tournaments/' + tournamentId, 'tournament_page');
  getPage('/tournaments/' + tournamentId + '/register/' + divisionId, 'register_route_unauthenticated');
  sleep(1);
}
