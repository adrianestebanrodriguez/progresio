import { getSessionUser } from '@/lib/supabase/server';
import { normalizeProject } from '@/lib/project';
import { buildProjectWorkbook } from '@/lib/export/excel';
import { slugify } from '@/lib/format';
import type { Project } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return Response.json({ error: 'Tu sesión expiró. Vuelve a iniciar sesión.' }, { status: 401 });
    }

    const { id } = await context.params;
    const { data, error } = await session.supabase
      .from('projects')
      .select('id, data')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      return Response.json({ error: `No se pudo leer el proyecto: ${error.message}` }, { status: 500 });
    }
    if (!data) {
      return Response.json({ error: 'No encontramos este proyecto.' }, { status: 404 });
    }

    const row = data as { id: string; data: Partial<Project> };
    const project = normalizeProject(row.data ?? {}, row.id);
    const buffer = await buildProjectWorkbook(project);
    const filename = `${slugify(project.meta.title || 'proyecto')}-progresio.xlsx`;

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error inesperado.';
    console.error('[excel] error:', message);
    return Response.json({ error: `No se pudo generar el Excel: ${message}` }, { status: 500 });
  }
}
