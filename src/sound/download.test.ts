import { afterEach, expect, it, vi } from 'vitest'
import { download } from './download'

afterEach(() => vi.unstubAllGlobals())

it('tries again after a lost download', async () => {
  const fetch = vi.fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response('snow'))
  vi.stubGlobal('fetch', fetch)
  expect((await download('a', [1, 1])).byteLength).toBe(4)
  expect(fetch).toHaveBeenCalledTimes(3)
})

it('gives up in the end', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })))
  await expect(download('a', [1, 1])).rejects.toThrow('404')
})
