import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';

const client = new Client({ name: 'seoktap-check', version: '1.0.0' });
const launcher = fileURLToPath(new URL('./neo4j-mcp.mjs', import.meta.url));
const transport = new StdioClientTransport({ command: process.execPath, args: [launcher], stderr: 'ignore' });
try {
  await client.connect(transport, { timeout: 17000 });
  const { tools } = await client.listTools();
  if (tools.some((tool) => tool.name.includes('write'))) throw new Error('write tool advertised');
  console.log('MCP tools:', tools.map(({ name }) => name).join(', '));
  const reader = tools.find(({ name }) => name === 'read-cypher');
  if (!reader?.inputSchema?.properties?.query) throw new Error('read-cypher query schema unavailable');
  const result = await client.callTool({
    name: reader.name,
    arguments: { query: 'MATCH (n) RETURN count(n) AS nodeCount' },
  }, undefined, { timeout: 17000 });
  if (result.isError) throw new Error('AuraDB read failed');
  console.log('AuraDB read:', JSON.stringify(result.structuredContent ?? result.content));
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Connection test failed');
  process.exitCode = 1;
} finally {
  await client.close();
}
