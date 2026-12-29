import { NextResponse } from 'next/server';
import { adminAction, dueCsv } from '@/lib/affiliate-program';
import { requireAdmin } from '@/lib/auth';
import { getEnv } from '@/lib/cf';
import { shortError } from '@/lib/short-error';

export const runtime = 'edge';

// POST { id, action, … }: see adminAction().
export async function POST(request: Request) {
    const env = await getEnv();
    if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    try {
        const answer = await adminAction(env, String(body.id ?? ''), String(body.action ?? ''), body);
        return NextResponse.json(answer, { status: answer.error ? 400 : 200 });
    } catch (err) {
        console.error('An affiliate could not be changed:', shortError(err));
        return NextResponse.json({ error: "The database didn't answer. Look at the list before you try again." }, { status: 503 });
    }
}

// The payouts that are due, as a file.
export async function GET(request: Request) {
    const env = await getEnv();
    if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return new NextResponse(await dueCsv(env), {
        headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="affiliate-payouts-${new Date().toISOString().slice(0, 10)}.csv"`,
            'Cache-Control': 'no-store',
        },
    });
}
