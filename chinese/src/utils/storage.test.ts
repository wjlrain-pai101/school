import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppProgressState, DailySessionRecord } from '../types/review'
import {
  clearAllData, exportBackupJson, importBackupJson, listSessions, loadProgressState,
  loadSession, saveCompletedSession, saveProgressState, saveSession,
} from './storage'

const progress: AppProgressState = {
  currentDay: 2, updatedAt: 123,
  mistakeQueue: [{
    questionId: 'q', track: 'reading', unit: 1, intervalDays: 2, nextReviewDay: 3,
    wrongCount: 0, lastStatus: 'partial', updatedAt: 123,
  }],
}
const session: DailySessionRecord = {
  id: 'day-1', dayNumber: 1, kind: 'daily', track: 'words', startedAt: 10, durationMinutes: 11,
  attempts: [{
    questionId: 'q', track: 'reading', unit: 1, isReviewItem: true,
    status: 'partial', gradingNote: '注意起笔', autoGraded: false,
    textBySlot: { first: '海边' }, selectedBySubQuestion: { second: 1 }, selectedIndex: 0,
    inkBySlot: {
      first: { width: 64, height: 64, strokes: [
        { tool: 'pen', color: '#222', width: 2, points: [{ x: 3.5, y: 2, p: 0.4 }] },
        { tool: 'eraser', color: '#fff', width: 8, points: [{ x: 1, y: 2 }] },
      ] },
    },
    parentInk: { width: 300, height: 60, strokes: [
      { tool: 'pen', color: '#C84B31', width: 1, points: [{ x: 1, y: 2 }] },
    ] },
  }],
}

function mockLocalStorage() {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  })
}

afterEach(() => vi.unstubAllGlobals())

describe.each(['IndexedDB', 'localStorage'])('%s', backend => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', backend === 'IndexedDB' ? new IDBFactory() : undefined)
    mockLocalStorage()
  })

  it('原子保存已完成答卷、批注和学习进度', async () => {
    await saveSession(session)
    const done = { ...session, completedAt: 500 }
    await saveCompletedSession(done, progress)
    expect(await listSessions()).toEqual([done])
    expect(await loadProgressState()).toEqual(progress)
  })

  it('版本 1 备份兼容无 mode 的旧记录和五种新模式，拒绝非法模式', async () => {
    const legacy = JSON.stringify({ version: 1, progress, sessions: [session] })
    expect(legacy).not.toContain('"mode"')
    await importBackupJson(legacy)
    expect(await loadSession(session.id)).toEqual(session)
    for (const mode of ['comprehensive', 'pinyin', 'vocab', 'reading', 'sentence'] as const) {
      const s = { ...session, id: mode, mode }
      await saveSession(s)
      const json = await exportBackupJson()
      await clearAllData()
      await importBackupJson(json)
      expect(await loadSession(mode)).toEqual(s)
      expect(await loadSession(session.id)).toEqual(session)
    }
    for (const mode of ['words', 'mixed', null, 1]) {
      await expect(importBackupJson(JSON.stringify({ version: 1, progress, sessions: [{ ...session, mode }] })))
        .rejects.toThrow()
      expect(await listSessions()).toHaveLength(6)
    }
  })

  it('首次访问初始化，按 id 覆盖，从新到旧列出记录', async () => {
    expect((await loadProgressState()).currentDay).toBe(1)
    expect(await loadSession('missing')).toBeUndefined()
    await saveSession(session)
    const updated = { ...session, completedAt: 500 }
    await saveSession(updated)
    const later = { ...session, id: 'day-2', startedAt: 1000 }
    await saveSession(later)
    expect(await listSessions()).toEqual([later, updated])
    expect(await loadSession('day-1')).toEqual(updated)
    if (backend === 'IndexedDB') {
      expect(await indexedDB.databases()).toEqual([{ name: 'sz-g3-chinese-db', version: 1 }])
      expect(localStorage.getItem('sz-g3-chinese-db:backup-v1')).toBeNull()
    }
  })

  it('导出、清空、恢复全部笔迹和进度，保留其他学科数据', async () => {
    localStorage.setItem('math', 'keep')
    await saveProgressState(progress)
    await saveSession(session)
    const json = await exportBackupJson()
    await clearAllData()
    expect(await listSessions()).toEqual([])
    expect((await loadProgressState()).mistakeQueue).toEqual([])
    expect(localStorage.getItem('math')).toBe('keep')
    await saveSession({ ...session, id: 'temporary' })
    await importBackupJson(json)
    expect(await loadProgressState()).toEqual(progress)
    expect(await listSessions()).toEqual([session])
  })

  it('无效 JSON、版本、笔迹、错题间隔或重复 id 都不会覆盖已有数据', async () => {
    await saveProgressState(progress)
    await saveSession(session)
    const json = await exportBackupJson()
    for (const broken of [
      '{', '{}', json.replace('"version":1', '"version":2'),
      json.replace('"tool":"pen"', '"tool":"broken"'),
      json.replace('"intervalDays":2', '"intervalDays":5'),
      JSON.stringify({ version: 1, progress, sessions: [session, session] }),
    ]) {
      await expect(importBackupJson(broken)).rejects.toThrow()
      expect(await exportBackupJson()).toBe(json)
    }
  })
})

it('打开数据库被拒绝时仍可本地读写，容量不足时向界面报告失败', async () => {
  vi.stubGlobal('indexedDB', { open: () => { throw new DOMException('禁止访问', 'SecurityError') } })
  mockLocalStorage()
  await saveSession(session)
  expect(await loadSession(session.id)).toEqual(session)
  vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
    throw new DOMException('空间不足', 'QuotaExceededError')
  })
  await expect(saveProgressState(progress)).rejects.toThrow('空间不足')
  expect((await loadProgressState()).currentDay).toBe(1)
})
