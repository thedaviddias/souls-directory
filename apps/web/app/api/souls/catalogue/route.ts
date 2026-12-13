import { listSnapshotSouls, snapshotAutocomplete } from '@/lib/catalogue-snapshot'

export function GET(request: Request) {
  if (process.env.NEXT_PUBLIC_CATALOGUE_SNAPSHOT !== '1') {
    return new Response(null, { status: 404 })
  }
  const params = new URL(request.url).searchParams
  const autocomplete = params.get('autocomplete')
  if (autocomplete !== null) return Response.json(snapshotAutocomplete(autocomplete))
  return Response.json(
    listSnapshotSouls({
      categorySlug: params.get('category') ?? undefined,
      sort: params.get('sort') ?? undefined,
      featured: params.get('featured') === 'true',
      cursor: params.get('cursor'),
      query: params.get('q') ?? undefined,
    })
  )
}
