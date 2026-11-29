/* eslint-disable no-console */
import express from 'express'
import path from 'path'
import exitHook from 'async-exit-hook'
import { CONNECT_DB, CLOSE_DB } from '~/config/mongodb'
import { env } from '~/config/environment'
import { APIs_V1 } from '~/routes/v1'
import { errorHandlingMiddleware } from '~/middlewares/errorHandlingMiddleware'
import { driverModel } from '~/models/driverModel'
import { itemModel } from '~/models/itemModel'
import { movementModel } from '~/models/movementModel'
import { proposalModel } from '~/models/proposalModel'
import { electricProposalModel } from '~/models/electricProposalModel'
import { officeProposalModel } from '~/models/officeProposalModel'
import { weldProposalModel } from '~/models/weldProposalModel'
import { advanceProposalModel } from '~/models/advanceProposalModel'
import { advanceLedgerModel } from '~/models/advanceLedgerModel'
import { paymentRequestModel } from '~/models/paymentRequestModel'
import { viettelProposalModel } from '~/models/viettelProposalModel'
import { utilityProposalModel } from '~/models/utilityProposalModel'
import { rentalProposalModel } from '~/models/rentalProposalModel'
import { ongDiaProposalModel } from '~/models/ongDiaProposalModel'
import { phucVinhProposalModel } from '~/models/phucVinhProposalModel'
import { batteryProposalModel } from '~/models/batteryProposalModel'
import { tireProposalModel } from '~/models/tireProposalModel'
import { tireModel } from '~/models/tireModel'
import { oilModel } from '~/models/oilModel'
import { slipModel } from '~/models/slipModel'
import { userModel } from '~/models/userModel'
import { authService } from '~/services/authService'

const isDevOrigin = (origin) => {
  if (env.BUILD_MODE !== 'dev') return false

  try {
    const { hostname } = new URL(origin)
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.endsWith('.local') ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)
    )
  } catch {
    return false
  }
}

const START_SERVER = () => {
  const app = express()

  app.use((req, res, next) => {
    const origin = req.headers.origin
    const allowed = Boolean(origin) && (env.CORS_ORIGINS.includes(origin) || isDevOrigin(origin))

    if (allowed) {
      res.header('Access-Control-Allow-Origin', origin)
      res.header('Vary', 'Origin')
    }

    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')

    if (req.method === 'OPTIONS') return res.sendStatus(204)
    next()
  })

  app.use(express.json())
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')))
  app.use('/api/v1', APIs_V1)
  app.use(errorHandlingMiddleware)

  const host = env.APP_HOST
  const port = Number(process.env.PORT || env.APP_PORT || 8018)

  app.listen(port, host, () => {
    console.log(`Kho API running at http://${host}:${port}/api/v1`)
  })

  exitHook(() => {
    CLOSE_DB()
  })
}

CONNECT_DB()
  .then(() => Promise.all([
    itemModel.ensureIndexes(),
    driverModel.ensureIndexes(),
    movementModel.ensureIndexes(),
    slipModel.ensureIndexes(),
    proposalModel.ensureIndexes(),
    tireProposalModel.ensureIndexes(),
    tireModel.ensureIndexes(),
    oilModel.ensureIndexes(),
    electricProposalModel.ensureIndexes(),
    phucVinhProposalModel.ensureIndexes(),
    batteryProposalModel.ensureIndexes(),
    officeProposalModel.ensureIndexes(),
    weldProposalModel.ensureIndexes(),
    advanceProposalModel.ensureIndexes(),
    advanceLedgerModel.ensureIndexes(),
    paymentRequestModel.ensureIndexes(),
    viettelProposalModel.ensureIndexes(),
    utilityProposalModel.ensureIndexes(),
    rentalProposalModel.ensureIndexes(),
    ongDiaProposalModel.ensureIndexes(),
    userModel.ensureIndexes()
  ]))
  .then(() => authService.ensureAdmin())
  .then((account) => {
    if (account?.created) console.log(`Đã tạo tài khoản kho "${account.username}"`)
    if (account?.reason === 'updated') console.log(`Đã cập nhật mật khẩu kho "${account.username}"`)
    if (account?.reason === 'missing-env') {
      console.warn('Chưa có ADMIN_USERNAME / ADMIN_PASSWORD, chưa tạo được tài khoản kho')
    }
    if (account?.reason === 'short-password') {
      console.warn('ADMIN_PASSWORD cần ít nhất 6 ký tự, chưa cập nhật tài khoản kho')
    }
  })
  .then(() => {
    console.log('Connected to MongoDB')
    START_SERVER()
  })
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
