import { spawn } from 'node:child_process';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';

loadEnvFile(fileURLToPath(new URL('../.env.local', import.meta.url)));
const required = ['URI', 'USERNAME', 'PASSWORD', 'DATABASE'];
const env = { ...process.env };
for (const key of required) {
  const value = process.env[`NEO4J_${key}`];
  if (!value) throw new Error(`Missing NEO4J_${key}`);
  env[`NEO4J_MCP_${key}`] = value;
}
delete env.GEMINI_API_KEY;
env.NEO4J_MCP_READ_ONLY = 'true';
env.NEO4J_MCP_TELEMETRY = 'false';
env.NEO4J_MCP_TOOLS = 'get-schema,read-cypher';
env.NEO4J_MCP_REQUEST_TIMEOUT = '12s';

const executable = fileURLToPath(new URL('../.local/neo4j-mcp', import.meta.url));
const child = spawn(executable, [], { env, stdio: 'inherit' });
child.on('exit', (code, signal) => { process.exitCode = signal ? 1 : (code ?? 1); });
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => child.kill(signal));
