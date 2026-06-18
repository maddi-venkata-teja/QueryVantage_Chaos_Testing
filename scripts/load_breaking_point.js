import http from 'k6/http';
import { check, sleep } from 'k6';

// 1. Performance Testing Configurations & Load Vectors
export const options = {
    stages: [
        { duration: '1m', target: 150 },  // Phase 1: Normal operating threshold ramp-up
        { duration: '1m', target: 350 },  // Phase 2: High stress saturation testing
        { duration: '1m', target: 500 },  // Phase 3: Severe peak chaos boundary breaking point
    ],
    thresholds: {
        // Enforce quality gate budgets (If 95% of queries take over 2s, fail the build)
        http_req_duration: ['p(95)<2000'], 
        http_req_failed: ['rate<0.05'],     // Target error rates under 5%
    },
};

// 2. Mock Test Scenario Orchestration
export default function () {
    // Target endpoint matching your QueryVantage multi-tenant gateway infrastructure
    const url = 'https://httpbin.org/post'; 
    
    // Simulating heavy multi-tenant JSON payloads hitting your parsing modules
    const payload = JSON.stringify({
        tenant: __VU % 3 === 0 ? 'admin' : (__VU % 3 === 1 ? 'developer' : 'analyst'),
        user: `stress_vector_user_${__VU}`,
        query: 'SELECT * FROM metrics_cache_logs WHERE performance = "critical";',
    });

    const params = {
        headers: {
            'Content-Type': 'application/json',
            'X-QueryVantage-Stress-Origin': 'k6-chaos-engine',
        },
    };

    // Execute the POST request
    const response = http.post(url, payload, params);

    // Assert that the pipeline behaves predictably under stress
    check(response, {
        'status is 200 (Gateway Healthy)': (r) => r.status === 200,
        'status is 429 (Graceful Rate Limiting)': (r) => r.status === 429,
        'status is 503 (Circuit Breaker Tripped)': (r) => r.status === 503,
    });

    // Pacing delay to stagger sequential requests per virtual thread
    sleep(0.5);
}
