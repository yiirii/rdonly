import { describe, it, expect } from 'vitest'
import { imageSize } from '../../src/core/imageSize'
import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Real images made by PIL in every format a comic page comes in.
const dir = mkdtempSync(join(tmpdir(), 'img-'))
execSync(`python3 -c "
from PIL import Image
im=Image.new('RGB',(321,987),(200,10,10))
im.save('${dir}/a.jpg',quality=80); im.save('${dir}/p.jpg',quality=80,progressive=True)
im.save('${dir}/a.png'); im.save('${dir}/a.gif'); im.save('${dir}/a.webp',quality=80); im.save('${dir}/l.webp',lossless=True)
Image.new('RGBA',(321,987),(1,2,3,128)).save('${dir}/x.webp')
"`)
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
