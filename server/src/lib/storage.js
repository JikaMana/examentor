import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { v2 as cloudinary } from 'cloudinary'
import { config } from '../config.js'

const useCloudinary = !!(
  config.cloudinary.cloudName &&
  config.cloudinary.apiKey &&
  config.cloudinary.apiSecret
)

if (useCloudinary) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  })
}

const ASSET_TYPE = process.env.CLOUDINARY_ASSET_TYPE || 'authenticated'
const ASSET_ENV = config.cloudinary.assetEnvironment
const FOLDER_MODE = config.cloudinary.folderMode

if (!['development', 'production'].includes(ASSET_ENV)) {
  throw new Error('CLOUDINARY_ASSET_ENV must be development or production.')
}

if (!['dynamic', 'fixed'].includes(FOLDER_MODE)) {
  throw new Error('CLOUDINARY_FOLDER_MODE must be dynamic or fixed.')
}

export const storageProvider = useCloudinary ? 'cloudinary' : 'local'

// Saves an image buffer. Returns { provider, key, version }.
export async function saveFile(buffer, { folder = 'uploads', mime = 'image/jpeg' } = {}) {
  if (useCloudinary) {
    const assetFolder = `ExaMentor/${ASSET_ENV}/${folder}`

    const uploadOptions = {
      type: ASSET_TYPE,
      resource_type: 'image',
      overwrite: false,
      ...(FOLDER_MODE === 'dynamic'
        ? { asset_folder: assetFolder }
        : { folder: assetFolder }),
    }

    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(uploadOptions, (err, res) =>
          err ? reject(err) : resolve(res)
        )
        .end(buffer)
    })

    return {
      provider: 'cloudinary',
      key: result.public_id,
      version: result.version,
    }
  }

  const dir = path.resolve(config.uploadDir)
  await fs.mkdir(dir, { recursive: true })

  const name = `${crypto.randomUUID()}.${mime.includes('png') ? 'png' : 'jpg'}`
  await fs.writeFile(path.join(dir, name), buffer)

  return { provider: 'local', key: name }
}

// Returns a Buffer for a stored file after the route's access check.
export async function readFile(file) {
  if (file.provider === 'cloudinary') {
    const url = cloudinary.url(file.key, {
      type: ASSET_TYPE,
      resource_type: 'image',
      sign_url: true,
      secure: true,
    })

    const res = await fetch(url)
    if (!res.ok) throw new Error(`Cloudinary returned ${res.status}`)

    return Buffer.from(await res.arrayBuffer())
  }

  return fs.readFile(
    path.join(path.resolve(config.uploadDir), path.basename(file.key))
  )
}

export async function deleteFile(file) {
  try {
    if (file.provider === 'cloudinary') {
      await cloudinary.uploader.destroy(file.key, {
        type: ASSET_TYPE,
        resource_type: 'image',
      })
    } else {
      await fs.unlink(
        path.join(path.resolve(config.uploadDir), path.basename(file.key))
      )
    }
  } catch {
    // File may already be gone.
  }
}
