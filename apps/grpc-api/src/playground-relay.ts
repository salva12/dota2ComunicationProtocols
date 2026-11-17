import grpc, { type GrpcObject, type ServiceDefinition } from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';
import Fastify, { type FastifyInstance } from 'fastify';
import { fileURLToPath } from 'node:url';

interface GetHeroRequest {
  id: number;
}

interface GetHeroResponse {
  hero?: Record<string, unknown>;
}

export async function createPlaygroundRelay(
  grpcAddress = `127.0.0.1:${process.env.GRPC_PORT ?? 50051}`
): Promise<FastifyInstance> {
  const protoPath = fileURLToPath(new URL('../../../contracts/protobuf/hero_catalog.proto', import.meta.url));
  const packageDefinition = protoLoader.loadSync(protoPath, {
    keepCase: false,
    longs: Number,
    enums: String,
    defaults: true,
    oneofs: true
  });
  const root = grpc.loadPackageDefinition(packageDefinition) as GrpcObject;
  const dota = root['dota'] as GrpcObject;
  const heroes = dota['heroes'] as GrpcObject;
  const version = heroes['v1'] as GrpcObject;
  const catalog = version['HeroCatalog'] as { service: ServiceDefinition };
  const method = catalog.service['GetHero'];
  if (!method) throw new Error('GetHero protobuf method definition is missing.');

  const client = new grpc.Client(grpcAddress, grpc.credentials.createInsecure());
  const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } });

  app.get<{ Params: { id: string } }>('/heroes/:id', {
    schema: {
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string', pattern: '^[1-9]\\d*$' } },
        additionalProperties: false
      }
    }
  }, async (request, reply) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id > 2_147_483_647) {
      return reply.code(400).send({ error: { code: 'INVALID_HERO_ID', message: 'Hero ID must be a positive 32-bit integer.' } });
    }

    let protobufBytes = 0;
    const deserialize: typeof method.responseDeserialize = (buffer) => {
      protobufBytes = buffer.length;
      return method.responseDeserialize(buffer);
    };
    const startedAt = performance.now();

    return new Promise((resolve, reject) => {
      client.makeUnaryRequest<GetHeroRequest, GetHeroResponse>(
        method.path,
        method.requestSerialize,
        deserialize,
        { id },
        (error, response) => {
          if (error) {
            if (error.code === grpc.status.NOT_FOUND) {
              resolve(reply.code(404).send({
                error: { code: 'HERO_NOT_FOUND', message: `Hero ${id} was not found.` }
              }));
              return;
            }
            request.log.error({ err: error, heroId: id }, 'gRPC playground relay failed');
            reject(error);
            return;
          }
          if (!response?.hero) {
            reject(new Error('GetHero returned an empty response.'));
            return;
          }
          resolve({
            data: response.hero,
            metrics: {
              grpcRoundTripMs: Number((performance.now() - startedAt).toFixed(2)),
              protobufBytes
            }
          });
        }
      );
    });
  });

  app.addHook('onClose', async () => client.close());
  return app;
}
