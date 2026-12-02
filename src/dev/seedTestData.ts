import { db } from '@/db/db'
import { createProject, saveDoc } from '@/db/repo'
import { createUuid, formatBlockCode, formatStepCode } from '@/lib/ids'
import type { AppEdge, AppNode, Asset, FlowStep, Project, ProjectDoc } from '@/types/model'
import { FLOW_NODE_WIDTH, SINGLE_NODE_WIDTH } from '@/features/canvas/constants'

const SINGLE_COUNT = 100
const FLOW_COUNT = 50
const FLOW_STEP_COUNT = 4
const PATTERN_COUNT = 16

const STEP_LABELS = ['Buka halaman', 'Isi formulir', 'Konfirmasi', 'Selesai']

async function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob === null) {
          reject(new Error('Gagal membuat gambar uji.'))
          return
        }

        resolve(blob)
      },
      'image/webp',
      0.8,
    )
  })
}

async function createPattern(index: number): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 300
  const context = canvas.getContext('2d')

  if (context === null) {
    throw new Error('Canvas tidak tersedia.')
  }

  const hue = Math.round((index / PATTERN_COUNT) * 360)
  const gradient = context.createLinearGradient(0, 0, 480, 300)
  gradient.addColorStop(0, `hsl(${hue} 45% 88%)`)
  gradient.addColorStop(1, `hsl(${(hue + 40) % 360} 40% 72%)`)
  context.fillStyle = gradient
  context.fillRect(0, 0, 480, 300)

  context.fillStyle = 'rgba(255, 255, 255, 0.75)'
  context.fillRect(24, 20, 432, 40)

  context.fillStyle = 'rgba(41, 37, 36, 0.55)'
  context.font = '600 18px sans-serif'
  context.fillText(`Layar ${index + 1}`, 40, 47)

  context.fillStyle = 'rgba(255, 255, 255, 0.6)'
  for (let row = 0; row < 4; row += 1) {
    context.fillRect(24, 84 + row * 48, 432 - row * 36, 28)
  }

  context.fillStyle = `hsl(${(hue + 180) % 360} 55% 45%)`
  context.fillRect(360, 250, 96, 28)

  return canvasToBlob(canvas)
}

function createAsset(
  projectId: string,
  pattern: Blob,
  index: number,
): Asset {
  return {
    id: createUuid(),
    projectId,
    kind: 'image',
    mime: 'image/webp',
    name: `uji-${index + 1}.webp`,
    size: pattern.size,
    width: 480,
    height: 300,
    blob: pattern,
    thumb: pattern,
  }
}

function makeTitle(index: number): string {
  return `Block uji ${index + 1}`
}

function makeTags(index: number): string[] {
  return index % 5 === 0 ? ['uji', 'performa'] : ['uji']
}

export async function seedTestProject(): Promise<Project> {
  const project = await createProject('Data uji 150 block')
  const patterns = await Promise.all(
    Array.from({ length: PATTERN_COUNT }, (_, index) => createPattern(index)),
  )
  const assets: Asset[] = []
  const nodes: AppNode[] = []
  const edges: AppEdge[] = []

  for (let index = 0; index < SINGLE_COUNT; index += 1) {
    const pattern = patterns[index % patterns.length]
    const asset = createAsset(project.id, pattern, assets.length)
    assets.push(asset)

    const node: AppNode = {
      id: createUuid(),
      type: 'single',
      position: {
        x: (index % 10) * (SINGLE_NODE_WIDTH + 80),
        y: Math.floor(index / 10) * 420,
      },
      data: {
        code: formatBlockCode(index + 1),
        title: makeTitle(index),
        description: `Deskripsi ${makeTitle(index)} untuk pengujian performa canvas.`,
        tags: makeTags(index),
        mediaKind: 'image',
        assetId: asset.id,
        frameAssetIds: [],
      },
      style: { width: SINGLE_NODE_WIDTH },
    }

    nodes.push(node)
  }

  const flowOffsetX = 10 * (SINGLE_NODE_WIDTH + 80) + 200

  for (let index = 0; index < FLOW_COUNT; index += 1) {
    const blockIndex = SINGLE_COUNT + index
    const steps: FlowStep[] = []

    for (let stepIndex = 0; stepIndex < FLOW_STEP_COUNT; stepIndex += 1) {
      const pattern = patterns[(blockIndex + stepIndex) % patterns.length]
      const asset = createAsset(project.id, pattern, assets.length)
      assets.push(asset)

      const code = formatBlockCode(blockIndex + 1)

      steps.push({
        id: createUuid(),
        code: formatStepCode(code, stepIndex + 1),
        assetId: asset.id,
        label: STEP_LABELS[stepIndex] ?? '',
      })
    }

    const node: AppNode = {
      id: createUuid(),
      type: 'flow',
      position: {
        x: flowOffsetX + (index % 5) * (FLOW_NODE_WIDTH + 80),
        y: Math.floor(index / 5) * 560,
      },
      data: {
        code: formatBlockCode(blockIndex + 1),
        title: makeTitle(blockIndex),
        description: `Flow uji dengan ${FLOW_STEP_COUNT} langkah untuk pengujian performa.`,
        tags: makeTags(blockIndex),
        steps,
      },
      style: { width: FLOW_NODE_WIDTH },
    }

    nodes.push(node)
  }

  for (let index = 0; index < nodes.length - 1; index += 1) {
    const source = nodes[index]
    const target = nodes[index + 1]

    if (source === undefined || target === undefined) {
      continue
    }

    edges.push({
      id: createUuid(),
      type: 'flow',
      source: source.id,
      target: target.id,
      sourceHandle: 'right',
      targetHandle: 'left',
      data: { label: index % 7 === 0 ? 'lanjut' : '' },
    })
  }

  await db.assets.bulkAdd(assets)

  const doc: ProjectDoc = {
    projectId: project.id,
    nodes,
    edges,
    viewport: { x: 0, y: 0, zoom: 0.35 },
    counters: { folder: 0, block: nodes.length },
  }

  await saveDoc(project.id, doc)
  return project
}
