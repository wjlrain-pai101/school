import type { AppProgressState, DailySessionRecord } from '../types/review'
import { parseBackup, type Backup } from './backup'

const dbName = 'sz-g3-chinese-db'
const fallbackKey = dbName + ':backup-v1'
const progressKey = 'current'

function initialProgress(): AppProgressState {
  return { currentDay: 1, mistakeQueue: [], updatedAt: 0 }
}

function emptyBackup(): Backup {
  return { version: 1, progress: initialProgress(), sessions: [] }
}

async function openDatabase(): Promise<IDBDatabase | undefined> {
  try {
    return await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(dbName, 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('progress')
        request.result.createObjectStore('sessions', { keyPath: 'id' })
      }
      request.onerror = () => reject(request.error)
      request.onblocked = () => {
        request.onsuccess = () => request.result.close()
        reject(new Error('数据库被其他页面占用'))
      }
      request.onsuccess = () => resolve(request.result)
    })
  } catch {
    // 隐私模式下，访问 indexedDB 属性或打开数据库都可能失败。
    return undefined
  }
}

interface Stores {
  progress: IDBObjectStore
  sessions: IDBObjectStore
}

// 整次操作共用事务。只有提交成功才读取请求结果，写失败时向调用者报告。
function transact<T>(db: IDBDatabase, mode: IDBTransactionMode, run: (stores: Stores) => () => T) {
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(['progress', 'sessions'], mode)
    tx.onabort = () => reject(tx.error ?? new Error('存储事务已中止'))
    try {
      const result = run({ progress: tx.objectStore('progress'), sessions: tx.objectStore('sessions') })
      tx.oncomplete = () => resolve(result())
    } catch (error) {
      tx.abort()
      reject(error)
    }
  })
}

async function useStorage<T>(
  mode: 'readonly' | 'readwrite',
  run: (stores: Stores) => () => T,
  fallback: (data: Backup) => T,
  replace = false,
): Promise<T> {
  const db = await openDatabase()
  if (db) {
    try {
      return await transact(db, mode, run)
    } finally {
      db.close()
    }
  }

  const json = replace ? null : localStorage.getItem(fallbackKey)
  const data = json === null ? emptyBackup() : parseBackup(json)
  const result = fallback(data)
  if (mode === 'readwrite') localStorage.setItem(fallbackKey, JSON.stringify(data))
  return result
}

export function loadProgressState(): Promise<AppProgressState> {
  return useStorage('readonly', ({ progress }) => {
    const request: IDBRequest<AppProgressState | undefined> = progress.get(progressKey)
    return () => request.result ?? initialProgress()
  }, data => data.progress)
}

export function saveProgressState(state: AppProgressState): Promise<void> {
  return useStorage('readwrite', ({ progress }) => {
    progress.put(state, progressKey)
    return () => undefined
  }, data => { data.progress = state })
}

export function loadSession(sessionId: string): Promise<DailySessionRecord | undefined> {
  return useStorage('readonly', ({ sessions }) => {
    const request: IDBRequest<DailySessionRecord | undefined> = sessions.get(sessionId)
    return () => request.result
  }, data => data.sessions.find(session => session.id === sessionId))
}

export function saveSession(session: DailySessionRecord): Promise<void> {
  return useStorage('readwrite', ({ sessions }) => {
    sessions.put(session)
    return () => undefined
  }, data => {
    data.sessions = data.sessions.filter(s => s.id !== session.id)
    data.sessions.push(session)
  })
}

// 答卷和错题队列必须同进同退，失败后可安全重试。
export function saveCompletedSession(session: DailySessionRecord, state: AppProgressState): Promise<void> {
  return useStorage('readwrite', ({ sessions, progress }) => {
    sessions.put(session)
    progress.put(state, progressKey)
    return () => undefined
  }, data => {
    data.sessions = data.sessions.filter(s => s.id !== session.id)
    data.sessions.push(session)
    data.progress = state
  })
}

export async function listSessions(): Promise<DailySessionRecord[]> {
  const records = await useStorage('readonly', ({ sessions }) => {
    const request: IDBRequest<DailySessionRecord[]> = sessions.getAll()
    return () => request.result
  }, data => data.sessions)
  return records.sort((a, b) => b.startedAt - a.startedAt || a.id.localeCompare(b.id))
}

export async function exportBackupJson(): Promise<string> {
  const backup = await useStorage<Backup>('readonly', ({ progress, sessions }) => {
    const state: IDBRequest<AppProgressState | undefined> = progress.get(progressKey)
    const records: IDBRequest<DailySessionRecord[]> = sessions.getAll()
    return () => ({ version: 1, progress: state.result ?? initialProgress(), sessions: records.result })
  }, data => data)
  return JSON.stringify(backup)
}

function replaceAll(backup: Backup): Promise<void> {
  return useStorage('readwrite', ({ progress, sessions }) => {
    progress.put(backup.progress, progressKey)
    sessions.clear()
    for (const session of backup.sessions) sessions.add(session)
    return () => undefined
  }, data => {
    data.progress = backup.progress
    data.sessions = backup.sessions
  }, true)
}

export async function importBackupJson(json: string): Promise<void> {
  await replaceAll(parseBackup(json))
}

export async function clearAllData(): Promise<void> {
  await replaceAll(emptyBackup())
  try {
    localStorage.removeItem(fallbackKey)
  } catch {
    // 有些浏览器允许 IndexedDB，却禁用了 localStorage。
  }
}
