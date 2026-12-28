import { Machine, type MachineSnapshot } from '../engine/machine'
import { parseSnapshot } from './schema'

/**
 * Virtual computers are too large for LocalStorage, so they live in IndexedDB, one record per environment:
 * `<profile>:practice`, `<profile>:lesson:<id>`, `<profile>:challenge:<id>`, `<profile>:exam`.
 * Without IndexedDB (private windows, old browsers) they last until the page closes.
 */
const DB = 'ny-linux-lab'
const STORE = 'machines'
const memory = new Map<string, MachineSnapshot>()
let opening: Promise<IDBDatabase | null> | undefined

function open(): Promise<IDBDatabase | null> {
  opening ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(STORE)
      request.onsuccess = () => {
        const db = request.result
        // Another tab wants to upgrade or delete the database: let go and reopen on next use.
        db.onversionchange = () => {
          db.close()
          opening = undefined
        }
        resolve(db)
      }
      request.onerror = () => resolve(null)
      request.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return opening
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const db = await open()
  if (!db) throw new Error('IndexedDB is not available')
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const request = work(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(request.result)
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction failed'))
  })
}

export type LoadResult = { machine: Machine | null; /** Something was stored but could not be used. */ damaged: boolean }

export async function loadMachine(key: string): Promise<LoadResult> {
  let raw: unknown
  try {
    raw = await run('readonly', (s) => s.get(key))
  } catch {
    raw = undefined
  }
  raw ??= memory.get(key)
  if (raw === undefined) return { machine: null, damaged: false }
  const snapshot = parseSnapshot(raw)
  const machine = snapshot && Machine.restore(snapshot)
  return { machine, damaged: !machine }
}

/** Returns false when the state could only be kept in memory. */
export async function saveSnapshot(key: string, snapshot: MachineSnapshot): Promise<boolean> {
  try {
    await run('readwrite', (s) => s.put(snapshot, key))
    memory.delete(key)
    return true
  } catch {
    memory.set(key, snapshot)
    return false
  }
}

/** Deletes every environment whose key starts with `prefix`. */
export async function removeMachines(prefix: string): Promise<void> {
  for (const k of [...memory.keys()]) if (k.startsWith(prefix)) memory.delete(k)
  try {
    await run('readwrite', (s) => s.delete(IDBKeyRange.bound(prefix, `${prefix}\uffff`)))
  } catch {
    /* nothing was stored */
  }
}
export async function removeMachine(key: string): Promise<void> {
  memory.delete(key)
  try {
    await run('readwrite', (s) => s.delete(key))
  } catch {
    /* nothing was stored */
  }
}
