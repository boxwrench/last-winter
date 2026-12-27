/** Fetches a file, trying again a few times so one lost download does not leave the game silent. */
export async function download(url: string, waits: readonly number[] = [500, 2000, 6000]): Promise<ArrayBuffer> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`${response.status}`)
      return await response.arrayBuffer()
    } catch (error) {
      if (attempt >= waits.length) throw error
      await new Promise((resolve) => setTimeout(resolve, waits[attempt]))
    }
  }
}
