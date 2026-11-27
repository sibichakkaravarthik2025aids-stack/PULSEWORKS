export const previewStateKeys = ['data', 'loading', 'empty', 'error']

export function getPreviewState() {
  if (!import.meta.env.DEV) return 'data'

  const requested = new URLSearchParams(window.location.search).get('previewState')
  if (previewStateKeys.includes(requested)) {
    window.localStorage.setItem('previewState', requested)
  }

  const stored = window.localStorage.getItem('previewState')
  return previewStateKeys.includes(stored) ? stored : 'data'
}

export function setPreviewState(state) {
  if (!previewStateKeys.includes(state)) return
  window.localStorage.setItem('previewState', state)
  window.location.reload()
}
