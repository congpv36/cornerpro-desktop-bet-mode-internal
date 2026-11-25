/* eslint-disable no-constant-condition */
import { setTimeout } from 'timers/promises'
import { parentPort } from 'worker_threads'

import { Account, clearTable, Setting } from '@db/model'
import { SettingSchemaType } from '@db/schema/setting'

import { GAME_TYPES } from '@shared/common/constants'
import { AccountType } from '@shared/common/types'
import { STATUS_ACCOUNT, STATUS_LOGIN } from '@shared/main/constants'

import { accountLogToFile } from '@/worker/lib/accountLogToFile'
import { isAccountActive } from '@/worker/lib/checkAccount'
import { logAndNotify } from '@/worker/lib/exitAccountWithLog'
import { findActiveAccount } from '@/worker/lib/findActiveAccount'
import { systemLogToFile } from '@/worker/lib/systemLogToFile'
import { keepAliveFishBet88 } from '@/worker/platform/FishBet88/actions/keepAlive'
import { PLATFORM } from '@/worker/platform/platform.config'

const port = parentPort
if (!port) throw new Error('IllegalState')

const KEEP_ALIVE_INTERVAL_MS = 10_000
const CRAWL_INTERVAL_MS = 5_000
const STRICT_MATCH = { orderID: 1, platformName: PLATFORM.FISHBET88 }
const MESSAGE_NOT_SUPPORT_CORNER =
  'Platform does not support Soccer Corner,Booking and Specific 15Mins.'

port.on('message', async (action: string) => {
  if (action == 'Start') {
    try {
      await handleCrawlData()
    } catch (error) {
      await systemLogToFile(`Error Handle Crawl Data FishBet88: ${JSON.stringify(error)}`, 'Error')
    }
  }
})

const handleCrawlData = async () => {
  while (true) {
    const account = Account.findOne({
      platformName: PLATFORM.FISHBET88,
      status: STATUS_ACCOUNT.LOGOUT,
      statusLogin: STATUS_LOGIN.SUCCESS,
      orderID: 1
    }) as AccountType

    if (!account) {
      await setTimeout(2000)
      continue
    }

    await fnCrawlData(account)
    await setTimeout(CRAWL_INTERVAL_MS)
  }
}

let lastKeepAliveAt = 0

const keepAlive = async (account: AccountType, force = false) => {
  if (!force && Date.now() - lastKeepAliveAt < KEEP_ALIVE_INTERVAL_MS) return true

  lastKeepAliveAt = Date.now()
  return keepAliveFishBet88(port, account, isAccountActive)
}

const notifyProgress = (account: AccountType, message: string) =>
  logAndNotify(port, account, message, { strictMatch: STRICT_MATCH })

const notifyCrawlDone = () => {
  port.postMessage({ type: 'CrawlDone', platformName: PLATFORM.FISHBET88 })
}

const logProgram = (account: AccountType, message: string) =>
  accountLogToFile(account.platformName, account.loginID, message, 'Program')

const lastLoggedMessage = new Map<number | string, string>()

const finishWithMessage = async (account: AccountType, message: string) => {
  if (lastLoggedMessage.get(account.id) !== message) {
    lastLoggedMessage.set(account.id, message)
    await logProgram(account, message)
  }
  await notifyProgress(account, message)
  clearTable(PLATFORM.FISHBET88)
  notifyCrawlDone()
}

const fnCrawlData = async (account: AccountType) => {
  const settings = Setting.findAll() as SettingSchemaType[]
  if (!settings.length) return

  const gameType = settings[0].gameType
  if (!gameType || gameType === GAME_TYPES.NONE) {
    await keepAlive(account)
    return
  }

  const accountInfo = findActiveAccount(account.id)
  if (!accountInfo) return

  if (accountInfo.typeCrawl !== gameType) {
    await logProgram(account, 'GameType changed, refresh to sync.')
    await logAndNotify(port, account, 'GameType changed, check box refresh to sync.', {
      fields: { status: STATUS_ACCOUNT.EXIT }
    })
    clearTable(PLATFORM.FISHBET88)
    return
  }

  if (!(await keepAlive(account, true))) return

  await finishWithMessage(account, `Soccer ${gameType}: ${MESSAGE_NOT_SUPPORT_CORNER}`)
}
