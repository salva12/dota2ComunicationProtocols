import grpc from 'k6/net/grpc';
import http from 'k6/http';
import { Counter, Rate, Trend } from 'k6/metrics';
import { check, sleep } from 'k6';

const protocol = __ENV.PROTOCOL;
const scenario = __ENV.SCENARIO;
const vus = Number(__ENV.VUS || 10);
const warmupSeconds = Number(__ENV.WARMUP_SECONDS || 5);
const durationSeconds = Number(__ENV.DURATION_SECONDS || 30);
const heroId = 2;
const grpcClient = new grpc.Client();
grpcClient.load(['/contracts/protobuf'], 'hero_catalog.proto');
let grpcConnected = false;

const measuredDuration = new Trend('benchmark_duration_ms', true);
const measuredRequests = new Counter('benchmark_requests');
const measuredErrors = new Counter('benchmark_errors');
const measuredErrorRate = new Rate('benchmark_error_rate');

export const options = {
  scenarios: {
    protocol_benchmark: {
      executor: 'constant-vus',
      vus,
      duration: `${warmupSeconds + durationSeconds}s`
    }
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(50)', 'p(95)', 'p(99)']
};

const graphQLQuery = `query BenchmarkHero($id: Int!, $scenario: BenchmarkScenario!) {
  benchmarkHero(id: $id, scenario: $scenario) {
    id name localizedName primaryAttribute attackType roles complexity imageUrl lore
    baseStats { health mana armor attackDamageMin attackDamageMax strength agility intelligence movementSpeed attackRange }
    abilities { id name description abilityType damageType cooldown manaCost attributes { key value } imageUrl }
    talents { id tier choice description }
    skillBuild
    builds { phase label patch source items { name quantity notes sortOrder } }
    strategy gameplayTips guidePatch recommendationSource
  }
}`;

export function setup() {
  if (!['rest', 'graphql', 'grpc'].includes(protocol)) throw new Error(`Unsupported protocol: ${protocol}`);
  if (!['in-memory', 'postgres'].includes(scenario)) throw new Error(`Unsupported scenario: ${scenario}`);
  if (!Number.isInteger(vus) || vus < 1) throw new Error('VUS must be a positive integer.');
  if (!Number.isInteger(warmupSeconds) || warmupSeconds < 0) throw new Error('WARMUP_SECONDS must be a non-negative integer.');
  if (!Number.isInteger(durationSeconds) || durationSeconds < 1) throw new Error('DURATION_SECONDS must be a positive integer.');
  const measurementStartsAt = Date.now() + warmupSeconds * 1000;
  return {
    measurementStartsAt,
    measurementEndsAt: measurementStartsAt + durationSeconds * 1000
  };
}

export default function (data) {
  if (protocol === 'grpc' && !grpcConnected) {
    grpcClient.connect('grpc-api:50051', { plaintext: true });
    grpcConnected = true;
  }
  const startedAt = Date.now();
  let success = false;
  try {
    if (protocol === 'rest') {
      const response = http.get(`http://rest-api:3001/benchmark/${scenario}/heroes/${heroId}`);
      success = check(response, {
        'REST returned the selected hero': (res) => res.status === 200 && JSON.parse(res.body).data?.id === heroId
      });
    } else if (protocol === 'graphql') {
      const response = http.post('http://graphql-api:3002/graphql', JSON.stringify({
        query: graphQLQuery,
        variables: { id: heroId, scenario: scenario === 'in-memory' ? 'IN_MEMORY' : 'POSTGRES' }
      }), { headers: { 'Content-Type': 'application/json' } });
      success = check(response, {
        'GraphQL returned the selected hero': (res) => {
          if (res.status !== 200) return false;
          const body = JSON.parse(res.body);
          return !body.errors?.length && body.data?.benchmarkHero?.id === heroId;
        }
      });
    } else {
      const response = grpcClient.invoke('dota.heroes.v1.HeroCatalog/GetBenchmarkHero', {
        id: heroId,
        scenario: scenario === 'in-memory' ? 'IN_MEMORY' : 'POSTGRES'
      });
      success = check(response, {
        'gRPC returned the selected hero': (res) =>
          res && (res.status === 'OK' || res.status === grpc.StatusOK) && res.message?.hero?.id === heroId
      });
    }
  } catch (error) {
    if (protocol === 'grpc' && __VU === 1 && __ITER === 0) {
      console.error(`gRPC benchmark request failed: ${String(error)}`);
    }
    success = false;
  }

  if (startedAt >= data.measurementStartsAt && startedAt < data.measurementEndsAt) {
    measuredRequests.add(1);
    measuredDuration.add(Date.now() - startedAt);
    measuredErrors.add(success ? 0 : 1);
    measuredErrorRate.add(!success);
  }
  sleep(0.001);
}

export function handleSummary(data) {
  return {
    [__ENV.SUMMARY_PATH || '/results/k6-summary.json']: JSON.stringify(data, null, 2)
  };
}
