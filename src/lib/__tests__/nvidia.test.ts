import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { generateStructuredNvidia, getNvidiaModelCandidates } from '../ai/nvidia';
import { buildSearchDigest, parseTavilyResults } from '../ai/websearch';

const ENV_KEYS = ['NVIDIA_API_KEY', 'NVIDIA_MODEL', 'NVIDIA_FALLBACK_MODELS'] as const;
const savedEnv = new Map<string, string | undefined>();

function snapshotEnv() {
  savedEnv.clear();
  for (const k of ENV_KEYS) savedEnv.set(k, process.env[k]);
}

function restoreEnv() {
  for (const k of ENV_KEYS) {
    const v = savedEnv.get(k);
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

afterEach(() => {
  restoreEnv();
  vi.unstubAllGlobals();
});

describe('getNvidiaModelCandidates', () => {
  it('usa los modelos integrados por defecto', () => {
    expect(getNvidiaModelCandidates({} as NodeJS.ProcessEnv)).toEqual([
      'qwen/qwen4-35b-a3b',
      'poolside/laguna-xs-2.1',
      'nvidia/nemotron-3.5-lightning-30b-a3b',
    ]);
  });

  it('respeta NVIDIA_MODEL y NVIDIA_FALLBACK_MODELS, y deduplica', () => {
    expect(
      getNvidiaModelCandidates({
        NVIDIA_MODEL: 'modelo/a',
        NVIDIA_FALLBACK_MODELS: 'modelo/b, modelo/a,modelo/c',
      } as unknown as NodeJS.ProcessEnv),
    ).toEqual(['modelo/a', 'modelo/b', 'modelo/c']);
  });

  it('acepta desactivar los respaldos con off', () => {
    expect(
      getNvidiaModelCandidates({
        NVIDIA_MODEL: 'modelo/a',
        NVIDIA_FALLBACK_MODELS: 'off',
      } as unknown as NodeJS.ProcessEnv),
    ).toEqual(['modelo/a']);
  });
});

describe('parseTavilyResults', () => {
  it('filtra URLs inválidas y completa el título con el hostname', () => {
    const hits = parseTavilyResults({
      results: [
        { title: ' Fondo X ', url: 'https://example.org/fondo', content: 'Extracto  del fondo', score: 0.9 },
        { title: 'Sin protocolo', url: 'example.org/fondo', content: 'x' },
        { title: '', url: 'https://www.ejemplo.org/convocatoria', content: '' },
        { title: 'Basura', url: 42, content: 'x' },
      ],
    });
    expect(hits).toHaveLength(2);
    expect(hits[0]).toEqual({
      title: 'Fondo X',
      url: 'https://example.org/fondo',
      snippet: 'Extracto del fondo',
      score: 0.9,
    });
    expect(hits[1].title).toBe('ejemplo.org');
    expect(hits[1].score).toBeUndefined();
  });

  it('devuelve vacío ante payloads inesperados', () => {
    expect(parseTavilyResults(null)).toEqual([]);
    expect(parseTavilyResults({ results: 'no' })).toEqual([]);
  });
});

describe('buildSearchDigest', () => {
  it('numera las fuentes y trunca los extractos largos', () => {
    const digest = buildSearchDigest([
      { title: 'Uno', url: 'https://a.org/1', snippet: 'corto' },
      { title: 'Dos', url: 'https://b.org/2', snippet: 'x'.repeat(900) },
    ]);
    const lines = digest.split('\n\n');
    expect(lines[0]).toContain('[1] Uno — https://a.org/1');
    expect(lines[0]).toContain('Extracto: corto');
    expect(lines[1]).toContain('[2] Dos — https://b.org/2');
    expect(lines[1]).toContain('…');
    expect(lines[1].length).toBeLessThan(900);
  });
});

function chatResponse(content: string): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content }, finish_reason: 'stop' }] }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

describe('generateStructuredNvidia', () => {
  it('sin NVIDIA_API_KEY falla con un error claro', async () => {
    snapshotEnv();
    delete process.env.NVIDIA_API_KEY;
    await expect(
      generateStructuredNvidia({
        system: 'ok',
        user: 'ok',
        jsonSchema: {},
        zod: z.object({ ok: z.literal(true) }),
      }),
    ).rejects.toThrow(/NVIDIA_API_KEY/);
  });

  it('devuelve el JSON validado y envía la clave como Bearer', async () => {
    snapshotEnv();
    process.env.NVIDIA_API_KEY = 'nvapi-test';
    delete process.env.NVIDIA_MODEL;
    delete process.env.NVIDIA_FALLBACK_MODELS;
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => chatResponse('{"ok":true}'));
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);

    const out = await generateStructuredNvidia({
      system: 'sistema',
      user: 'usuario',
      jsonSchema: {},
      zod: z.object({ ok: z.literal(true) }),
    });
    expect(out).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('/chat/completions');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer nvapi-test');
    const body = JSON.parse(String(init.body)) as { model: string };
    expect(body.model).toBe('qwen/qwen4-35b-a3b');
  });

  it('consume streaming SSE y desactiva el razonamiento en modelos Qwen', async () => {
    snapshotEnv();
    process.env.NVIDIA_API_KEY = 'nvapi-test';
    delete process.env.NVIDIA_MODEL;
    delete process.env.NVIDIA_FALLBACK_MODELS;
    const encoder = new TextEncoder();
    const sseBody = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            'data: {"choices":[{"delta":{"content":"{\\"ok\\":"},"finish_reason":null}]}\n\n' +
              'data: {"choices":[{"delta":{"content":"true}"},"finish_reason":"stop"}]}\n\n' +
              'data: [DONE]\n\n',
          ),
        );
        controller.close();
      },
    });
    const fetchMock = vi.fn(
      async (_url: string, _init?: RequestInit) =>
        new Response(sseBody, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }),
    );
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);

    const out = await generateStructuredNvidia({
      system: 'sistema',
      user: 'usuario',
      jsonSchema: {},
      zod: z.object({ ok: z.literal(true) }),
    });
    expect(out).toEqual({ ok: true });
    const init = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init[1].body)) as {
      stream: boolean;
      chat_template_kwargs?: { enable_thinking?: boolean };
    };
    expect(body.stream).toBe(true);
    expect(body.chat_template_kwargs?.enable_thinking).toBe(false);
  });

  it('rota al modelo de respaldo ante un 503 y luego valida', async () => {
    snapshotEnv();
    process.env.NVIDIA_API_KEY = 'nvapi-test';
    delete process.env.NVIDIA_MODEL;
    delete process.env.NVIDIA_FALLBACK_MODELS;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('saturado', { status: 503 }))
      .mockResolvedValueOnce(chatResponse('{"ok":true}'));
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);

    const out = await generateStructuredNvidia({
      system: 'sistema',
      user: 'usuario',
      jsonSchema: {},
      zod: z.object({ ok: z.literal(true) }),
    });
    expect(out).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondBody = JSON.parse(
      String((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body),
    ) as { model: string };
    expect(secondBody.model).toBe('poolside/laguna-xs-2.1');
  });
});
