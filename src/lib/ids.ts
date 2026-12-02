import type { ProjectDoc } from '@/types/model'

export function createUuid(): string {
  return crypto.randomUUID()
}

export function formatFolderCode(counter: number): string {
  return `F${counter}`
}

export function formatBlockCode(counter: number): string {
  return `B${String(counter).padStart(2, '0')}`
}

export function formatStepCode(blockCode: string, counter: number): string {
  return `${blockCode}.${counter}`
}

export function allocateFolderCode(doc: ProjectDoc): string {
  const counter = doc.counters.folder + 1
  doc.counters = { ...doc.counters, folder: counter }
  return formatFolderCode(counter)
}

export function allocateBlockCode(doc: ProjectDoc): string {
  const counter = doc.counters.block + 1
  doc.counters = { ...doc.counters, block: counter }
  return formatBlockCode(counter)
}

export const nextFolderCode = allocateFolderCode
export const nextBlockCode = allocateBlockCode
