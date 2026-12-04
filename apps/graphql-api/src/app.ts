import { ApolloServer } from '@apollo/server';
import fastifyApollo from '@as-integrations/fastify';
import Fastify, { type FastifyInstance } from 'fastify';
import type { HeroBenchmarkService, HeroCatalogService } from '@dota/core';
import { resolvers, typeDefs } from './schema.js';

export async function createGraphqlApp(
  service: HeroCatalogService,
  benchmarkService: HeroBenchmarkService
): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } });
  const apollo = new ApolloServer({
    typeDefs,
    resolvers: {
      ...resolvers,
      Query: {
        heroes: () => service.getHeroes(),
        hero: (_parent: unknown, args: { id: number }) => service.getHero(args.id),
        benchmarkHero: (
          _parent: unknown,
          args: { id: number; scenario: 'IN_MEMORY' | 'POSTGRES' }
        ) => benchmarkService.getHero(args.scenario, args.id)
      }
    }
  });
  await apollo.start();
  await app.register(fastifyApollo(apollo), { path: '/graphql' });

  app.get('/health', async () => ({ status: 'ok' }));
  app.get('/', async (_request, reply) => reply.type('text/html').send(`<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Dota GraphQL Playground</title>
<link rel="stylesheet" href="https://esm.sh/graphiql@3/style.css"></head>
<body style="margin:0;height:100vh"><div id="graphiql">Loading GraphiQL…</div>
<script type="module">
  import React from 'https://esm.sh/react@18';
  import { createRoot } from 'https://esm.sh/react-dom@18/client';
  import { GraphiQL, createGraphiQLFetcher } from 'https://esm.sh/graphiql@3';
  const fetcher = createGraphiQLFetcher({ url: '/graphql' });
  createRoot(document.getElementById('graphiql')).render(
    React.createElement(GraphiQL, { fetcher, defaultQuery: '{ heroes { id name localizedName } }' })
  );
</script></body></html>`));
  return app;
}
