export const catalogueReadOnly = process.env.NEXT_PUBLIC_CATALOGUE_SNAPSHOT === '1'

export const pausedFeatureTitles = {
  login: 'Sign-in is paused',
  upload: 'Publishing is paused',
  create: 'The generator is paused',
  dashboard: 'The dashboard is paused',
  settings: 'Account settings are paused',
  collections: 'Collections are paused',
  comments: 'Comments are paused',
  showcases: 'Showcases are paused',
} as const

export function pausedFeatureForPath(pathname: string): keyof typeof pausedFeatureTitles | null {
  const feature = pathname.split('/')[1]
  switch (feature) {
    case 'login':
    case 'upload':
    case 'create':
    case 'dashboard':
    case 'settings':
    case 'collections':
      return feature
    case 'souls': {
      const match = pathname.match(/^\/souls\/[^/]+\/[^/]+\/(comments|showcases)\/?$/)
      return match?.[1] === 'comments' ? 'comments' : match ? 'showcases' : null
    }
    default:
      return null
  }
}
