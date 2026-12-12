import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Small async-data hook with loading, error and manual reload.
 * The loader is read through a ref so inline closures do not retrigger effects.
 */
export default function useAsync(loader, deps = []) {
  const [state, setState] = useState({ loading: true, error: null, data: null })
  const loaderRef = useRef(loader)
  loaderRef.current = loader
  const [nonce, setNonce] = useState(0)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    let active = true
    setState((current) => ({ ...current, loading: true, error: null }))
    Promise.resolve()
      .then(() => loaderRef.current())
      .then((data) => {
        if (active) setState({ loading: false, error: null, data })
      })
      .catch((error) => {
        if (active) {
          setState({
            loading: false,
            error: error?.message || 'Something went wrong while loading this section.',
            data: null,
          })
        }
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce])

  const reload = useCallback(() => setNonce((value) => value + 1), [])

  return { ...state, reload }
}
