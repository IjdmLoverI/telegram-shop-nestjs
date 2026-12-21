import { type Server, createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { ClaudeReader } from '../../src/assistant/claude-reader.js';

let server: Server;
let request: any;
let reply: object;

beforeEach(async () => {
  server = createServer((incoming, response) => {
    let body = '';
    incoming.on('data', (chunk) => (body += chunk));
    incoming.on('end', () => {
      request = { url: incoming.url, body: JSON.parse(body) };
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify(reply));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(() => {
  delete process.env.ANTHROPIC_BASE_URL;
  server.close();
});

const message = (text: string, stop_reason = 'end_turn') => ({
  id: 'msg_1',
  type: 'message',
  role: 'assistant',
  model: 'claude-opus-5-5',
  content: text ? [{ type: 'text', text }] : [],
  stop_reason,
  usage: { input_tokens: 1, output_tokens: 1 },
});
const understood = {
  topic: 'size',
  category: null,
  garment: 'tee',
  size: null,
  heightCm: 178,
  weightKg: 72,
  chestCm: null,
};

test('Claude is asked only to sort the question, in a fixed form', async () => {
  reply = message(JSON.stringify(understood));
  const reader = new ClaudeReader('test-key', 'claude-opus-5-5');
  expect(await reader.read('Зріст 178, вага 72, яку футболку брати?')).toEqual(understood);
  expect(request.url).toBe('/v1/messages');
  expect(request.body.model).toBe('claude-opus-5-5');
  expect(request.body.output_config.format.type).toBe('json_schema');
  expect(Object.keys(request.body.output_config.format.schema.properties)).toEqual(
    Object.keys(understood),
  );
});

test('a refusal is an error, not an empty answer', async () => {
  reply = message('', 'refusal');
  await expect(new ClaudeReader('test-key', 'claude-opus-5-5').read('?')).rejects.toThrow(
    'refusal',
  );
});
