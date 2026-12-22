import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 100 },
    { duration: '1m', target: 100 },
    { duration: '30s', target: 300 },
    { duration: '1m', target: 300 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:4000/api/v1';

export default function () {
  const health = http.get(`${BASE_URL}/health`);
  check(health, { 'health 200': (r) => r.status === 200 });

  const exams = http.get(`${BASE_URL}/exams`);
  check(exams, { 'exams 200': (r) => r.status === 200 });

  const homepage = http.get(`${BASE_URL}/content/homepage`);
  check(homepage, { 'homepage 200': (r) => r.status === 200 });

  sleep(1);
}
