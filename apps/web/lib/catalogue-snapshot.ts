import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

type Category = {
  _id: string
  slug: string
  name: string
  icon?: string
  color?: string
  order?: number
}

type Entry = {
  _id: string
  handle: string
  slug: string
  name: string
  tagline: string
  description?: string
  category: Category | null
  tags: { _id: string; slug: string; name: string }[]
  stats: { downloads: number; stars: number }
  featured: boolean
  createdAt: number
  updatedAt: number
  trendingScore: number
  relatedSoulIds: string[]
  forkedFromId?: string
  content: string
}

let entries: Entry[] | undefined
function catalogue() {
  entries ??= JSON.parse(
    gunzipSync(readFileSync(join(process.cwd(), 'data/catalogue.json.gz'))).toString('utf8')
  ) as Entry[]
  return entries
}

function publicSoul(entry: Entry) {
  return {
    _id: entry._id,
    slug: entry.slug,
    ownerHandle: entry.handle,
    name: entry.name,
    tagline: entry.tagline,
    description: entry.description,
    featured: entry.featured,
    stats: entry.stats,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  }
}

type ListFilters = {
  sort?: string
  categorySlug?: string
  tagSlug?: string
  featured?: boolean
  cursor?: string | null
  limit?: number
  query?: string
}

export function listSnapshotSouls(filters: ListFilters) {
  const terms = filters.query?.toLowerCase().trim().split(/\s+/) ?? []
  const matches = catalogue().filter((entry) => {
    const text = [entry.name, entry.tagline, entry.handle, ...entry.tags.map((tag) => tag.name)]
      .join(' ')
      .toLowerCase()
    return (
      (!filters.categorySlug || entry.category?.slug === filters.categorySlug) &&
      (!filters.tagSlug || entry.tags.some((tag) => tag.slug === filters.tagSlug)) &&
      (!filters.featured || entry.featured) &&
      terms.every((term) => text.includes(term))
    )
  })
  const score = (entry: Entry) => {
    switch (filters.sort) {
      case 'published':
        return entry.createdAt
      case 'popular':
        return entry.stats.downloads
      case 'stars':
        return entry.stats.stars
      case 'trending':
        return entry.trendingScore
      default:
        return entry.updatedAt
    }
  }
  matches.sort((a, b) => score(b) - score(a) || b.updatedAt - a.updatedAt)
  const offset = Math.max(0, Number.parseInt(filters.cursor ?? '0', 10) || 0)
  const end = offset + Math.max(1, Math.min(filters.limit ?? 24, 50))
  return {
    items: matches
      .slice(offset, end)
      .map((entry) => ({ soul: publicSoul(entry), category: entry.category })),
    nextCursor: end < matches.length ? String(end) : null,
  }
}

export function snapshotAutocomplete(value: string) {
  const query = value.toLowerCase().trim()
  if (query.length < 2) return { souls: [], categories: [] }
  const categories = new Map<string, Category>()
  for (const entry of catalogue()) {
    if (entry.category?.name.toLowerCase().includes(query)) {
      categories.set(entry.category._id, entry.category)
    }
  }
  return {
    souls: listSnapshotSouls({ query, limit: 6 }).items.map(({ soul }) => soul),
    categories: [...categories.values()].slice(0, 4),
  }
}

function publicAuthors() {
  const authors = new Map<
    string,
    { _id: string; handle: string; soulCount: number; createdAt: number }
  >()
  for (const entry of catalogue()) {
    const author = authors.get(entry.handle) ?? {
      _id: entry.handle,
      handle: entry.handle,
      soulCount: 0,
      createdAt: entry.createdAt,
    }
    author.soulCount++
    author.createdAt = Math.min(author.createdAt, entry.createdAt)
    authors.set(entry.handle, author)
  }
  return [...authors.values()]
}

type QueryArguments = ListFilters & {
  search?: string
  handle?: string
  slug?: string
  soulId?: string
  ownerUserId?: string
  userId?: string
  excludeSoulId?: string
}

export function querySnapshot(name: string, args: QueryArguments) {
  const all = catalogue()
  switch (name) {
    case 'categories:list':
    case 'categories:listWithCounts': {
      const categories = new Map<string, Category & { soulCount: number }>()
      for (const entry of all) {
        if (!entry.category) continue
        const category = categories.get(entry.category._id) ?? { ...entry.category, soulCount: 0 }
        category.soulCount++
        categories.set(category._id, category)
      }
      return [...categories.values()].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    }
    case 'souls:list':
      return listSnapshotSouls(args)
    case 'souls:listFeatured':
      return listSnapshotSouls({ ...args, featured: true }).items
    case 'search:searchSouls':
      return listSnapshotSouls(args).items
    case 'souls:getByOwnerAndSlug':
    case 'souls:getContent': {
      const entry = all.find(
        (item) =>
          item.handle === args.handle?.toLowerCase() && item.slug === args.slug?.toLowerCase()
      )
      if (!entry) return null
      if (name === 'souls:getContent') return entry.content
      const fork = all.find((item) => item._id === entry.forkedFromId)
      return {
        soul: publicSoul(entry),
        category: entry.category,
        tags: entry.tags,
        owner: { _id: entry.handle, handle: entry.handle },
        forkedFrom: fork ? publicSoul(fork) : null,
      }
    }
    case 'souls:getRelated': {
      const entry = all.find((item) => item._id === args.soulId)
      if (!entry) return []
      const curated = entry.relatedSoulIds.flatMap((id) => all.filter((item) => item._id === id))
      const matching = all.filter(
        (item) =>
          item._id !== entry._id &&
          !curated.includes(item) &&
          entry.category &&
          item.category?._id === entry.category._id
      )
      return [...curated, ...matching].slice(0, args.limit ?? 6).map(publicSoul)
    }
    case 'souls:getByOwner':
      return all
        .filter((item) => item.handle === args.ownerUserId && item._id !== args.excludeSoulId)
        .slice(0, args.limit ?? 3)
        .map(publicSoul)
    case 'users:getByHandle':
      return publicAuthors().find((author) => author.handle === args.handle?.toLowerCase()) ?? null
    case 'users:getMemberCount':
      return publicAuthors().length
    case 'users:listForSitemap':
      return publicAuthors()
    case 'users:listMembers': {
      const search = args.search?.trim().toLowerCase() ?? ''
      const members = publicAuthors()
        .filter((author) => author.handle.includes(search))
        .sort((a, b) =>
          args.sort === 'active'
            ? b.soulCount - a.soulCount || b.createdAt - a.createdAt
            : b.createdAt - a.createdAt
        )
      return { members: members.slice(0, args.limit ?? 24), totalCount: members.length }
    }
    case 'users:getSoulsByUser':
      return all
        .filter((item) => item.handle === args.userId)
        .slice(0, args.limit ?? 20)
        .map((entry) => ({ soul: publicSoul(entry), category: entry.category }))
    case 'soulActions:listForSitemap':
      return all.map(publicSoul)
    case 'soulActions:listForFeed':
      return [...all]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, args.limit ?? 20)
        .map((entry) => ({
          ...publicSoul(entry),
          contentExcerpt: entry.content.slice(0, 500),
          categoryName: entry.category?.name,
          categorySlug: entry.category?.slug,
          authorHandle: entry.handle,
        }))
    default:
      return null
  }
}
