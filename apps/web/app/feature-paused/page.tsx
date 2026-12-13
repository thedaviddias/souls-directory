import type { Metadata } from 'next'
import Link from 'next/link'
import { PageContainer } from '@/components/layout/page-container'
import { pausedFeatureTitles } from '@/lib/paused-features'
import { ROUTES } from '@/lib/routes'

export const metadata: Metadata = {
  title: 'Feature paused',
  robots: { index: false, follow: true },
}

export default async function FeaturePausedPage({
  searchParams,
}: {
  searchParams: Promise<{ feature?: string }>
}) {
  const { feature } = await searchParams
  const title =
    feature && Object.hasOwn(pausedFeatureTitles, feature)
      ? pausedFeatureTitles[feature as keyof typeof pausedFeatureTitles]
      : 'This feature is paused'

  return (
    <PageContainer id="main-content" paddingY="hero">
      <div className="mx-auto max-w-md text-center">
        <h1 className="mb-3 text-2xl font-medium text-text">{title}</h1>
        <p className="mb-6 text-sm text-text-secondary">
          You can still browse, search, and download souls from the public catalogue.
        </p>
        <Link
          href={ROUTES.souls}
          className="inline-flex rounded-md border border-border bg-surface px-4 py-2 text-sm text-text hover:border-text-secondary"
        >
          Browse Souls
        </Link>
      </div>
    </PageContainer>
  )
}
