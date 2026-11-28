import { describe, it, expect } from 'vitest'
import { imageSize } from '../../src/core/imageSize'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// Real images (made with PIL) in every format a comic page comes in.
const dir = 'tests/fixtures/sizes'
const b = (n: string) => new Uint8Array(readFileSync(join(dir, n)))

describe('imageSize: width and height from the file header, without decoding', () => {
  it.each(['a.jpg', 'p.jpg', 'a.png', 'a.gif', 'a.webp', 'l.webp', 'x.webp'])('%s', (n) => {
    expect(imageSize(b(n))).toEqual({ w: 321, h: 987 })
  })
  it('anything else: undefined', () => {
    expect(imageSize(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).toBeUndefined()
    expect(imageSize(b('a.jpg').subarray(0, 20))).toBeUndefined()
  })
})
