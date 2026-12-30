import { NextRequest, NextResponse } from 'next/server';
import { buildEdgeCacheHeaders } from '@/lib/search/cache-key';
import {
  getAllOfficials,
  searchOfficials,
  getOfficialsCount,
} from '@/lib/supabase/officials';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get('q') || '').trim().slice(0, 120);
    const parsedLimit = Number.parseInt(searchParams.get('limit') || '20', 10);
    const parsedOffset = Number.parseInt(searchParams.get('offset') || '0', 10);
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 100) : 20;
    const offset = Number.isFinite(parsedOffset) ? Math.max(parsedOffset, 0) : 0;

    if (query) {
      const officials = await searchOfficials(query, { limit, offset });
      const total = await getOfficialsCount({ searchQuery: query });
      
      return NextResponse.json(
        { data: officials, total, limit, offset },
        { headers: buildEdgeCacheHeaders(['officials']) },
      );
    }

    const officials = await getAllOfficials({ limit, offset });
    const total = await getOfficialsCount();

    return NextResponse.json(
      { data: officials, total, limit, offset },
      { headers: buildEdgeCacheHeaders(['officials']) },
    );
  } catch (error) {
    console.error('API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch officials' },
      { status: 500 }
    );
  }
}
